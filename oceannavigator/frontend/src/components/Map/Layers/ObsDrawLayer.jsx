import React, { useContext, useEffect, useRef } from "react";
import VectorLayer from "ol/layer/Vector.js";
import VectorSource from "ol/source/Vector.js";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";

export function createObsDrawLayerSource() {
  return new VectorSource({ features: [] });
}

export function ObsDrawLayer({ map, source }) {
  const layerRef = useRef(null);

  useEffect(() => {
    if (!map || !source) return;

    const layer = new VectorLayer({
      source: source,
      style: () =>
        new Style({
          stroke: new Stroke({
            color: "#000000",
            width: 3,
            lineCap: "round",
            lineDash: [10, 8],
          }),
        }),
      zIndex: 6,
    });

    layerRef.current = layer;

    layer.set("name", "obs-draw-layer");

    const hasLayer = map.getLayers().getArray().includes(layer);
    if (!hasLayer) map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
    };
  }, [map, source]);

  return null;
}
