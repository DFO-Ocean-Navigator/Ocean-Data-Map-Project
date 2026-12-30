import base64
import datetime
import gzip
import json
import os
import pathlib
import pickle
import sqlite3
import tempfile
from contextlib import closing
from io import BytesIO
from typing import Annotated, Literal

import geojson
import numpy as np
import pandas as pd
import xarray as xr
from dateutil.parser import parse as dateparse
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from PIL import Image
from shapely.geometry import LinearRing, Point, Polygon
from sqlalchemy import exc, func
from sqlalchemy.orm import Session

import data.class4 as class4
import data.observational.queries as ob_queries
import plotting.colormap
import routes.enums as e
import utils.misc
import pint
from plotting.utils import get_imperial_unit
from data import open_dataset
from data.observational import (
    Base,
    DataType,
    Platform,
    Sample,
    SessionLocal,
    Station,
    engine,
)
from data.sqlite_database import SQLiteDatabase
from data.utils import get_data_vars_from_equation, time_index_to_datetime
from oceannavigator.dataset_config import DatasetConfig
from oceannavigator.log import log
from oceannavigator.settings import get_settings
from plotting.class4 import Class4Plotter
from plotting.colormap import plot_colormaps
from plotting.hovmoller import HovmollerPlotter
from plotting.map import MapPlotter
from plotting.observation import ObservationPlotter
from plotting.profile import ProfilePlotter
from plotting.scale import get_scale
from plotting.scriptGenerator import generatePython, generateR
from plotting.sound import SoundSpeedPlotter
from plotting.stick import StickPlotter
from plotting.tile import scale as plot_scale
from plotting.timeseries import TimeseriesPlotter
from plotting.track import TrackPlotter
from plotting.transect import TransectPlotter
from plotting.ts import TemperatureSalinityPlotter
from utils.errors import ClientError

FAILURE = ClientError("Bad API usage")
MAX_CACHE = 315360000
PROJECTIONS = Literal["EPSG:3857", "EPSG:3031", "EPSG:32661"]

try:
    Base.metadata.create_all(bind=engine)
except exc.OperationalError:
    log().error("Unable to connect to MySQL database.")

router = APIRouter(
    prefix="/api/v2.0",
    responses={404: {"message": "Not found"}},
)


def get_db():
    try:
        db = SessionLocal()
        yield db
    finally:
        db.close()


def get_cached_tile_path(path_str: str) -> Path:
    """
    Generates path to cached tile and sanitizes user input values.
    """

    settings = get_settings()

    base_dir = pathlib.Path(settings.cache_dir, "api", "v2.0", "tiles").resolve()

    if "\x00" in path_str:
        raise HTTPException(status_code=400, detail="Invalid path")

    pure_path = pathlib.PurePosixPath(path_str)
    if pure_path.is_absolute() or ".." in pure_path.parts:
        raise HTTPException(status_code=400, detail="Invalid path")

    target_path = (base_dir / pure_path).resolve()

    if not target_path.is_relative_to(base_dir) or target_path == base_dir:
        raise HTTPException(status_code=400, detail="Invalid path")

    return target_path


@router.get("/git_info")
def git_info():
    """
    Returns the current Git hash of the application.
    """

    settings = get_settings()

    git_info = {
        "git_hash": settings.git_hash,
        "git_tag": settings.git_tag,
    }

    return git_info


