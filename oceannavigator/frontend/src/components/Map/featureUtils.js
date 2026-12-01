import { transform } from "ol/proj";

function getFeatureLayerSource(map) {
  const featureLayer = map
    .getLayers()
    .getArray()
    .find((layer) => layer.get("name") === "feature-layer");

  return featureLayer.getSource();
}

function getSelectInteraction(map) {
  return map
    .getInteractions()
    .getArray()
    .find((interaction) => interaction.get("id") === "select-features");
}

export function removeLastFeature(map) {
  const featureLayerSource = getFeatureLayerSource(map);

  let features = featureLayerSource.getFeatures();

  features = features.filter(
    (feature) =>
      feature.get("class") !== "observation" &&
      feature.get("type") !== "class4",
  );
  if (features.length > 0) {
    featureLayerSource.removeFeatures([features[features.length - 1]]);
  }
}

export function removeFeature(map, id = null) {
  const featureLayerSource = getFeatureLayerSource(map);

  let toRemove;
  if (id) {
    toRemove = featureLayerSource.getFeatureById(id);
  } else {
    toRemove = featureLayerSource.getFeatures();
  }

  featureLayerSource.removeFeatures(toRemove);
}

export function updateFeatureName(map, id, name) {
  const featureLayerSource = getFeatureLayerSource(map);
  let feature = featureLayerSource.getFeatureById(id);
  feature.setProperties({ name: name });
}

export function removeEmptyFeatures() {
  const featureLayerSource = getFeatureLayerSource(map);

  const emptyFeatures = featureLayerSource
    .getFeatures()
    .filter(
      (feature) =>
        feature.get("class") !== "class4" &&
        feature.get("class") !== "observation" &&
        feature.getGeometry() === undefined,
    );
  if (emptyFeatures.length > 0) {
    featureLayerSource.removeFeatures(emptyFeatures);
  }
}

export function splitPolyFeatures(map0, map1, featureId) {
  const featureLayerSource = getFeatureLayerSource(map0);
  const select = getSelectInteraction(map0);

  let features = featureLayerSource.getFeatures();
  let toSplit = featureLayerSource.getFeatureById(featureId);
  let idx = features.indexOf(toSplit);
  let coordinates = toSplit.getGeometry().getCoordinates();
  if (toSplit.get("type") === "Polygon") {
    coordinates = coordinates[0];
    coordinates.pop();
  }

  let newFeatures = coordinates.map((coords) => {
    let newFeature = new Feature({ geometry: new Point(coords) });
    newFeature.setId("id" + Math.random().toString(16).slice(2));
    newFeature.setProperties({ type: "Point" });
    return newFeature;
  });
  features.splice(idx, 1, ...newFeatures);

  featureLayerSource.clear();
  featureLayerSource.addFeatures(features);
  select.getFeatures().clear();
  for (let feature of newFeatures) {
    select.getFeatures().push(feature);
    if (map1) {
      const select1 = getSelectInteraction(map1);
      select1.getFeatures().push(feature);
    }
  }

  //   props.action("selectedFeatureIds", ids);
}

export function combinePointFeatures(map0, map1, featureIds) {
  const featureLayerSource = getFeatureLayerSource(map0);
  const select = getSelectInteraction(map0);

  let features = featureLayerSource.getFeatures();
  let toCombine = featureIds.map((id) => {
    return featureLayerSource.getFeatureById(id);
  });
  let coordinates = toCombine.map((feature) =>
    feature.getGeometry().getCoordinates(),
  );

  let idx = features.reduce(
    (result, feat, idx) =>
      featureIds.includes(feat.getId()) ? result.concat(idx) : result,
    [],
  );
  idx.sort();

  let newFeature = new Feature({ geometry: new LineString(coordinates) });
  newFeature.setId("id" + Math.random().toString(16).slice(2));
  newFeature.setProperties({ type: "LineString" });
  features.splice(idx[0], 1, newFeature);
  features = features.filter(
    (feature) => !featureIds.includes(feature.getId()),
  );

  featureLayerSource.clear();
  featureLayerSource.addFeatures(features);
  select.getFeatures().clear();
  select.getFeatures().push(newFeature);

  if (map1) {
    const select1 = getSelectInteraction(map1);
    select1.getFeatures().clear();
    select1.getFeatures().push(newFeature);
  }

  //   props.action("selectedFeatureIds", [newFeature.getId()]);
}

