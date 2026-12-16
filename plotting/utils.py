import datetime
import re

import cartopy.crs as ccrs
import cartopy.feature as cfeature
import matplotlib.pyplot as plt
import numpy as np
import pint

from oceannavigator.settings import get_settings
from time import strftime

settings = get_settings()


def get_filename(plot_type, dataset_name, extension):
    if extension == "stats":
        plot_type += "_statistics"
        extension = "csv"
    outname = [plot_type, dataset_name, datetime.datetime.now().isoformat()]

    return "%s.%s" % ("_".join(map(str, outname)), extension)


def get_mimetype(filetype: str):
    if filetype:
        filetype = filetype.lower()

    if filetype == "png":
        mime = "image/png"
    elif filetype == "jpeg":
        mime = "image/jpeg"
    elif filetype == "svg":
        mime = "image/svg+xml"
    elif filetype == "pdf":
        mime = "application/pdf"
    elif filetype == "ps":
        mime = "application/postscript"
    elif filetype == "tiff":
        mime = "image/tiff"
    elif filetype == "eps":
        mime = "application/postscript"
    elif filetype == "geotiff":
        mime = "image/geotifffloat64"
    elif filetype == "csv":
        mime = "text/csv"
    elif filetype == "odv":
        mime = "text/plain"
        filetype = "txt"
    elif filetype == "stats":
        mime = "text/csv"
    elif filetype == "nc":
        mime = "application/postscript"
    elif filetype == "jjyy":
        mime = "text/plain"
        filetype = "txt"
    else:
        filetype = "png"
        mime = "image/png"

    return (filetype, mime)


def normalize_scale(data, variable_config):
    value = data.compressed()
    if value.size == 0:
            
      return variable_config.scale
    
    vmin = float(np.amin(data))
    vmax = float(np.amax(data)) 

   

    if variable_config.is_zero_centered:
        vmax = max(abs(vmax), abs(vmin))
        vmin = -vmax

    if variable_config.unit == "fraction":
        vmin = 0
        vmax = 1

    return vmin, vmax


def mathtext(text):
    if re.search(r"[Cc]elsius", text):
        text = re.sub(r"(degree[_ ])?[Cc]elsius", "\u00b0C", text)
    if re.search(r"[Kk]elvin", text):
        text = re.sub(r"(degree[_ ])?[Kk]elvin", "\u00b0K", text)
    if re.search(r"-[0-9]", text):
        text = re.sub(r" ([^- ])-1", r"/\1", text)
        text = re.sub(r" ([^- ])-([2-9][0-9]*)", r"/\1^\2", text)
        text = re.sub(r"([a-z]+)\^-([0-9]+)", r"/ \1^\2", text)
    if re.search(r"[/_\^\\]", text):
        return "$%s$" % text
    else:
        return text


# Plots point(s) on a map (called when "Show Location" is true)
def _map_plot(points, grid_loc, path=True, quiver=True):
    minlat = np.min(points[0, :])
    maxlat = np.max(points[0, :])
    minlon = np.min(points[1, :])
    maxlon = np.max(points[1, :])
    lat_d = max(maxlat - minlat, 20)
    lon_d = max(maxlon - minlon, 20)
    lat_d /= 10
    lon_d /= 10
    minlat -= lat_d
    minlon -= lon_d
    maxlat += lat_d
    maxlon += lon_d
    if minlat < -90:
        minlat = -90
    if maxlat > 90:
        maxlat = 90

    plot_projection = ccrs.Mercator(
        central_longitude=np.mean([minlon, maxlon]),
    )
    pc_projection = ccrs.PlateCarree()

    extent = [minlon, maxlon, minlat, maxlat]

    m = plt.subplot(grid_loc, projection=plot_projection)
    m.set_extent(extent)
    m.coastlines()

    if path:
        marker = ""
        if (np.round(points[1, :], 2) == np.round(points[1, 0], 2)).all() and (
            np.round(points[0, :], 2) == np.round(points[0, 0], 2)
        ).all():
            marker = "."
        m.plot(
            points[1, :],
            points[0, :],
            color="r",
            linestyle="-",
            marker=marker,
            transform=pc_projection,
            zorder=2,
        )
        if quiver:
            qx = np.array([points[1, -1]])
            qy = np.array([points[0, -1]])
            qu = np.array([points[1, -1] - points[1, -2]])
            qv = np.array([points[0, -1] - points[0, -2]])
            qmag = np.sqrt(qu**2 + qv**2)
            qu /= qmag
            qv /= qmag
            m.quiver(
                qx,
                qy,
                qu,
                qv,
                pivot="tip",
                scale=8,
                width=0.25,
                minlength=0.25,
                color="r",
                transform=pc_projection,
                zorder=3,
            )
    else:
        for idx in range(0, points.shape[1]):
            m.plot(
                points[1, idx],
                points[0, idx],
                "o",
                color="r",
                transform=pc_projection,
                zorder=2,
            )

    m.gridlines(
        draw_labels={"bottom": "x", "left": "y"},
        dms=True,
        x_inline=False,
        y_inline=False,
        xlabel_style={"size": 10, "rotation": 0},
        ylabel_style={"size": 10},
        zorder=1,
    )

    img_path = "/cartopy_resources/bluemarble.png"
    try:
        img = plt.imread(settings.shape_file_dir + img_path)
        m.imshow(
            img,
            origin="upper",
            extent=(-180, 180, -90, 90),
            transform=ccrs.PlateCarree(),
            zorder=1,
        )
    except FileNotFoundError:
        print(f"Could not open {img_path}, using Cartopy feature interface.")
        m.add_feature(cfeature.LAND)
        m.add_feature(cfeature.OCEAN)


