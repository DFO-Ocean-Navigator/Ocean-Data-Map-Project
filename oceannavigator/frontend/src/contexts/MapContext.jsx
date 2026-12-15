import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import View from "ol/View.js";
import { transform } from "ol/proj";
import Point from "ol/geom/Point.js";
import LineString from "ol/geom/LineString.js";
import Polygon from "ol/geom/Polygon.js";
import GeoJSON from "ol/format/GeoJSON";

import { MAP_DEFAULTS } from "../components/Defaults.js";
import {
  formatFeatureCoordinateArray,
  getFeatureStyle,
  loadFeatures,
} from "../utils/featureUtils";

export const MapInstancesContext = createContext(null);
export const MapSettingsContext = createContext(null);
export const MapToolsContext = createContext(null);
export const MapFeaturesContext = createContext(null);

export function MapProvider({ children }) {
  const [map0, setMap0] = useState();
  const [map1, setMap1] = useState();
  const [view, setView] = useState();
  const [initQuery, setInitQuery] = useState();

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
  const [obsDrawRadius, setObsDrawRadius] = useState(50)

  const [plotFeatures, setPlotFeatures] = useState([]);

  const initMap = useCallback((query) => {
    setInitQuery(query);
  }, []);

  const updateMapView = useCallback(
    (props) => {
      const newView = new View(props);
      setView(newView);

      if (map0) map0.setView(newView);
      if (map1) map1.setView(newView);
    },
    [map0, map1, view],
  );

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

  const getSelectInteraction = useCallback(
    (targetMap = map0) => {
      return targetMap
        .getInteractions()
        .getArray()
        .find((interaction) => interaction.get("id") === "select-features");
    },
    [map0],
  );

  const getMapFeatures = useCallback(
    ({ classFilter = null, featureId = null, formatCoords = true }) => {
      const source = getFeatureSource();
      const select = getSelectInteraction();

      const selected = select.getFeatures().getArray();
      const selectedIds = selected.map((feature) => feature.getId());

      let features = featureId
        ? [source.getFeatureById(featureId)]
        : source.getFeatures();

      if (classFilter)
        features = features.filter(
          (feature) => feature.get("class") === "user-added",
        );

      features = features.map((feature) => {
        if (selectedIds.includes(feature.getId())) {
          feature.set("selected", true);
        } else {
          feature.set("selected", false);
        }
        return feature;
      });

      features.sort((a, b) => a.getId().localeCompare(b.getId()));

      let featureObject = new GeoJSON().writeFeaturesObject(features, {
        dataProjection: "EPSG:4326",
        featureProjection: mapSettings.projection,
      });

      if (formatCoords)
        featureObject.features.map((feature) =>
          formatFeatureCoordinateArray(feature),
        );

      return featureObject.features;
    },
    [mapSettings.projection, getSelectInteraction, getFeatureSource],
  );

  const updateFeatureGeometry = useCallback(
    (featureId, type, coordinates) => {
      const source = getFeatureSource();
      if (!source) return;

      const transformed = coordinates.map((coord) => {
        return transform(coord, "EPSG:4326", mapSettings.projection);
      });

      let geometry;
      switch (type) {
        case "Point":
          geometry = new Point(transformed[0]);
          break;
        case "LineString":
          geometry = new LineString(transformed);
          break;
        case "Polygon":
          geometry = new Polygon([[...transformed, transformed[0]]]);
          break;
      }
      const target = source.getFeatureById(featureId);
      if (target) {
        target.setGeometry(geometry);
        target.setStyle(getFeatureStyle(target, mapSettings.projection));
      }
    },
    [getFeatureSource, mapSettings.projection],
  );

  const updateFeatureProperties = useCallback(
    (featureId, newProps) => {
      const source = getFeatureSource();
      if (!source) return;

      const target = source.getFeatureById(featureId);
      if (target) {
        target.setProperties(newProps);
      }
    },
    [getFeatureSource],
  );

  const updateSelectedFeatures = useCallback(
    (featureId, selectFeature) => {
      const source = getFeatureSource();
      const select = getSelectInteraction();
      if (!source || !select) return;

      const target = source.getFeatureById(featureId);
      if (!target) {
        console.warn("Feature not found in source:", featureId);
        return;
      }

      const selectedCollection = select.getFeatures();
      const currentSelected = selectedCollection.getArray();
      const isPoint = target.getGeometry()?.getType() === "Point";

      let nextSelected = [];

      if (selectFeature) {
        if (isPoint) {
          nextSelected = currentSelected.filter(
            (f) =>
              f.getGeometry()?.getType() === "Point" && f.getId() !== featureId,
          );
          nextSelected.push(target);
        } else {
          nextSelected = [target];
        }
      } else {
        nextSelected = currentSelected.filter((f) => f.getId() !== featureId);
      }

      source.getFeatures().forEach((f) => {
        if (f.get("selected")) {
          f.set("selected", false);
          f.setStyle(undefined);
        }
      });

      selectedCollection.clear();

      nextSelected.forEach((feature) => {
        feature.set("selected", true);
        selectedCollection.push(feature);
      });
    },
    [getFeatureSource, getSelectInteraction],
  );

  const loadMapFeatures = useCallback(
    (featureType, featureId, targetMap = map0) => {
      const source = getFeatureSource(targetMap);
      if (!source) return;

      const view = targetMap.getView();

      loadFeatures(source, view, targetMap.getSize(), featureType, featureId);
    },
    [getFeatureSource, map0],
  );
  const addPlotFeatures = useCallback(
    (targetMap = map0) => {
      const select = getSelectInteraction(targetMap);
      if (!select) return;

      const features = select.getFeatures().getArray();

      const featureObjects = new GeoJSON().writeFeaturesObject(features, {
        dataProjection: "EPSG:4326",
        featureProjection: mapSettings.projection,
      });

      let featureObject = featureObjects.features[0];
      if (features.length > 1) {
        const featureIds = featureObjects.features.map((f) => f.id).sort();
        featureObject.id = featureIds.join("-");
        featureObject.geometry.coordinates = featureObjects.features.map(
          (f) => f.geometry.coordinates,
        );
        featureObject.properties.name = featureObjects.features.map(
          (f) => f.properties.name,
        );
      }

      featureObject = formatFeatureCoordinateArray(featureObject);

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
    [map0, getSelectInteraction, mapSettings.projection],
  );

  const addMapFeature = useCallback(
    (featureObject, projection = mapSettings.projection) => {
      const source = getFeatureSource();
      if (!source) return;

      const feature = new GeoJSON().readFeatures(featureObject, {
        dataProjection: "EPSG:4326",
        featureProjection: projection,
      })[0];

      source.addFeature(feature);

      requestAnimationFrame(() => {
        updateSelectedFeatures(
          feature.getId(),
          featureObject.properties?.selected ?? false,
        );
      });
    },
    [getFeatureSource, updateSelectedFeatures, mapSettings.projection],
  );

  const removeMapFeature = useCallback(
    (featureId) => {
      const source = getFeatureSource();
      if (!source || !featureId) return;

      if (featureId) {
        const target = source.getFeatureById(featureId);
        if (target) source.removeFeature(target);
      }
    },
    [getFeatureSource],
  );

  const removeLastUserFeature = useCallback(() => {
    const source = getFeatureSource();
    if (!source) return;

    let features = source
      .getFeatures()
      .filter((feature) => feature.get("class") === "user-added");
    if (features.length > 0) {
      source.removeFeatures([features[features.length - 1]]);
    }
  }, [getFeatureSource]);

  const clearMapFeatures = useCallback(
    (targetMap = map0) => {
      const source = getFeatureSource(targetMap);
      const select = getSelectInteraction(targetMap);

      if (!source || !select) return;

      source.clear();

      const selectedFeatures = select.getFeatures();

      for (let selected of selectedFeatures) {
        select.deselectFeature(selected);
      }
    },
    [map0, map1, getFeatureSource, getSelectInteraction],
  );

  useEffect(() => {
    const source = getFeatureSource();

    if (!source || !initQuery) return;

    if (initQuery.mapSettings) setMapSettings(initQuery.mapSettings);

    if (initQuery.mapView) updateMapView(initQuery.mapView);

    const features = initQuery.mapFeatures ?? [];
    for (let feature of features) {
      addMapFeature(feature, initQuery.mapSettings.projection);
    }

    if (initQuery.plotFeatures) setPlotFeatures(initQuery.plotFeatures);

    setInitQuery();
  }, [initQuery, getFeatureSource]);

  const instancesValue = useMemo(
    () => ({
      map0,
      setMap0,
      map1,
      setMap1,
      view,
      setView,
      updateMapView,
      initMap,
    }),
    [map0, map1, view, updateMapView, initMap],
  );

  const settingsValue = useMemo(
    () => ({ mapSettings, setMapSettings, updateMapSettings }),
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
      obsDrawRadius,
      setObsDrawRadius
    }),
    [drawActive, drawFeatureType, obsDrawActive, obsDrawType, obsDrawRadius],
  );

  const featuresValue = useMemo(
    () => ({
      plotFeatures,
      updateFeatureGeometry,
      updateFeatureProperties,
      updateSelectedFeatures,
      loadMapFeatures,
      setPlotFeatures,
      addPlotFeatures,
      getMapFeatures,
      addMapFeature,
      removeMapFeature,
      removeLastUserFeature,
      clearMapFeatures,
    }),
    [
      plotFeatures,
      updateFeatureGeometry,
      updateFeatureProperties,
      updateSelectedFeatures,
      loadMapFeatures,
      setPlotFeatures,
      addPlotFeatures,
      getMapFeatures,
      addMapFeature,
      removeMapFeature,
      removeLastUserFeature,
      clearMapFeatures,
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
