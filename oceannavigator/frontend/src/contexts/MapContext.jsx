import { createContext, useCallback, useMemo, useState } from "react";
import GeoJSON from "ol/format/GeoJSON";

import { MAP_DEFAULTS } from "../components/Defaults.js";

export const MapInstancesContext = createContext(null);
export const MapSettingsContext = createContext(null);
export const MapToolsContext = createContext(null);
export const MapFeaturesContext = createContext(null);

export function MapProvider({ children }) {
  const [map0, setMap0] = useState();
  const [map1, setMap1] = useState();

  const [mapSettings, setMapSettings] = useState({
    projection: "EPSG:3857",
    basemap: "topo",
    extent: [],
    ...MAP_DEFAULTS,
  });

  const [drawActive, setDrawActive] = useState(false);
  const [drawFeatureType, setDrawFeatureType] = useState("Point");
  const [obsDrawActive, setObsDrawActive] = useState(false);
  const [obsDrawType, setObsDrawType] = useState("Point");

  const [mapFeatures, setMapFeatures] = useState([]);
  const [selectedFeatures, setSelectedFeatures] = useState([]);
  const [plotFeatures, setPlotFeatures] = useState([]);

  const updateMapSettings = useCallback((key, value) => {
    setMapSettings((prevMapSettings) => ({
      ...prevMapSettings,
      [key]: value,
    }));
  }, []);

  const getFeatureSource = useCallback(
    (targetMap = map0) => {
      if (!targetMap) return null;
      const featureLayer = targetMap
        .getLayers()
        .getArray()
        .find((layer) => layer.get("name") === "feature-layer");
      return featureLayer?.getSource() ?? null;
    },
    [map0],
  );

  const syncFeaturesFromMap = useCallback(
    (targetMap = map0) => {
      const source = getFeatureSource(targetMap);
      if (!source) return;

      const rawFeatures = source.getFeatures();
      const geoJson = new GeoJSON().writeFeaturesObject(rawFeatures, {
        dataProjection: "EPSG:4326",
        featureProjection: targetMap.getView().getProjection(),
      });

      setMapFeatures(geoJson.features);
    },
    [map0, getFeatureSource],
  );

  const updateFeatureProperties = useCallback(
    (featureId, newProps) => {
      const source = getFeatureSource(map0);
      if (!source) return;

      const target = source.getFeatureById(featureId);
      if (target) {
        target.setProperties(newProps);
        syncFeaturesFromMap(map0);
      }
    },
    [map0, getFeatureSource, syncFeaturesFromMap],
  );

  const updatePlotFeatures = useCallback(
    (features, targetMap = map0) => {
      if (!features || !targetMap) return;

      const featureObjects = new GeoJSON().writeFeaturesObject(features, {
        dataProjection: "EPSG:4326",
        featureProjection: targetMap.getView().getProjection(),
      });

      let featureObject = featureObjects.features[0];
      if (features.length > 1) {
        const featureIds = featureObjects.features.map((f) => f.id).sort();
        featureObject.id = featureIds.join("-");
        featureObject.geometry.coordinates = featureObjects.features.map((f) => f.geometry.coordinates);
        featureObject.properties.name = featureObjects.features.map((f) => f.properties.name);
      }

      setPlotFeatures((prevPlotFeatures = []) => {
        const existingIdx = prevPlotFeatures.findIndex(
          (feature) => feature.id === featureObject.id,
        );

        if (existingIdx > -1) {
          return prevPlotFeatures.map((p, idx) => ({
            ...p,
            active: idx === existingIdx,
          }));
        }

        return [
          ...prevPlotFeatures.map((p) => ({ ...p, active: false })),
          { ...featureObject, id: featureObject.id, active: true },
        ];
      });
    },
    [map0],
  );

  const instancesValue = useMemo(
    () => ({ map0, setMap0, map1, setMap1 }),
    [map0, map1],
  );

  const settingsValue = useMemo(
    () => ({ mapSettings, updateMapSettings }),
    [mapSettings, updateMapSettings],
  );

  const toolsValue = useMemo(
    () => ({
      drawActive,
      setDrawActive,
      drawFeatureType,
      setDrawFeatureType,
      obsDrawActive,
      setObsDrawActive,
      obsDrawType,
      setObsDrawType,
    }),
    [drawActive, drawFeatureType, obsDrawActive, obsDrawType],
  );

  const featuresValue = useMemo(
    () => ({
      mapFeatures,
      setMapFeatures,
      plotFeatures,
      setPlotFeatures,
      updatePlotFeatures,
      selectedFeatures,
      setSelectedFeatures,
      updateFeatureProperties,
      syncFeaturesFromMap,
    }),
    [
      mapFeatures,
      plotFeatures,
      selectedFeatures,
      updateFeatureProperties,
      syncFeaturesFromMap,
    ],
  );

  return (
    <MapInstancesContext.Provider value={instancesValue}>
      <MapSettingsContext.Provider value={settingsValue}>
        <MapToolsContext.Provider value={toolsValue}>
          <MapFeaturesContext.Provider value={featuresValue}>
            {children}
          </MapFeaturesContext.Provider>
        </MapToolsContext.Provider>
      </MapSettingsContext.Provider>
    </MapInstancesContext.Provider>
  );
}
