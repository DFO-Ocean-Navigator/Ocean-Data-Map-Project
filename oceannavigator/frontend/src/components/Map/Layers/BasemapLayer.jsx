import React, { useEffect, useRef } from "react";
import OlTileLayer from "ol/layer/Tile";
import XYZ from "ol/source/XYZ";
import TileWMS from "ol/source/TileWMS.js";

export function createBasemapLayerSource(basemap, projection) {
  switch (basemap) {
    case "topo":
      return new XYZ({
        url: `/api/v2.0/tiles/topo/{z}/{x}/{y}?projection=${projection}`,
        projection: projection,
      });
    case "ocean":
      return new XYZ({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}",
        projection: "EPSG:3857",
      });
    case "world":
      return new XYZ({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        projection: "EPSG:3857",
      });
    case "chs":
      return new TileWMS({
        url: "https://egisp.dfo-mpo.gc.ca/arcgis/rest/services/chs/ENC_MaritimeChartService/MapServer/exts/MaritimeChartService/MapServer/export",
        params: {
          LAYERS: "1:1",
        },
        projection: "EPSG:3857",
      });
  }
}

export function BasemapLayer({ map, source, zIndex }) {
  const layerRef = useRef(null);

  useEffect(() => {
    if (!map || !source) return;

    const layer = new OlTileLayer({
      preload: 1,
      source: source,
      zIndex: zIndex ?? 0,
    });

    layer.set("name", "basemap-layer");

    layerRef.current = layer;
    map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
      layer.dispose();
      layerRef.current = null;
    };
  }, [map, source]);

  useEffect(() => {
    if (layerRef.current && zIndex !== undefined) {
      layerRef.current.setZIndex(zIndex);
    }
  }, [zIndex]);

  return null;
}
