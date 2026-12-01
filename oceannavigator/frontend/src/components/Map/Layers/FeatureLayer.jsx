import React, { useEffect, useRef } from "react";
import VectorLayer from "ol/layer/Vector.js";
import VectorSource from "ol/source/Vector.js";
import { bbox } from "ol/loadingstrategy";
import GeoJSON from "ol/format/GeoJSON.js";

import * as featureStyle from "../styles";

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

    map.addLayer(layer);

    return () => {
      map.removeLayer(layer);
    };
  }, [map]);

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
    if (!layer) return;

    const layerStyle = (feature, res) => {
      switch (feature.get("class")) {
        case "observation":
          return featureStyle.observationStyle(feature);
        case "user-added":
        case "predefined":
          switch (feature.get("geometryType")) {
            case "Polygon":
              return featureStyle.polygonStyle(feature, projection);
            case "LineString":
              return featureStyle.lineStyle(feature, projection);
            case "Point":
              return featureStyle.pointStyle();
          }
          break;
        case "class4":
          return featureStyle.class4Style(feature);
      }
    };
    layer.setStyle(layerStyle);
  }, [layerRef.current, projection]);

  return null;
}
