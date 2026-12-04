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

export function FeatureLayer({ source, map, projection }) {
  const layerRef = useRef();

  useEffect(() => {
    if (!map) return;

    if (!layerRef.current) {
      layerRef.current = new VectorLayer({ zIndex: 3 });
    }

    const layer = layerRef.current;
    layer.set("name", "feature-layer");
    layer.setStyle((feature, _) => getFeatureStyle(feature, projection));

    map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
    };
  }, [map, projection]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !map || !source) return;

    source.getFeatures().forEach((f) => {
      if (f.getId() === undefined) {
        f.setId(f.get("id") ?? crypto.randomUUID());
      }
    });

    layer.setSource(source);
  }, [map, source]);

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
