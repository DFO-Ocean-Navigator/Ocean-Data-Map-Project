import React, { useEffect, useRef } from "react";
import Graticule from "ol/layer/Graticule.js";
import { Stroke } from "ol/style";

export function GraticuleLayer({ map, projection }) {
  const layerRef = useRef(null);

  useEffect(() => {
    if (!map) return;

    const layer = new Graticule({
      strokeStyle: new Stroke({
        color: "rgba(128, 128, 128, 0.9)",
        lineDash: [0.5, 4],
      }),
      wrapX: projection === "EPSG:3857",
      zIndex: 3,
    });

    layer.set("name", "graticule-layer");
    layerRef.current = layer;
    map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
      layer.dispose();
      layerRef.current = null;
    };
  }, [map, projection]);

  return null;
}
