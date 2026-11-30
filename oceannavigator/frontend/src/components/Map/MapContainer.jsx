import React, { useState, useEffect, useContext, useMemo } from "react";

import View from "ol/View.js";
import proj4 from "proj4";
import { register } from "ol/proj/proj4.js";
import { get as getProjection, transform } from "ol/proj.js";

import Map from "./Map.jsx";
import MultiMapMousePosition from "./MultiMapMousePosition.js";
import { createBasemapLayerSource, BasemapLayer } from "./Layers/BasemapLayer";
import DataLayer from "./Layers/DataLayer";
import {
  createBathyLayerSource,
  BathymetryLayer,
} from "./Layers/BathymetryLayer";
import {
  createFeatureLayerSource,
  FeatureLayer,
} from "./Layers/FeatureLayer.jsx";
import {
  createObsDrawLayerSource,
  ObsDrawLayer,
} from "./Layers/ObsDrawLayer.jsx";
import QuiverLayer from "./Layers/QuiverLayer.jsx";
import { DrawFeatures } from "./Interactions/DrawFeatures.jsx";
import { DrawObs } from "./Interactions/DrawObs.jsx";
import { HoverSelect } from "./Interactions/HoverSelect.jsx";
import { SelectFeatures } from "./Interactions/SelectFeatures.jsx";
import {
  MapInstancesContext,
  MapSettingsContext,
} from "../../contexts/MapContext";

const DEF_CENTER = {
  "EPSG:3857": [-50, 53],
  "EPSG:32661": [0, 90],
  "EPSG:3031": [0, -90],
};

const DEF_ZOOM = {
  "EPSG:3857": 4,
  "EPSG:32661": 2,
  "EPSG:3031": 2,
};

const MIN_ZOOM = {
  "EPSG:3857": 1,
  "EPSG:32661": 2,
  "EPSG:3031": 2,
};

const MAX_ZOOM = {
  "EPSG:3857": 16,
  "EPSG:32661": 5,
  "EPSG:3031": 5,
};

const MAP_EXTENT = {
  "EPSG:3857": [-40075016.68, -20048966.1, 40075016.68, 20048966.1],
  "EPSG:32661": [
    -10637318.498257402, -10637318.498257402, 14637318.498257402,
    14637318.498257402,
  ],
  "EPSG:3031": [
    -12367396.21845986, -12367396.21845986, 12367396.21845986,
    12367396.21845986,
  ],
};

proj4.defs(
  "EPSG:32661",
  "+proj=stere +lat_0=90 +lat_ts=90 +lon_0=0 +k=0.994 +x_0=2000000 +y_0=2000000 +ellps=WGS84 +datum=WGS84 +units=m +no_defs",
);
proj4.defs(
  "EPSG:3031",
  "+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +datum=WGS84 +units=m +no_defs",
);
register(proj4);

var proj32661 = getProjection("EPSG:32661");
proj32661.setWorldExtent([-180.0, 0.0, 180.0, 90.0]);
proj32661.setExtent(MAP_EXTENT["EPSG:32661"]);

var proj3031 = getProjection("EPSG:3031");
proj3031.setWorldExtent([-180.0, -90.0, 180.0, 0.0]);
proj3031.setExtent(MAP_EXTENT["EPSG:3031"]);