def point_plot(points, grid_loc):
    _map_plot(points, grid_loc, False)


def path_plot(points, grid_loc, quiver=True):
    _map_plot(points, grid_loc, True, quiver=quiver)


IMPERIAL_UNITS = {
    "m": "ft",
    "km": "mi",
    "m/s": "ft/s",
    "kg/m^3": "lbs/ft^3",
    "°C": "°F",
}


def get_imperial_unit(metric_unit):
    return IMPERIAL_UNITS.get(metric_unit, metric_unit)


def convert_units(value, from_unit, to_unit="None"):
    if to_unit == "None":
        to_unit = get_imperial_unit(from_unit)

    ureg = pint.UnitRegistry()

    value_m = value
    value_imp = ureg.Quantity(value_m, from_unit).to(to_unit).magnitude

    if not np.ma.isMaskedArray(value_m):
        return value_imp

    return np.ma.array(value_imp, mask=value_m.mask)


def convert_to_imperial(use_imperial_units, depths, data, variables, variable_units):
    """
    Converts the depths and data to imperial units if specified in the
        use_imperial_units list.
        use_imperial_units: list of variable names to convert to imperial units
        depths: list of depth arrays to convert
        data: 3D array of data to convert
        variables: list of variable names corresponding to the data array
        variable_units: list of units corresponding to the variables
    Returns the converted depths, data, and variable_units.
    """

    if "depth" in use_imperial_units:
        depths = convert_units(depths, "m", "ft")

    for idx, var in enumerate(variables):
        if var in use_imperial_units and var == "votemper":
            data[:, idx, :] = convert_units(data[:, idx, :], "°C", "°F")
            variable_units[idx] = "°F"

        if var in use_imperial_units and (
            var == "vozocrtx"
            or var == "vomecrty"
            or var == "magwatervel"
            or var == "sspeed"
        ):
            data[:, idx, :] = convert_units(data[:, idx, :], "m/s", "ft/s")
            variable_units[idx] = "ft/s"

        if var in use_imperial_units and (
            var == "deepsoundchannel"
            or var == "soniclayerdepth"
            or var == "deepsoundchannelbottom"
            or var == "depthexcess"
        ):
            data[:, idx, :] = convert_units(data[:, idx, :], "m", "ft")
            variable_units[idx] = "ft"

        if var in use_imperial_units and var == "density":
            data[:, idx, :] = convert_units(data[:, idx, :], "kg/m³", "lb/ft³")
            variable_units[idx] = "lb/ft³"

    return depths, data, variable_units


# Defining igoss_ascii Helper Functions:
def format_igoss_header(points, time):
    north_east_quad = 1
    south_east_quad = 3
    south_west_quad = 5
    north_west_quad = 7
    jjyy_cols = 7

    igoss_header = np.array([], dtype=str)
    for p in points:        
        latitude = p[0]
        longitude = p[1]
        if latitude > 0. and longitude > 0. :
            quad_id = north_east_quad
        elif latitude < 0. and longitude > 0. :
            quad_id = south_east_quad
        elif latitude < 0. and longitude < 0. :
            quad_id = south_west_quad
        elif latitude > 0. and longitude < 0. :
            quad_id = north_west_quad
        
        # convert decimal lat lon to deg & min
        lat = int(np.floor(latitude))       
        lat_min = int((latitude-lat)*60)
        lon = int(np.floor(abs(longitude)))
        lon_min = int((abs(longitude)-lon)*60)
        dmy = time.strftime('%d%m%y')[0 : -2] + time.strftime('%d%m%y')[-1]
        hm = time.strftime('%H%M/')
        igoss_header = np.append(igoss_header, ["JJYY ", dmy, hm,
            f"{quad_id}{lat:02.0f}{lat_min:02.0f}",
            f"{lon:03.0f}{lon_min:02.0f}",
            "88888", "04105"])
    return np.reshape(igoss_header, (len(points), 1, jjyy_cols))


def apply_lower_temp_limit(data):
    return np.where(data <= -10, -9.9, data)  # JJYY lower temperature limit is -9.9


def format_igoss_data(data, depths):
    mask_indices = data.mask
    data = apply_lower_temp_limit(data)
    temp_str = np.char.replace(np.char.mod('%04.1f', data), '.', '')  # JJYY formatted temperatures
    temp_str = np.char.replace(temp_str, '-', '5')                    # 5 is used to indicate negative temperatures
    depths_str = np.char.mod('%02i', np.round(depths % 100))          # JJYY formatted depths
    jjyy = np.char.add(depths_str, temp_str)
    jjyy[mask_indices] = ''
    return jjyy


def insert_depth_division(depths, jjyy, mask_indices): 
    depth_div = np.char.mod('999%02i', depths/100)
    idx = np.where(depth_div[0, 0, :-1] != depth_div[0, 0, 1:])[0] + 1
    depth_div[mask_indices] = ''
    return np.insert(jjyy, idx, depth_div[:, :, idx], axis=2)


def insert_closing_element(jjyy):
    closing_element = ['00000', 'ONAV']
    jjyy_cols = 7
    for i in range(len(jjyy)):
        data_idx = np.max(np.where(jjyy[i, :, :].flatten() != ''))
        jjyy[i, :, data_idx+1:data_idx+3] = closing_element
    igoss_data = np.pad(jjyy, ((0, 0), (0, 0), (0, jjyy_cols-jjyy.shape[2] % jjyy_cols)), 'constant', constant_values=(''))
    return igoss_data
