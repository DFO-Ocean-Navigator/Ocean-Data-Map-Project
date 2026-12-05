import React, { useEffect, useRef } from "react";
import VectorLayer from "ol/layer/Vector.js";
import VectorSource from "ol/source/Vector.js";
import { bbox } from "ol/loadingstrategy";
import GeoJSON from "ol/format/GeoJSON.js";
import { v7 as uuidv7 } from "uuid";

import { getFeatureStyle } from "../../../utils/featureUtils";

export function createFeatureLayerSource() {
  return new VectorSource({
    features: [],
    strategy: bbox,
    format: new GeoJSON(),
  });
}

export function FeatureLayer({ map, source, projection }) {
  const layerRef = useRef();

  useEffect(() => {
    if (!map || !source) return;

    const layer = new VectorLayer({
      source: source,
      style: (feature, _) => getFeatureStyle(feature, projection),
      zIndex: 5,
    });

    layerRef.current = layer;

    layer.set("name", "feature-layer");

    map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
    };
  }, [map, source, projection]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !map || !source) return;

    source.getFeatures().forEach((f) => {
      if (f.getId() === undefined) {
        f.setId(f.get("id") ?? f.setId(uuidv7()));
      }
    });

    layer.setSource(source);
  }, [map, source]);

  return null;
}
