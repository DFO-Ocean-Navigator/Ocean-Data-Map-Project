import React, { useEffect, useRef } from "react";
import VectorTileLayer from "ol/layer/VectorTile.js";
import VectorTileSource from "ol/source/VectorTile.js";
import GeoJSON from "ol/format/GeoJSON.js";
import { get as getProj } from "ol/proj";

import { quiverStyle } from "../../../utils/featureUtils";

export default function QuiverLayer({ map, dataset, projection }) {
  const layerRef = useRef(null);

  useEffect(() => {
    if (!map) return;

    if (!layerRef.current) {
      layerRef.current = new VectorTileLayer({
        source: null,
        style: quiverStyle,
        zIndex: 4,
      });
    }

    const layer = layerRef.current;

    layer.set("name", "quiver-layer");

    let quiverSource = null;
    if (
      dataset.quiverVariable.toLowerCase() !== "none" &&
      dataset.time.id < 0
    ) {
      quiverSource = new VectorTileSource({
        url:
          "/api/v2.0/tiles/quiver" +
          `/${dataset.id}` +
          `/${dataset.quiverVariable}` +
          `/${dataset.time.id}` +
          `/${dataset.depth}` +
          `/${dataset.quiverDensity}` +
          "/{z}/{x}/{y}" +
          `?projection=${projection}`,
        projection: projection,
        format: new GeoJSON({
          featureProjection: getProj("EPSG:3857"),
          dataProjection: getProj("EPSG:4326"),
        }),
      });
    }

    layer.setSource(quiverSource);

    const hasLayer = map.getLayers().getArray().includes(layer);
    if (!hasLayer) map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
    };
  }, [map, dataset, projection]);

  return null;
}