export default function MapContainer({
  dataset0,
  dataset1,
  class4Type,
  updateUI,
  compareDatasets,
}) {
  const { map0, setMap0, map1, setMap1 } = useContext(MapInstancesContext);
  const { mapSettings } = useContext(MapSettingsContext);

  const view = new View({
    center: transform(
      DEF_CENTER[mapSettings.projection],
      "EPSG:4326",
      mapSettings.projection,
    ),
    projection: mapSettings.projection,
    zoom: DEF_ZOOM[mapSettings.projection],
    minZoom: MIN_ZOOM[mapSettings.projection],
    maxZoom: MAX_ZOOM[mapSettings.projection],
    extent: MAP_EXTENT[mapSettings.projection],
  });

  useEffect(() => {
    if (!map0) return;

    const targetMap = compareDatasets && map1 ? map1 : map0;
    map0.getControls().item(0)?.setMap(targetMap);
    map0.getControls().item(3)?.setMap1(targetMap);
  }, [map0, map1, compareDatasets]);

  const basemapLayerSource = useMemo(() => {
    return createBasemapLayerSource(
      mapSettings.basemap,
      mapSettings.projection,
    );
  }, [mapSettings.basemap, mapSettings.projection]);

  const bathyLayerSource = useMemo(() => {
    return createBathyLayerSource(
      mapSettings.projection,
      MIN_ZOOM[mapSettings.projection],
      MAX_ZOOM[mapSettings.projection],
      MAP_EXTENT[mapSettings.projection],
    );
  }, [mapSettings.projection]);

  const featureLayerSource = useMemo(() => {
    return createFeatureLayerSource();
  }, []);

  const obsDrawLayerSource = useMemo(() => {
    return createObsDrawLayerSource();
  }, []);

  const map0Controls = useMemo(() => [new MultiMapMousePosition()], []);

  return (
    <div className="map-container">
      <Map
        className="map"
        map={map0}
        setMap={setMap0}
        view={view}
        controls={map0Controls}
        dataset={dataset0}
        compareDatasets={compareDatasets}
      >
        <BasemapLayer
          name="basemap0"
          map={map0}
          source={basemapLayerSource}
          zIndex={mapSettings.basemap === "chs" ? 1 : 0}
        />
        <DataLayer
          name="dataLayer0"
          map={map0}
          dataset={dataset0}
          mapSettings={mapSettings}
          zIndex={mapSettings.basemap === "chs" ? 0 : 1}
        />
        <BathymetryLayer
          name="bathymetryLayer0"
          map={map0}
          source={bathyLayerSource}
          mapSettings={mapSettings}
        />
        <FeatureLayer
          name="featureLayer0"
          source={featureLayerSource}
          map={map0}
          projection={mapSettings.projection}
        />
        <ObsDrawLayer
          name="ObsDrawLayer0"
          source={obsDrawLayerSource}
          map={map0}
        />
        <QuiverLayer
          name="quiverLayer0"
          map={map0}
          dataset={dataset0}
          projection={mapSettings.projection}
        />
        <SelectFeatures map={map0} projection={mapSettings.projection} />
        <HoverSelect
          map={map0}
          source={featureLayerSource}
          projection={mapSettings.projection}
        />
        <DrawFeatures map={map0} source={featureLayerSource} />
        <DrawObs
          map={map0}
          source={obsDrawLayerSource}
          projection={mapSettings.projection}
        />
      </Map>
      {compareDatasets ? (
        <Map
          className="map"
          map={map1}
          setMap={setMap1}
          view={view}
          dataset={dataset1}
          compareDatasets={compareDatasets}
        >
          <BasemapLayer
            name="basemap1"
            map={map1}
            source={basemapLayerSource}
            hideLayer={mapSettings.hideDataLayer}
            zIndex={mapSettings.basemap === "chs" ? 1 : 0}
          />
          <DataLayer
            name="dataLayer1"
            map={map1}
            dataset={dataset1}
            mapSettings={mapSettings}
            zIndex={mapSettings.basemap === "chs" ? 0 : 1}
          />
          <BathymetryLayer
            name="bathymetryLayer"
            map={map1}
            source={bathyLayerSource}
            mapSettings={mapSettings}
          />
          <FeatureLayer
            name="featureLayer"
            source={featureLayerSource}
            map={map1}
            projection={mapSettings.projection}
          />
          <ObsDrawLayer
            name="ObsDrawLayer1"
            source={obsDrawLayerSource}
            map={map1}
          />
          <QuiverLayer
            name="quiverLayer1"
            map={map1}
            dataset={dataset1}
            projection={mapSettings.projection}
          />
          <SelectFeatures map={map1} projection={mapSettings.projection} />
          <HoverSelect
            map={map1}
            source={featureLayerSource}
            projection={mapSettings.projection}
          />
          <DrawFeatures map={map1} source={featureLayerSource} />
          <DrawObs
            map={map1}
            source={obsDrawLayerSource}
            projection={mapSettings.projection}
          />
        </Map>
      ) : null}
    </div>
  );
}