@router.get("/generate_script")
def generate_script(
    query: str = Query(description="string-ified JSON"),
    plot_type: str = Query(None, description="Type of requested data product."),
    lang: e.ScriptLang = Query(description="Language of the requested API script"),
    script_type: e.ScriptType = Query(description="Type of requested script"),
):
    if lang == e.ScriptLang.python:
        b = generatePython(query, plot_type, script_type.value)
        media_type = "application/x-python"
        filename = f"ocean_navigator_api_script_{script_type.value}.py"

    elif lang == e.ScriptLang.r:
        b = generateR(query, plot_type, script_type.value)
        media_type = "text/plain"
        filename = f"ocean_navigator_api_script_{script_type.value}.r"

    return StreamingResponse(
        b,
        media_type=media_type,
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/datasets")
def datasets():
    """
    List of available datasets w/ some metadata.
    """
    data = []
    for key in DatasetConfig.get_datasets():
        config = DatasetConfig(key)
        data.append(
            {
                "id": key,
                "value": config.name,
                "quantum": config.quantum,
                "help": config.help,
                "attribution": config.attribution,
                "model_class": config.model_class,
                "group": config.group,
                "subgroup": config.subgroup,
                "time_dim_units": config.time_dim_units,
                "default_location": config.default_location,
            }
        )
    return data


@router.get("/dataset/{dataset}")
def dataset(
    dataset: str = Path(
        title="The key of the dataset.",
        examples=["giops_day"],
    )
):
    config = DatasetConfig(dataset)

    return {
        "id": dataset,
        "value": config.name,
        "quantum": config.quantum,
        "help": config.help,
        "attribution": config.attribution,
    }


@router.get("/api/v2.0/{dataset}/timeunit")
def time_dimension(
    dataset: str = Path(
        title="The key of the dataset.",
        examples=["giops_day"],
    )
):
    config = DatasetConfig(dataset)

    return config.time_dim_units


@router.get("/dataset/{dataset}/quantum")
def quantum(
    dataset: str = Path(
        title="The key of the dataset.",
        examples=["giops_day"],
    )
):
    """
    Returns the time scale (i.e. quantum) for a dataset.
    """

    config = DatasetConfig(dataset)

    return {"value": config.quantum}


@router.get("/dataset/{dataset}/variables")
def variables(
    dataset: str = Path(
        title="The key of the dataset.",
        examples=["giops_day"],
    ),
    has_depth_only: bool = Query(
        False, description="When True, only variables with depth will be returned"
    ),
    vectors_only: bool = Query(
        False, description="When True, only variables with magnitude will be returned"
    ),
):
    """
    Returns the available variables for a given dataset.
    """

    config = DatasetConfig(dataset)
    ureg = pint.UnitRegistry()

    data = []
    with open_dataset(config) as ds:
        for v in ds.variables:
            if config.variable[v.key].is_hidden:
                continue

            if (has_depth_only) and v.is_surface_only():
                continue

            if (vectors_only) and v.key not in config.vector_variables:
                continue

            # Define imperial_scale
            unit = config.variable[v].unit
            if unit == "Celsius":
                unit = "°C"

            imperial_unit = get_imperial_unit(unit)

            if imperial_unit == unit:
                imperial_scale = config.variable[v].scale
            else:
                imperial_scale = [
                    round(
                        float(
                            ureg.Quantity(config.variable[v].scale[0], unit)
                            .to(imperial_unit)
                            .magnitude
                        )
                    ),
                    round(
                        float(
                            ureg.Quantity(config.variable[v].scale[1], unit)
                            .to(imperial_unit)
                            .magnitude
                        )
                    ),
                ]

            data.append(
                {
                    "id": v.key,
                    "value": config.variable[v].name,
                    "scale": config.variable[v].scale,
                    "imperial_scale": imperial_scale,
                    "units": unit,
                    "interp": config.variable[v].interpolation,
                    "two_dimensional": v.is_surface_only(),
                    "vector_variable": v.key in config.vector_variables,
                    "data_categories": config.variable[v].data_categories is not None,
                }
            )

    data = sorted(data, key=lambda k: k["value"])

    return data


@router.get("/dataset/{dataset}/{variable}/timestamps")
def timestamps(
    dataset: str = Path(title="The key of the dataset.", examples=["giops_day"]),
    variable: str = Path(title="The key of the variable.", examples=["votemper"]),
):
    """
    Returns all timestamps available for a given variable in a dataset.
    This is variable-dependent because datasets can have multiple "quantums",
    as in surface 2D variables may be hourly, while 3D variables may be daily.

    Returns:
        All timestamp pairs (e.g. [netcdf_timestamp_integer, iso_8601_date_string])
        for the given dataset and variable.
    """

    config = DatasetConfig(dataset)

    # Handle possible list of URLs for staggered grid velocity field datasets
    url = config.url if not isinstance(config.url, list) else config.url[0]
    if url.endswith(".sqlite3"):
        with SQLiteDatabase(url) as db:
            if variable in config.calculated_variables:
                data_vars = get_data_vars_from_equation(
                    config.calculated_variables[variable]["equation"],
                    [v.key for v in db.get_data_variables()],
                )
                vals = db.get_variable_timestamps(data_vars[0])
            else:
                vals = db.get_variable_timestamps(variable)
            time_dim_units = config.time_dim_units
    else:
        with open_dataset(config, variable=variable) as ds:
            vals = list(map(int, ds.nc_data.time_variable.values))
            time_dim_units = (
                config.time_dim_units or ds.nc_data.time_variable.attrs["units"]
            )
    converted_vals = time_index_to_datetime(vals, time_dim_units)

    result = []
    for idx, date in enumerate(converted_vals):
        if config.quantum == "month" or config.variable[variable].quantum == "month":
            date = datetime.datetime(date.year, date.month, 15)
        result.append({"id": vals[idx], "value": date.isoformat()})

    result = sorted(result, key=lambda k: k["id"])

    return jsonable_encoder(result)


@router.get("/dataset/{dataset}/{variable}/depths")
def depths(
    dataset: str = Path(
        title="The key of the dataset.",
        examples=["giops_day"],
    ),
    variable: str = Path(
        title="The key of the variable.",
        examples=["votemper"],
    ),
    include_all_key: bool = Query(True),
):
    """
    Returns array of all depths available for the given variable.
    """

    config = DatasetConfig(dataset)

    data = []
    with open_dataset(config, variable=variable, timestamp=-1) as ds:
        if variable not in ds.variables:
            raise HTTPException(
                status_code=404, detail=f"{variable} not found in dataset {dataset}"
            )

        v = ds.variables[variable]

        if v.has_depth():
            if include_all_key:
                data.append({"id": "all", "value": "All Depths"})

            for idx, value in enumerate(np.round(ds.depths)):
                data.append({"id": idx, "value": "%d m" % (value)})

            if len(data) > 0:
                data.insert(0, {"id": "bottom", "value": "Bottom"})

    data = [e for i, e in enumerate(data) if data.index(e) == i]

    return data


@router.get("/scale/{dataset}/{variable}/{scale}")
def scale(
    dataset: str = Path(description="The key of the dataset.", examples=["giops_day"]),
    variable: str = Path(description="The key of the variable.", examples=["votemper"]),
    scale: str = Path(description="Min/max values for scale image", examples=["-5,30"]),
):
    """
    Returns a scale bar png
    """

    bytes = plot_scale(
        {
            "dataset": dataset,
            "variable": variable,
            "scale": scale,
        }
    )

    return StreamingResponse(
        bytes, media_type="blob", headers={"Cache-Control": f"max-age={MAX_CACHE}"}
    )


@router.get(
    "/range/{dataset}/{variable}/{interp}/{radius}/{neighbours}"
    "/{projection}/{extent}/{depth}/{time}"
)
def range(
    dataset: str = Path(description="The key of the dataset.", examples=["giops_day"]),
    variable: str = Path(description="The key of the variable.", examples=["votemper"]),
    interp: e.InterpolationType = Path(description="", examples=["gaussian"]),
    radius: int = Path(
        description="Radius in km to search for neighbours", examples=[25]
    ),
    neighbours: int = Path(
        description="The max number of nearest neighbours to search for.",
        examples=[10],
    ),
    projection: Annotated[
        PROJECTIONS,
        str,
    ] = Path(
        description="EPSG code of the desired projection.",
        examples=["EPSG:3857"],
    ),
    extent: str = Path(
        description="View extent",
        examples=["-17815466.9445,3631998.6003,6683517.8652,10333997.2404"],
    ),
    depth: str = Path(
        description="Depth index",
        examples={
            "numerical index": {"value": "1"},
            "bottom index": {"value": "bottom"},
        },
    ),
    time: int = Path(description="NetCDF timestamp"),
):
    """
    Returns the min/max values of a variable for a given view extent.
    """
    extent = list(map(float, extent.split(",")))

    min_value, max_value = get_scale(
        dataset,
        variable,
        depth,
        time,
        projection,
        extent,
        interp,
        radius * 1000,
        neighbours,
    )

    return {
        "min": min_value,
        "max": max_value,
    }


@router.get("/class4")
def class4_files():
    """
    Returns a list of available class4 files.
    """
    data = class4.list_class4_files()

    return JSONResponse(data, headers={"Cache-Control": f"max-age={MAX_CACHE}"})


@router.get("/class4/{data_type}/{class4_type}")
def class4_data(
    data_type: str = Path(title="The type of data requested.", examples=["models"]),
    class4_type: str = Path(
        title="The type of the desired class4 product.", examples=["ocean_predict"]
    ),
    id: str = Query(
        description="The ID of the desired class4 data.",
        examples=["class4_20220513_GIOPS_CONCEPTS_3.3_profile_231"],
    ),
):
    """
    Returns the available models or forecasts for the selected class4 data.
    """

    if data_type == "forecasts":
        data = class4.list_class4_forecasts(id, class4_type)
    elif data_type == "models":
        data = class4.list_class4_models(id, class4_type)

    return JSONResponse(data, headers={"Cache-Control": f"max-age={MAX_CACHE}"})


@router.get("/datasets/variables/all")
def get_all_variables():
    """
    returns a list of unique variables available in the datasets
    """
    dataset_keys = DatasetConfig.get_datasets()
    variables = {}
    for dataset_key in dataset_keys:
        config = DatasetConfig(dataset_key)
        try:
            if not isinstance(config.url, list) and config.url.endswith(".sqlite3"):
                with SQLiteDatabase(config.url) as db:
                    dims = db.get_all_dimensions()
            elif not isinstance(config.url, list) and config.url == "icechunk":
                with open_dataset(config) as ds:
                    dims = list(ds.nc_data.dataset.dims)
            else:
                if not isinstance(config.url, list):
                    data = xr.open_mfdataset([config.url])
                else:
                    data = xr.open_mfdataset(config.url)
                dims = data.dims
            has_depth = "depth" in dims

            for variable in config.variables:
                variable_name = config.variable[variable].name
                scale = config.variable[variable].scale

                entry = {
                    "dataset_id": dataset_key,
                    "variable_id": variable,
                    "variable_scale": scale,
                    "vector_variables": variable in config.vector_variables
                    and config.model_class == "Mercator",
                    "depth": has_depth,
                }

                if variable_name in variables:
                    variables[variable_name].append(entry)
                else:
                    variables[variable_name] = [entry]
        except Exception:
            continue
    return variables


@router.get("/datasets/filter/date")
def filter_datasets_by_date(
    target_date: str = Query(description="Target date in ISO format"),
    dataset_ids: str = Query(description="Comma-separated dataset IDs to filter from"),
):
    """
    Returns only matching dataset IDs for date filter.
    """
    dataset_id_list = [id.strip() for id in dataset_ids.split(",") if id.strip()]

    matching_dataset_ids = []
    parsed_date = dateparse(target_date)

    for dataset_id in dataset_id_list:
        config = DatasetConfig(dataset_id)
        url = config.url if not isinstance(config.url, list) else config.url[0]
        try:
            if url.endswith(".sqlite3"):
                with SQLiteDatabase(url) as db:
                    vals = np.array(db.get_all_timestamps())
                    time_dim_units = config.time_dim_units
                    converted_times = time_index_to_datetime(
                        [np.min(vals), np.max(vals)], time_dim_units
                    )
                if (
                    converted_times[0] <= parsed_date
                    and converted_times[1] >= parsed_date
                ):
                    matching_dataset_ids.append(dataset_id)
            else:
                parsed_date = np.datetime64(parsed_date)
                if not isinstance(config.url, list):
                    data = xr.open_mfdataset([config.url])
                else:
                    data = xr.open_mfdataset(config.url)
                time_vals = data.time.values
                if time_vals.min() <= parsed_date and time_vals.max() >= parsed_date:
                    matching_dataset_ids.append(dataset_id)
        except Exception:
            continue

    return matching_dataset_ids


@router.get("/datasets/filter/location")
def filter_datasets_by_location(
    latitude: int | float = Query(description="Latitude coordinate"),
    longitude: int | float = Query(description="Longitude coordinate"),
    dataset_ids: str = Query(description="Comma-separated dataset IDs to filter from"),
):
    """
    Returns only matching dataset IDs for location filter.
    """

    settings = get_settings()

    dataset_id_list = [id.strip() for id in dataset_ids.split(",") if id.strip()]

    point = Point([longitude, latitude])
    shapes_dir = pathlib.Path(settings.dataset_shape_file_dir)

    matching_dataset_ids = []

    for dataset_id in dataset_id_list:
        name = dataset_id + ".pkl"
        path = shapes_dir / name

        if not path.exists():
            continue

        with open(path, "rb") as f:
            poly = pickle.load(f)

        if poly.intersects(point):
            matching_dataset_ids.append(dataset_id)

    return matching_dataset_ids


@router.get("/class4/{class4_type}")
def class4_file(
    class4_type: str = Path(
        title="The type of the desired class4 product.", examples=["ocean_predict"]
    ),
    projection: Annotated[
        PROJECTIONS, Query(description="EPSG projection code.", examples=["EPSG:3857"])
    ] = "EPSG:3857",
    resolution: int = Query(description="The map resolution.", examples=["9784"]),
    extent: str = Query(
        description="The extent of the area bounding the data.",
        examples=["-15936951,1411044,4805001,12554952"],
    ),
    id: str = Query(
        description="The ID of the desired class4 data.",
        examples=["class4_20220513_GIOPS_CONCEPTS_3.3_profile_231"],
    ),
):
    """
    Returns a FeatureCollection of class4 data points for the selected parameters.
    """

    data = class4.class4(class4_type, id, projection, resolution, extent)

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/subset/{dataset}/{variables}")
def subset_query(
    request: Request,
    dataset: str = Path(title="The key of the dataset.", examples=["giops_day"]),
    variables: str = Path(title="The variables keys.", examples=["votemper"]),
    output_format: str = Query("NETCDF4", description="", examples=["NETCDF4"]),
    min_range: str = Query(
        description="The lower bound of the plot extent.",
        examples=["45.318100000000015,-59.3802"],
    ),
    max_range: str = Query(
        description="The upper bound of the plot extent.",
        examples=["45.994500000000016,-56.9418"],
    ),
    time: str = Query(description="", examples=["2283984000,2283984000"]),
    depth: str = Query(None, description="Optional depth index (e.g. 0 or 'bottom')"),
    should_zip: str = Query("1", description="", examples=["1"]),
):
    working_dir = None
    subset_filename = None

    args = {**request.path_params, **request.query_params}

    if "area" in args.keys():
        # Predefined area selected
        area = args.get("area")
        sp = area.split("/", 1)

        data = utils.misc.list_areas(sp[0], simplify=False)

        b = [x for x in data if x.get("key") == area]
        args = args.to_dict()
        args["polygons"] = b[0]["polygons"]

    config = DatasetConfig(dataset)
    time_range = time.split(",")
    variables = variables.split(",")
    with open_dataset(
        config,
        variable=variables,
        timestamp=int(time_range[0]),
        endtime=int(time_range[1]),
    ) as dataset:
        try:
            working_dir, subset_filename = dataset.nc_data.subset(args)
        except ClientError as error:
            raise HTTPException(
                status_code=error.status_code, detail=error.message
            ) from error

    return FileResponse(
        pathlib.Path(working_dir, subset_filename),
        headers={
            "Cache-Control": "max-age=300",
            "Content-Disposition": f'attachment; filename="{subset_filename}"',
        },
    )


@router.get("/plot/colormaps")
def colormaps():
    """
    Returns list of available colormaps
    """

    data = sorted(
        [{"id": i, "value": n} for i, n in plotting.colormap.colormap_names.items()],
        key=lambda k: k["value"],
    )
    data.insert(0, {"id": "default", "value": "Default for Variable"})

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/plot/colormaps.png")
def colormaps_png():
    """
    Returns image of available colourmaps
    """

    img = plot_colormaps()

    return StreamingResponse(
        img,
        media_type="image/png",
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/point_depth")
def point_depth(
    latitude: float = Query(
        title="Latitude",
        examples=[49.25],
    ),
    longitude: float = Query(
        title="Longitude",
        examples=[-127.45],
    ),
    zoom: int = Query(
        title="Zoom",
        examples=[4],
    ),
):
    """
    Returns the depth for a given point.
    """

    settings = get_settings()

    if zoom > 8:
        zoom = 8

    with xr.open_dataset(settings.etopo_file % ("EPSG:3857", zoom)) as ds:
        topo_ds = ds.sel(lat=latitude, lon=longitude, method="nearest")
        depth = topo_ds["z"]

        depth = -float(depth) if depth < 0 else 0.0

    if np.isnan(depth) or np.abs(depth) > 11000:
        return None

    return depth


@router.get("/dataset/{dataset}/{variable}/{time}/point_data")
def point_data(
    dataset: str = Path(title="The key of the dataset.", examples=["giops_day"]),
    variable: str = Path(title="The variable key.", examples=["votemper"]),
    time: int = Path(title="NetCDF timestamp", examples=[2422094400]),
    depth: str = Query(title="Depth Index", examples=["0", "bottom"]),
    latitude: float = Query(title="Latitude", examples=[49.25]),
    longitude: float = Query(title="Longitude", examples=[-127.45]),
):
    """
    Returns the data value for a dataset at a given point.
    """

    config = DatasetConfig(dataset)

    with open_dataset(config, variable=variable, timestamp=time) as ds:
        point_data = ds.get_point(latitude, longitude, depth, variable, time)

    if (
        np.isnan(point_data)
        or np.isnan(point_data.data)
        or not np.isfinite(point_data.data)
        or np.abs(point_data.data) > 10000
    ):
        return None

    return round(float(point_data.data), 2)


@router.get("/plot/{plot_type}")
async def plot(
    plot_type: str = Path(title="The key of the dataset.", examples=["profile"]),
    query: str = Query(
        description="Collection of plot arguments.",
        examples=[
            (
                '{"dataset":"giops_day","names":[],"plotTitle":"","showmap":false,'
                + '"station":[[45,-45]],"time":2284761600,"variable":["votemper"]}'
            )
        ],
    ),
    save: bool = Query(False, description="Wether or not to save the plot. "),
    format: str = Query(
        default="json",
        description="Plot format.",
        examples=["png"],
    ),
    size: str = Query(
        default="15x9",
        description="The size of the plot.",
        examples=["15x9"],
    ),
    dpi: int = Query(
        72, description="The resoltuion of the plot (dpi).", examples=[72]
    ),
    db: Session = Depends(get_db),
):
    """
    Interface for all plotting operations. Update example query with valid timestamp to
    test.
    """

    if format == "json":

        def make_response(data, mime):
            b64 = base64.encodebytes(data).decode()

            return Response(
                json.dumps("data:%s;base64,%s" % (mime, b64)),
                media_type=mime,
                headers={"Cache-Control": "max-age=300"},
            )

    elif format == "nc":

        def make_response(data, mime):
            return FileResponse(
                pathlib.Path(data),
                media_type=mime,
                headers={
                    "Cache-Control": "max-age=300",
                    "Content-Disposition": f'attachment; filename="{data}"',
                },
            )

    else:

        def make_response(data, mime):
            return Response(
                data, media_type=mime, headers={"Cache-Control": "max-age=300"}
            )

    query = json.loads(query)
    dataset = query.get("dataset")
    options = {
        "format": format,
        "size": size,
        "dpi": dpi,
    }

    # Determine which plotter we need.
    if plot_type == "map":
        plotter = MapPlotter(dataset, query, **options)
    elif plot_type == "transect":
        plotter = TransectPlotter(dataset, query, **options)
    elif plot_type == "timeseries":
        plotter = TimeseriesPlotter(dataset, query, **options)
    elif plot_type == "ts":
        plotter = TemperatureSalinityPlotter(dataset, query, **options)
    elif plot_type == "sound":
        plotter = SoundSpeedPlotter(dataset, query, **options)
    elif plot_type == "profile":
        plotter = ProfilePlotter(dataset, query, **options)
    elif plot_type == "hovmoller":
        plotter = HovmollerPlotter(dataset, query, **options)
    elif plot_type == "observation":
        plotter = ObservationPlotter(dataset, query, db, **options)
    elif plot_type == "track":
        plotter = TrackPlotter(dataset, query, db, **options)
    elif plot_type == "class4":
        plotter = Class4Plotter(dataset, query, **options)
    elif plot_type == "stick":
        plotter = StickPlotter(dataset, query, **options)
    else:
        raise HTTPException(
            status_code=404, detail=f"Incorrect plot type ({plot_type}) provided."
        )

    img, mime, filename = plotter.run()

    if img:
        response = make_response(img, mime)
    else:
        raise FAILURE

    if save:
        response.headers["Content-Disposition"] = f'attachment; filename="{filename}"'

    return response


@router.get("/kml/point")
def kml_points():
    """
    Returns the KML groups containing points of interest from hard-coded KML files
    """
    return JSONResponse(
        utils.misc.list_kml_files("point"),
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/kml/point/{id}")
def kml_point(
    id: str = Path(examples=["NL-AZMP_Stations"]),
    projection: Annotated[
        PROJECTIONS,
        Query(
            description="EPSG code for desired projection. Used to map resulting KML \
            coords",
            examples=["EPSG:3857"],
        ),
    ] = "EPSG:3857",
    view_bounds: str = Query(
        None,
        description="Used to exclude KML points that aren't visible. Useful for \
            filtering large KML groups.",
    ),
):
    """
    Returns the GeoJSON representation of the features contained in the KML file id.
    """

    return JSONResponse(
        utils.misc.points(id, projection, view_bounds),
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/kml/line")
def kml_lines():
    """
    Returns the KML groups containing lines of interest from hard-coded KML files
    """
    return JSONResponse(
        utils.misc.list_kml_files("line"),
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/kml/line/{id}")
def kml_line(
    id: str = Path(examples=["NL-AZMP_Stations"]),
    projection: Annotated[
        PROJECTIONS,
        Query(
            description="EPSG code for desired projection. Used to map resulting KML \
            coords",
            examples=["EPSG:3857"],
        ),
    ] = "EPSG:3857",
    view_bounds: str = Query(
        None,
        description="Used to exclude KML points that aren't visible. Useful for \
            filtering large KML groups.",
    ),
):
    """
    Returns the GeoJSON representation of the features contained in the KML file id.
    """
    return JSONResponse(
        utils.misc.lines(id, projection, view_bounds),
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/kml/area")
def kml_areas():
    """
    Returns the KML groups containing areas of interest from hard-coded KML files
    """
    return JSONResponse(
        utils.misc.list_kml_files("area"),
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/kml/area/{id}")
def kml_area(
    id: str = Path(examples=["NL-AZMP_Stations"]),
    projection: Annotated[
        PROJECTIONS,
        Query(
            description="EPSG code for desired projection. Used to map resulting KML \
            coords",
            examples=["EPSG:3857"],
        ),
    ] = "EPSG:3857",
    resolution: int = Query(
        description="Used to exclude KML points that aren't visible. Useful for \
            filtering large KML groups.",
    ),
    view_bounds: str = Query(
        None,
        description="Used to exclude KML points that aren't visible. Useful for \
            filtering large KML groups.",
    ),
):
    """
    Returns the GeoJSON representation of the features contained in the KML file id.
    """
    return JSONResponse(
        utils.misc.areas(id, projection, resolution, view_bounds),
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/tiles/{dataset}/{variable}/{time}/{depth}/{zoom}/{x}/{y}")
async def data_tile(
    dataset: str = Path(description="The key of the dataset.", examples=["giops_day"]),
    variable: str = Path(description="The key of the variable.", examples=["votemper"]),
    time: int = Path(description="NetCDF timestamp"),
    depth: str = Path(description="Depth index", examples=[0]),
    zoom: int = Path(examples=[4]),
    x: int = Path(examples=[0]),
    y: int = Path(examples=[1]),
    projection: Annotated[
        PROJECTIONS, Query(description="EPSG projection code.", examples=["EPSG:3857"])
    ] = "EPSG:3857",
    interp: e.InterpolationType = Query(default="gaussian"),
    radius: int = Query(default=25, examples=[25]),
    neighbours: int = Query(default=10, examples=[10]),
    scale: str = Query(examples=["-5,30"]),
):
    """
    Produces the map data tiles
    """

    settings = get_settings()

    f = os.path.join(
        settings.cache_dir,
        "api",
        "v2.0",
        "tiles",
        str(interp),
        str(radius),
        str(neighbours),
        projection,
        dataset,
        variable,
        str(time),
        depth,
        scale,
        str(zoom),
        str(x),
        f"{y}.png",
    )
    if os.path.isfile(f):
        return FileResponse(
            f,
            media_type="image/png",
            headers={"Cache-Control": f"max-age={MAX_CACHE}"},
        )

    if depth != "bottom" and depth != "all":
        depth = int(depth)

    img = await plotting.tile.plot(
        projection,
        x,
        y,
        zoom,
        {
            "interp": interp,
            "radius": radius * 1000,
            "neighbours": neighbours,
            "dataset": dataset,
            "variable": variable,
            "time": time,
            "depth": depth,
            "scale": scale,
        },
    )

    buf = BytesIO()
    img.save(buf, format="PNG", optimize=True)
    buf.seek(0)

    return _cache_and_send_img(buf, f)


@router.get(
    "/tiles/quiver/{dataset}/{variable}/{time}/{depth}/{density_adj}/{zoom}/{x}/{y}"
)
async def quiver_tile(
    dataset: str = Path(description="The key of the dataset.", examples=["giops_day"]),
    variable: str = Path(description="The key of the variable.", examples=["votemper"]),
    time: int = Path(description="NetCDF timestamp"),
    depth: str = Path(description="Depth index", examples=[0]),
    density_adj: int = Path(description="Quiver density adjustment", examples=[1]),
    zoom: int = Path(examples=[4]),
    x: int = Path(examples=[0]),
    y: int = Path(examples=[1]),
    projection: Annotated[PROJECTIONS, str] = Query(
        default="EPSG:3857", description="EPSG projection code.", examples=["EPSG:3857"]
    ),
):
    """
    Returns a geojson representation of requested model data.
    """

    settings = get_settings()

    cached_file_name = os.path.join(
        settings.cache_dir,
        "api",
        "v2.0",
        "tiles",
        "quiver",
        projection,
        dataset,
        variable,
        str(time),
        depth,
        str(density_adj),
        str(zoom),
        str(x),
        f"{y}.geojson",
    )

    if os.path.isfile(cached_file_name):
        log().info(f"Using cached {cached_file_name}.")
        return FileResponse(cached_file_name, media_type="application/json")

    data = await plotting.tile.quiver(
        dataset,
        variable,
        time,
        depth,
        density_adj,
        x,
        y,
        zoom,
        projection,
    )

    path = pathlib.Path(cached_file_name).parent
    path.mkdir(parents=True, exist_ok=True)
    with open(cached_file_name, "w", encoding="utf-8") as f:
        geojson.dump(data, f)

    return data


@router.get("/tiles/bath/{zoom}/{x}/{y}")
async def bathymetry_tiles(
    zoom: Annotated[int, Path(ge=0, le=12, examples=[8])],
    x: Annotated[int, Path(ge=0, examples=[88])],
    y: Annotated[int, Path(ge=0, examples=[85])],
    projection: Annotated[
        PROJECTIONS, Query(description="EPSG projection code.", examples=["EPSG:3857"])
    ] = "EPSG:3857",
):
    """
    Generates bathymetry vector tiles
    """

    if zoom < 0 or zoom > 22 or x < 0 or y < 0 or x >= (1 << zoom) or y >= (1 << zoom):
        raise HTTPException(status_code=400, detail="Tile coordinates out of bounds")

    settings = get_settings()
    requestf = get_cached_tile_path(f"bath/{projection}/{zoom}/{x}/{y}.pbf")
    shape_file_dir = pathlib.Path(settings.shape_file_dir)
    cache_headers = {"Cache-Control": f"max-age={MAX_CACHE}"}

    if not requestf.is_file():
        tile_db_path = shape_file_dir / f"onav_bathy_{projection}.mbtiles"

        if not tile_db_path.is_file():
            raise HTTPException(status_code=404, detail="Tile database not found.")

        db_uri = f"{tile_db_path.resolve().as_uri()}?mode=ro"
        with closing(sqlite3.connect(db_uri, uri=True)) as connection:
            selector = connection.cursor()
            selector.execute(
                "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ?",
                (zoom, x, y),
            )
            tile = selector.fetchone()

        if tile is None:
            return FileResponse(
                shape_file_dir / "blank.mbt",
                media_type="image/png",
                headers=cache_headers,
            )

        requestf.parent.mkdir(parents=True, exist_ok=True)
        decompressed_tile = gzip.decompress(tile[0])
        with tempfile.NamedTemporaryFile(dir=requestf.parent, delete=False) as tmp_file:
            tmp_file.write(decompressed_tile)
            tmp_name = tmp_file.name
        os.replace(tmp_name, requestf)

    return FileResponse(
        requestf,
        media_type="image/png",
        headers=cache_headers,
    )


@router.get("/tiles/topo/{zoom}/{x}/{y}")
def topography_tiles(
    zoom: Annotated[int, Path(ge=0, le=12, examples=[8])],
    x: Annotated[int, Path(ge=0, examples=[88])],
    y: Annotated[int, Path(ge=0, examples=[85])],
    projection: Annotated[
        PROJECTIONS, Query(description="EPSG projection code.", examples=["EPSG:3857"])
    ] = "EPSG:3857",
):
    """
    Generates topographical raster tiles
    """

    if zoom < 0 or zoom > 22 or x < 0 or y < 0 or x >= (1 << zoom) or y >= (1 << zoom):
        raise HTTPException(status_code=400, detail="Tile coordinates out of bounds")

    settings = get_settings()
    requestf = get_cached_tile_path(f"topo/{projection}/{zoom}/{x}/{y}.png")
    shape_file_dir = pathlib.Path(settings.shape_file_dir)
    cache_headers = {"Cache-Control": f"max-age={MAX_CACHE}"}

    if not requestf.is_file():
        tile_db_path = shape_file_dir / f"onav_basemap_{projection}.mbtiles"

        if not tile_db_path.is_file():
            raise HTTPException(status_code=404, detail="Tile database not found.")

        db_uri = f"{tile_db_path.resolve().as_uri()}?mode=ro"
        with closing(sqlite3.connect(db_uri, uri=True)) as connection:
            selector = connection.cursor()
            selector.execute(
                "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ?",
                (zoom, x, y),
            )
            tile = selector.fetchone()

        if tile is None:
            return FileResponse(
                shape_file_dir / "blank.mbt",
                media_type="image/png",
                headers=cache_headers,
            )

        requestf.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=requestf.parent, delete=False) as tmp_file:
            tmp_file.write(tile[0])
            tmp_name = tmp_file.name
        os.replace(tmp_name, requestf)

    return FileResponse(
        requestf,
        media_type="image/png",
        headers=cache_headers,
    )


@router.get("/observation/time_range")
def observation_time_range(db: Session = Depends(get_db)):
    """
    Returns the current observations time range.
    """
    time_range = ob_queries.get_station_time_range(db)

    response = {
        "start_time": time_range[0].isoformat(),
        "end_time": time_range[1].isoformat(),
    }

    return JSONResponse(
        response,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )
    return


@router.get("/observation/datatypes.json")
def observation_datatypes(db: Session = Depends(get_db)):
    """
    Returns the list of observational data types. Used in ObservationSelector.
    """

    data = [
        {
            "id": dt.key,
            "value": dt.name,
        }
        for dt in ob_queries.get_datatypes(db)
    ]

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/meta_keys/{platform_types}.json")
def observation_keys(
    platform_types: str = Path(
        title="List of platform types (comma seperated).",
        examples=["argo,drifter,animal,mission,glider"],
    ),
    db: Session = Depends(get_db),
):
    """
    Gets the set of metadata keys for a list of platform types. Used in
    ObservationSelector.
    """

    data = ob_queries.get_meta_keys(db, platform_types.split(","))

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/meta_values/{platform_types}/{key}.json")
def observation_values(
    platform_types: str = Path(
        title="List of platform types (comma seperated).",
        examples=["argo"],
    ),
    key: str = Path(
        title="Metadata key",
        examples=["Float unique identifier"],
    ),
    db: Session = Depends(get_db),
):
    """
    Gets the set of metadata values for a list of platform types and key. Used in
    ObservationSelector.
    """

    data = ob_queries.get_meta_values(db, platform_types.split(","), key)

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/tracktimerange/{platform_id}.json")
def observation_tracktime(
    platform_id: str = Path(
        title="Platform ID.",
        examples=["1344"],
    ),
    db: Session = Depends(get_db),
):
    """
    Queries the min and max times for the track. Used in TrackWindow.
    """

    platform = db.query(Platform).get(platform_id)
    data = (
        db.query(
            func.min(Station.time),
            func.max(Station.time),
        )
        .filter(Station.platform == platform)
        .one()
    )
    resp = {
        "min": data[0].isoformat(),
        "max": data[1].isoformat(),
    }

    return JSONResponse(
        resp,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/track/{query}.json")
def observation_track(
    query: str = Path(
        title="List of key=value pairs, seperated by &",
        examples=["start_date=2019-01-01&end_date=2019-06-01&quantum=year"],
    ),
    db: Session = Depends(get_db),
):
    """
    Observational query for tracks. Used in ObservationSelector.
    """
    query_dict = {key: value for key, value in [q.split("=") for q in query.split("&")]}
    data = []
    params = {}

    MAPPING = {
        "start_date": "starttime",
        "end_date": "endtime",
        "platform_type": "platform_types",
        "meta_key": "meta_key",
        "meta_value": "meta_value",
    }
    for k, v in query_dict.items():
        if k not in MAPPING:
            continue

        if k in ["start_date", "end_date"]:
            params[MAPPING[k]] = dateparse(v)
        elif k in ["datatype", "meta_key", "meta_value"]:
            if k == "meta_key" and v == "Any":
                continue
            if k == "meta_value" and query_dict.get("meta_key") == "Any":
                continue

            params[MAPPING[k]] = v
        elif k == "platform_type":
            params[MAPPING[k]] = v.split(",")
        else:
            params[MAPPING[k]] = float(v)

    if "area" in query_dict:
        area = json.loads(query_dict.get("area"))
        if len(area) > 1:
            lats = [c[0] for c in area]
            lons = [c[1] for c in area]
            params["minlat"] = min(lats)
            params["minlon"] = min(lons)
            params["maxlat"] = max(lats)
            params["maxlon"] = max(lons)
        else:
            params["latitude"] = area[0][0]
            params["longitude"] = area[0][1]
            params["radius"] = float(query_dict.get("radius", 10))

        platforms = ob_queries.get_platforms(db, **params)
        for param in [
            "minlat",
            "maxlat",
            "minlon",
            "maxlon",
            "latitude",
            "longitude",
            "radius",
        ]:
            if param in params:
                del params[param]

        params["platforms"] = platforms

    coordinates = ob_queries.get_platform_tracks(
        db, query_dict.get("quantum", "day"), **params
    )

    df = pd.DataFrame(np.array(coordinates), columns=["id", "type", "lon", "lat"])
    df["id"] = df.id.astype(int)
    df = df.groupby("id").filter(lambda id: len(id) > 1)

    if len(df) > 0:
        df["coordinates"] = df[["lon", "lat"]].values.tolist()
        df["type"] = df["type"].apply(lambda t: t.name)
        df = (
            df[["id", "type", "coordinates"]]
            .groupby(["id", "type"])
            .agg(list)
            .reset_index()
        )

        data = [
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": row[2],
                },
                "properties": {
                    "id": int(row[0]),
                    "type": row[1],
                    "class": "observation",
                },
            }
            for row in df.values
            if len(row[2]) > 1
        ]

    result = {
        "type": "FeatureCollection",
        "features": data,
    }

    return JSONResponse(
        result,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/point/{query}.json")
def observation_point(
    query: str = Path(
        title="List of key=value pairs, seperated by &",
        examples=[
            (
                "start_date=2019-01-01&end_date=2019-06-01&"
                + "datatype=sea_water_temperature"
            )
        ],
    ),
    db: Session = Depends(get_db),
):
    """
    Observational query for points. Used in ObservationSelector.
    """
    query_dict = {key: value for key, value in [q.split("=") for q in query.split("&")]}
    data = []
    params = {}
    MAPPING = {
        "start_date": "starttime",
        "end_date": "endtime",
        "datatype": "variable",
        "platform_type": "platform_types",
        "meta_key": "meta_key",
        "meta_value": "meta_value",
        "mindepth": "mindepth",
        "maxdepth": "maxdepth",
    }
    for k, v in query_dict.items():
        if k not in MAPPING:
            continue

        if k in ["start_date", "end_date"]:
            params[MAPPING[k]] = dateparse(v)
        elif k in ["datatype", "meta_key", "meta_value"]:
            if k == "meta_key" and v == "Any":
                continue
            if k == "meta_value" and query_dict.get("meta_key") == "Any":
                continue

            params[MAPPING[k]] = v
        elif k == "platform_type":
            params[MAPPING[k]] = v.split(",")
        else:
            params[MAPPING[k]] = float(v)

    checkpoly = False
    with_radius = False
    if "area" in query_dict:
        area = json.loads(query_dict.get("area"))
        if len(area) > 1:
            lats = [c[0] for c in area]
            lons = [c[1] for c in area]
            params["minlat"] = min(lats)
            params["minlon"] = min(lons)
            params["maxlat"] = max(lats)
            params["maxlon"] = max(lons)
            poly = Polygon(LinearRing(area))
            checkpoly = True
        else:
            params["latitude"] = area[0][0]
            params["longitude"] = area[0][1]
            params["radius"] = float(query_dict.get("radius", 10))
            with_radius = True

    if with_radius:
        stations = ob_queries.get_stations_radius(session=db, **params)
    else:
        stations = ob_queries.get_stations(session=db, **params)

    if len(stations) > 500:
        stations = stations[:: round(len(stations) / 500)]

    df = pd.DataFrame(
        np.array(stations),
        columns=["type", "id", "name", "lat", "lon"],
    )
    df["id"] = df.id.astype(int)

    if len(df) > 0:
        df["coordinates"] = df[["lon", "lat"]].values.tolist()
        df["type"] = df["type"].apply(lambda t: t.name)

        if checkpoly:
            df["in_poly"] = df["coordinates"].apply(
                lambda c: poly.contains(Point(c[1], c[0]))
            )
            df = df.loc[df["in_poly"]]

        data = [
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": row["coordinates"],
                },
                "properties": {
                    "id": int(row.id),
                    "type": row["type"],
                    "class": "observation",
                    **({"name": row["name"]} if row["name"] is not None else {}),
                },
            }
            for idx, row in df.iterrows()
        ]

    result = {
        "type": "FeatureCollection",
        "features": data,
    }

    return JSONResponse(
        result,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/meta/{key}/{id}.json")
def observation_meta(
    key: str = Path(
        title="Type/Platform of observation.",
        examples=["station"],
    ),
    id: str = Path(
        title="id of observation.",
        examples=["21831"],
    ),
    db: Session = Depends(get_db),
):
    """
    Observational query for all the metadata for a platform or station. Used in Map for
    the observational tooltip.
    """

    data = {}
    if key == "station":
        station = db.query(Station).get(id)
        data["Time"] = station.time.isoformat(" ")
        if station.name:
            data["Station Name"] = station.name

        platform = station.platform

    elif key == "platform":
        platform = db.query(Platform).get(id)
    else:
        raise FAILURE

    data.update(platform.attrs)
    data["Platform Type"] = platform.type.name
    data = {k: data[k] for k in sorted(data)}

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


@router.get("/observation/variables/{query}.json")
def observation_variables(
    query: str = Path(
        title=" A key=value pair, where key is either station \
            or platform and value is the id.",
        examples=["station=356768"],
    ),
    db: Session = Depends(get_db),
):
    """
    Observational query for variables for a platform or station. Used in PointWindow
    for the observational variable selection.
    """
    key, identifier = query.split("=")
    data = []

    if key == "station":
        station = db.query(Station).get(identifier)
    elif key == "platform":
        platform = db.query(Platform).get(identifier)
        station = db.query(Station).filter(Station.platform == platform).first()
    else:
        raise FAILURE

    datatype_keys = [
        k[0]
        for k in db.query(func.distinct(Sample.datatype_key))
        .filter(Sample.station == station)
        .all()
    ]

    datatypes = (
        db.query(DataType)
        .filter(DataType.key.in_(datatype_keys))
        .order_by(DataType.key)
        .all()
    )

    data = [
        {
            "id": idx,
            "value": dt.name,
        }
        for idx, dt in enumerate(datatypes)
    ]

    return JSONResponse(
        data,
        headers={"Cache-Control": f"max-age={MAX_CACHE}"},
    )


def _cache_and_send_img(bytesIOBuff: BytesIO, f: str):
    """
    Caches a rendered image buffer on disk and sends it to the browser

    bytesIOBuff: BytesIO object containing image data
    f: filename of image to be cached
    """
    p = pathlib.Path(f).parent
    p.mkdir(parents=True, exist_ok=True)

    bytesIOBuff.seek(0)
    im = Image.open(bytesIOBuff)
    im.save(f, format="PNG", optimize=True)
    bytesIOBuff.seek(0)

    return StreamingResponse(
        bytesIOBuff,
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename=#{os.path.basename(f)}"},
    )