function getMapFeatures(url, featureLayerSource, projection) {
  axios
    .get(url)
    .then((response) => {
      var features = new GeoJSON().readFeatures(response.data, {
        featureProjection: projection,
      });
      var newFeatures = [];
      for (let feature of features) {
        if ("observation" == feature.get("class")) {
          newFeatures.push(feature);
        } else {
          var id = feature.get("name");
          feature.setId(id);
          if (feature.get("error") != null) {
            feature.setProperties({
              error: feature.get("error").toPrecision(3),
            });
          }
          if (feature.get("error_norm") != null) {
            feature.setProperties({
              error_norm: feature.get("error_norm").toPrecision(3),
            });
          }

          if (id) {
            var prevFeature = featureLayerSource.getFeatureById(id);
            if (
              prevFeature != null &&
              prevFeature.get("resolution") > feature.get("resolution")
            ) {
              prevFeature.setGeometry(feat.getGeometry());
              prevFeature.set("resolution", feature.get("resolution"));
            } else {
              newFeatures.push(feature);
            }
          } else {
            newFeatures.push(feature);
          }
        }
      }
      featureLayerSource.addFeatures(newFeatures);
    })
    .catch((error) => {
      console.error(error);
    });
}

export const loadObservationFeatures = (map, observationType, projection) => {
  const featureLayerSource = getFeatureLayerSource(map);

  let url = "";
  let prevFeatures;
  switch (observationType) {
    case "observation_points":
      prevFeatures = featureLayerSource.getFeatures();
      prevFeatures = prevFeatures.filter(
        (feature) => feature.get("class") === "observation",
      );
      featureLayerSource.removeFeatures(prevFeatures);

      url = `/api/v2.0/observation/point/` + `${featureId}.json`;
      break;
    case "observation_tracks":
      prevFeatures = featureLayerSource.getFeatures();
      prevFeatures = prevFeatures.filter(
        (feature) => feature.get("class") === "observation",
      );
      featureLayerSource.removeFeatures(prevFeatures);

      url = `/api/v2.0/observation/track/` + `${featureId}.json`;
      break;
  }

  getMapFeatures(url, featureLayerSource, projection);
};

export function loadClass4Features(map, class4Type, projection) {
  const featureLayerSource = getFeatureLayerSource(map);
  const view = map.getView();
  const extent = view.calculateExtent(map.getSize());
  const resolution = view.getResolution();

  let prevFeatures = featureLayerSource
    .getFeatures()
    .filter((feature) => feature.get("type") === "class4");
  featureLayerSource.removeFeatures(prevFeatures);

  let url =
    `/api/v2.0/class4` +
    `/${class4Type}` +
    `?projection=${projection}` +
    `&resolution=${Math.round(resolution)}` +
    `&extent=${extent.map(function (i) {
      return Math.round(i);
    })}` +
    `&id=${featureId}`;

  getMapFeatures(url, featureLayerSource, projection);
}

export function loadPredefinedFeatures(map, featureType, projection) {
  const featureLayerSource = getFeatureLayerSource(map);
  const view = map.getView();
  const extent = view.calculateExtent(map.getSize());
  const resolution = view.getResolution();

  let url = "";
  switch (featureType) {
    case "point":
      url =
        `/api/v2.0/${featureType}` +
        `/${projection}` +
        `/${Math.round(resolution)}` +
        `/${extent.map(function (i) {
          return Math.round(i);
        })}` +
        `/${featureId}.json`;
      break;
    case "line":
      url =
        `/api/v2.0/kml/${featureType}` +
        `/${featureId}` +
        `?projection=${projection}` +
        `&view_bounds=${extent.map(function (i) {
          return Math.round(i);
        })}`;
      break;
    case "area":
      url =
        `/api/v2.0/kml/${featureType}` +
        `/${featureId}` +
        `?projection=${projection}` +
        `&resolution=${Math.round(resolution)}` +
        `&view_bounds=${extent.map(function (i) {
          return Math.round(i);
        })}`;
      break;
  }

  getMapFeatures(url, featureLayerSource, projection);
}

export const convertCoords = (coordinates, projection) => {
  return coordinates.map((coordinate) => {
    coordinate = transform(coordinate, projection, "EPSG:4326");
    return [coordinate[1], coordinate[0]];
  });
};

