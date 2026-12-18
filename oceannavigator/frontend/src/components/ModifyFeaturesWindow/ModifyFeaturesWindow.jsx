import React, { useContext, useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Button from "react-bootstrap/Button";
import { v7 as uuidv7 } from "uuid";
import { useTranslation } from "react-i18next";

import FeatureCard from "./FeatureCard.jsx";
import { MapFeaturesContext } from "../../contexts/MapContext";

export default function ModifyFeaturesWindow({ handleClose }) {
  const [features, setFeatures] = useState([]);
  const [uploadType, setUploadType] = useState("Point");

  const fileForm = useRef(null);
  const fileInput = useRef(null);

  const {
    getMapFeatures,
    updateSelectedFeatures,
    addMapFeature,
    removeMapFeatures,
    addPlotFeatures,
  } = useContext(MapFeaturesContext);

  const { t } = useTranslation();

  useEffect(() => {
    const featureObjs = getMapFeatures({ classFilter: "user-added" });
    setFeatures(featureObjs);
  }, []);

  const addFeature = ({ geometryType = "Point", coordinates = [0,0] }) => {
    let newFeature = {
      type: "Feature",
      geometry: {
        type: geometryType,
        coordinates: coordinates,
      },
      properties: {
        class: "user-added",
        selected: false,
        name: "",
      },
      id: uuidv7(),
    };

    addMapFeature(newFeature);
    setFeatures((prevFeatures) => [...prevFeatures, newFeature]);
  };

  const splitFeature = () => {
    const selectedFeature = features.find((f) => f.properties.selected);

    const pointFeatures = selectedFeature.geometry.coordinates.map(
      (coordinate, index) => {
        return {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: coordinate,
          },
          properties: {
            class: "user-added",
            selected: true,
            name: "",
          },
          id: `${selectedFeature.id}-${index}`,
        };
      },
    );

    if (selectedFeature.geometry.type === "Polygon") pointFeatures.pop();
    for (let pointFeature of pointFeatures) {
      addMapFeature(pointFeature);
      pointFeature.geometry.coordinates = [pointFeature.geometry.coordinates];
    }

    let updatedFeatures = features.filter((feature) => {
      return feature.id !== selectedFeature.id;
    });

    updatedFeatures.push(...pointFeatures);
    updatedFeatures.sort((a, b) => a.id.localeCompare(b.id));

    removeMapFeatures({ featureIds: [selectedFeature.id] });

    setFeatures(updatedFeatures);
  };

  const combineFeatures = () => {
    const [selectedFeatureIds, featureCoordinates] = features.reduce(
      ([ids, coords], f) => {
        if (f.properties.selected) {
          ids.push(f.id);
          coords.push(f.geometry.coordinates[0]);
        }
        return [ids, coords];
      },
      [[], []],
    );

    const combinedFeature = {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: featureCoordinates,
      },
      properties: {
        class: "user-added",
        selected: true,
        name: "",
      },
      id: `${selectedFeatureIds[0]}-combined`,
    };

    let updatedFeatures = features.filter((feature) => {
      return !selectedFeatureIds.includes(feature.id);
    });

    updatedFeatures.push(combinedFeature);
    updatedFeatures.sort((a, b) => a.id.localeCompare(b.id));

    for (let id of selectedFeatureIds) {
      updateSelectedFeatures(id, false);
      removeMapFeatures({ featureIds: [id] });
    }

    addMapFeature(combinedFeature);
    setFeatures(updatedFeatures);
  };

  const handleRemoveFeature = (featureId) => {
    setFeatures((prevFeatures) =>
      prevFeatures.filter((feature) => {
        return feature.id !== featureId;
      }),
    );

    removeMapFeatures({ featureIds: [featureId] });
  };

  const updateSelected = (featureId, selected) => {
    updateSelectedFeatures(featureId, selected);
    const selectedIdx = features.findIndex(
      (feature) => feature.id === featureId,
    );

    let nextFeatures = [...features];
    nextFeatures[selectedIdx].properties.selected = selected;
    setFeatures(nextFeatures);
  };

  const uploadCSV = () => {
    fileInput.current.click();
  };

  const parseCSV = (e) => {
    if (e.target.files.length == 1) {
      const file = e.target.files[0];

      Papa.parse(file, {
        dynamicTyping: true,
        skipEmptyLines: true,
        header: true,
        complete: function (results) {
          // Convert everything to lowercase
          const fields_lowered = results.meta.fields.map(function (f) {
            return f.toLowerCase().trim();
          });

          function findKey(names) {
            for (let i = 0; i < names.length; i++) {
              const index = fields_lowered.indexOf(names[i]);
              if (index > -1) {
                return results.meta.fields[index];
              }
            }
            return -1;
          }

          const lat = findKey(["latitude", "lat"]);
          const lon = findKey(["longitude", "lon"]);
          if (lat == -1 || lon == -1) {
            alert(
              t(
                "Error: Could not find latitude or longitude column in file: ",
              ) + file.name,
            );
            return;
          }

          const points = results.data.map(function (point) {
            point[lat] = point[lat] > 90 ? 90 : point[lat];
            point[lat] = point[lat] < -90 ? -90 : point[lat];
            point[lon] = point[lon] > 180 ? point[lon] - 360 : point[lon];
            point[lon] = point[lon] < -180 ? 360 + point[lon] : point[lon];
            return [point[lon], point[lat]];
          });

          if (uploadType === "Point") {
            for (let point of points) {
              addFeature({ geometryType: uploadType, coordinates: [point] });
            }
          } else {
            addFeature({ geometryType: uploadType, coordinates: points });
          }
        },
      });
      fileForm.current.reset();
    }
  };

  const selectedFeatureIds = features
    .filter((f) => f.properties.selected)
    .map((f) => f.id);

  let selectedFeatureType = features.reduce((result, feat) => {
    if (feat.id === selectedFeatureIds[0]) {
      result = feat.geometry.type;
    }
    return result;
  }, "");

  return (
    <div className="ModifyFeaturesWindow">
      <Row>
        <Col className="feature-col">
          {features.map((feature) => {
            return (
              <FeatureCard
                key={feature.id}
                feature={feature}
                selected={feature.properties.selected}
                updateSelected={updateSelected}
                handleRemoveFeature={handleRemoveFeature}
              />
            );
          })}
        </Col>
        <Col className="button-col">
          <Button onClick={addFeature}>Add New Feature</Button>
          <Button
            disabled={selectedFeatureIds.length < 1}
            onClick={() => {
              addPlotFeatures();
              handleClose();
            }}
          >
            Plot Selected Features
          </Button>
          <Button
            disabled={
              selectedFeatureType !== "LineString" &&
              selectedFeatureType !== "Polygon"
            }
            onClick={splitFeature}
          >
            Split Line/Area Feature Into Points
          </Button>
          <Button
            disabled={selectedFeatureIds.length < 2}
            onClick={combineFeatures}
          >
            Combine Selected Point Features
          </Button>
          <div className="upload-div">
            <Button className="upload-button" onClick={uploadCSV}>
              Upload CSV
            </Button>
            <select
              value={uploadType}
              onChange={(e) => setUploadType(e.target.value)}
            >
              <option value="Point">Point</option>
              <option value="LineString">Line</option>
              <option value="Polygon">Area</option>
            </select>
          </div>
        </Col>
      </Row>
      <form ref={fileForm}>
        <input
          type="file"
          style={{ display: "none" }}
          onChange={parseCSV}
          ref={fileInput}
          accept=".csv,.CSV"
        />
      </form>
    </div>
  );
}