export const formatLatLon = (latitude, longitude) => {
  latitude = latitude > 90 ? 90 : latitude;
  latitude = latitude < -90 ? -90 : latitude;
  longitude = longitude > 180 ? longitude - 360 : longitude;
  longitude = longitude < -180 ? 360 + longitude : longitude;
  let formatted = "";
  formatted += Math.abs(latitude).toFixed(4) + " ";
  formatted += latitude >= 0 ? "N" : "S";
  formatted += ", ";
  formatted += Math.abs(longitude).toFixed(4) + " ";
  formatted += longitude >= 0 ? "E" : "W";
  return formatted;
};

export const getLineDistance = (line) => {
  var dist = 0;
  for (let i = 1; i < line.length; i++) {
    let start = [line[i - 1][1], line[i - 1][0]];
    let end = [line[i][1], line[i][0]];
    dist += getDistance(start, end);
  }

  return dist;
};

export const generatePlotTitle = (feature) => {
  const featureClass = feature.properties.class;
  const name = feature?.name;
  const coordinates = feature.geometry.coordinates;
  const geometryType = feature.geometry.type;

  let title;
  switch (featureClass) {
    case "observation":
      title = id ? `${type} - ${id}` : type;
      break;
    case "class4":
      title = id ? `Class4 - ${id.trim()}` : "Class4";
      break;
    case "predefined":
      title = name;
      break;
    case "user-added":
      if (geometryType === "Point") {
        if (coordinates.every(Array.isArray)) {
          title = "";
        } else {
          title = name ? name : `(${coordinates[0].toFixed(4)}, ${coordinates[1].toFixed(4)})`;
        }
        title = "Point: " + title;
      } else if (geometryType === "LineString") {
        title = `Line -  ${
          name && name[0] !== undefined
            ? name
            : coordinates.length + " Vertices"
        }`;
      } else if (geometryType === "Polygon") {
        title = `Area -  ${
          name && name[0] !== undefined
            ? name
            : coordinates.length + " Vertices"
        }`;
      }
  }

  return title;
};

export function getPlotData(map, projection) {
  if (!map) return;
  const select = getSelectInteraction(map);
  let selectedFeatures = select.getFeatures().getArray();
  if (selectedFeatures.length == 0) {
    return {};
  }

  const selected = selectedFeatures[0];

  const featureClass = selected.get("class");
  const geometryType = selected.get("geometryType");

  let id = selected.getId();
  let name = selectedFeatures.map((f) => f.get("name"));
  let coordinates = selectedFeatures.map((feature) =>
    feature.getGeometry().getCoordinates(),
  );

  let plotData = {
    id: id,
    featureClass: featureClass,
    geometryType: geometryType,
    name: name,
    active: true,
  };

  let plotTitle;
  switch (featureClass) {
    case "observation":
      plotTitle = id ? `${type} - ${id}` : type;
      if (type === "Point") {
        coordinates = convertCoords(coordinates, projection);
      } else if (type === "LineString") {
        coordinates = convertCoords(coordinates[0], projection);
      }
      break;
    case "class4":
      plotTitle = id ? `Class4 - ${id.trim()}` : "Class4";
      id = selected.get("id").replace("/", "_").trim();
      break;
    case "predefined":
      id = selected.get("key");
      coordinates = [id];
      plotTitle = name;
      break;
    case "user-added":
      if (geometryType === "Point") {
        coordinates = convertCoords(coordinates, projection);
        plotTitle = selectedFeatures.map((feature, idx) =>
          feature.get("name")
            ? feature.get("name")
            : `${formatLatLon(coordinates[idx][0], coordinates[idx][1])}`,
        );
        plotTitle = "Point - " + plotTitle.join(", ");
      } else if (geometryType === "LineString") {
        coordinates = convertCoords(coordinates[0], projection);
        plotTitle = `Line -  ${
          name && name[0] !== undefined
            ? name
            : coordinates.length + " Vertices"
        }`;
        plotData["distance"] = getLineDistance(coordinates, projection);
      } else if (geometryType === "Polygon") {
        coordinates = convertCoords(coordinates[0][0], projection);
        plotTitle = `Area -  ${
          name && name[0] !== undefined
            ? name
            : coordinates.length + " Vertices"
        }`;
      }
      break;
  }

  plotData["coordinates"] = coordinates;
  plotData["title"] = plotTitle;

  return plotData;
}
