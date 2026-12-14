import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Table from "react-bootstrap/Table";
import { X } from "react-bootstrap-icons";
import { useTranslation } from "react-i18next";

import { MapFeaturesContext } from "../../contexts/MapContext";

export default function FeatureCard({
  feature,
  selected,
  updateSelected,
  handleRemoveFeature,
}) {
  const [geometry, setGeometry] = useState(feature.geometry);
  const [coordinates, setCoordinates] = useState(feature.geometry.coordinates);
  const [name, setName] = useState(feature.properties.name ?? "");
  const [coordinateAlerts, setCoordinateAlerts] = useState([]);

  const { t } = useTranslation();

  const { updateFeatureGeometry, updateFeatureProperties } =
    useContext(MapFeaturesContext);

  useEffect(() => {
    const timer = setTimeout(() => {
      updateFeatureProperties(feature.id, { name: name });
    }, 500);

    return () => clearTimeout(timer);
  }, [name]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setGeometry({ ...geometry, coordinates: coordinates });
    }, 500);

    return () => clearTimeout(timer);
  }, [coordinates]);

  useEffect(() => {
    if (!geometry) return;
    let alerts = [];
    const newCoords = geometry.coordinates;
    const newType = geometry.type;
    for (let coord of newCoords) {
      if (
        isNaN(Number(coord[0])) |
        isNaN(Number(coord[1])) |
        (coord[0].length === 0) |
        (coord[1].length === 0)
      ) {
        alerts.push(
          <Alert variant="warning" key={`invCoordAlert${alerts.length}`}>
            Invalid coordinate(s).
          </Alert>,
        );
      }
      if ((coord[1] > 90) | (coord[1] < -90)) {
        alerts.push(
          <Alert variant="warning" key="invLatAlert">
            Latitude outside of expected range (-90°, 90°).
          </Alert>,
        );
      } else if ((coord[0] > 360) | (coord[0] < -360)) {
        alerts.push(
          <Alert variant="warning" key="invLonAlert">
            Longitude outside of expected range (-360°, 360°).
          </Alert>,
        );
      }
    }
    if (
      (newType === "Point" && newCoords.length < 1) |
      (newType === "LineString" && newCoords.length < 2) |
      (newType === "Polygon" && newCoords.length < 3)
    ) {
      alerts.push(
        <Alert variant="warning" key="insufPtsAlert">
          Insufficient points for feature type.
        </Alert>,
      );
    }
    if (newType === "Point" && newCoords.length > 1) {
      alerts.push(
        <Alert variant="warning" key="tooManyPtsAlert">
          Too many points for feature type.
        </Alert>,
      );
    }

    setCoordinateAlerts(alerts);
    if (alerts.length === 0)
      updateFeatureGeometry(feature.id, newType, newCoords);
  }, [geometry]);

  const updateCoordinate = (row, col, value) => {
    let updatedCoords = [...coordinates];
    if (updatedCoords.length < row) {
      updatedCoords.push(["", ""]);
    }

    let parsed = value
      .replace(/[^0-9.-]/g, "")
      .replace(/^(-)|-+/g, "$1")
      .replace(/^([^.]*\.)|\.+/g, "$1");

    updatedCoords[row][col] = parsed;
    setCoordinates(updatedCoords);
  };

  const updateGeometryType = (e) => {
    let type = e.target.value;

    setGeometry({
      ...geometry,
      type: type,
    });
  };

  const removeCoordinate = (index) => {
    let nextCoords = [...coordinates];
    nextCoords.splice(index, 1);
    setCoordinates(nextCoords);
  };

  const addRow = () => {
    setCoordinates([...coordinates, ["", ""]]);
  };

  const tableEntries = useMemo(() => {
    if (!feature || coordinates.length === 0) return null;

    return coordinates.map((coord, index) => {
      return (
        <tr key={`row_${index}`}>
          <td>
            <Form.Control
              type="text"
              id={`${feature.id}-lat-${index.toString()}`}
              key={`row_${index}_lat`}
              className="cord-input"
              value={coord[1] ?? ""}
              onChange={(e) => {
                updateCoordinate(parseInt(index), 1, e.target.value);
              }}
            />
          </td>
          <td>
            <Form.Control
              type="text"
              id={`${feature.id}-lon-${index.toString()}`}
              key={`row_${index}_lon`}
              className="cord-input"
              value={coord[0] ?? ""}
              onChange={(e) => {
                updateCoordinate(parseInt(index), 0, e.target.value);
              }}
            />
          </td>

          <td>
            <button
              className="remove-button"
              onClick={() => {
                removeCoordinate(index);
              }}
            >
              <X />
            </button>
          </td>
        </tr>
      );
    });
  }, [feature, coordinates]);

  return feature ? (
    <div className="feature-card">
      <div className="card-header">
        <Form.Check
          id={`${feature.id}-select-check`}
          disabled={coordinateAlerts.length !== 0}
          onChange={(e) => {
            updateSelected(feature.id, e.target.checked);
          }}
          checked={!!selected}
        />
        <Form.Control
          id={`${feature.id}-name-input`}
          className="name-input"
          type="text"
          value={name || ""}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        <div className="header-buttons">
          <select value={geometry.type} onChange={updateGeometryType}>
            <option value="Point">Point</option>
            <option value="LineString">Line</option>
            <option value="Polygon">Area</option>
          </select>
          <Button
            disabled={
              geometry.type === "Point" && geometry.coordinates.length > 0
            }
            onClick={addRow}
          >
            +
          </Button>
          <Button
            onClick={() => {
              handleRemoveFeature(feature.id);
            }}
          >
            <X />
          </Button>
        </div>
      </div>
      <div className="card-body">
        <Table bordered size="sm">
          <thead>
            <tr>
              <th>{"Latitude"}</th>
              <th>{"Longitude"}</th>

              <th style={{ width: "5%" }}></th>
            </tr>
          </thead>
          <tbody>{tableEntries}</tbody>
        </Table>
        {new Set(coordinateAlerts)}
      </div>
    </div>
  ) : null;
}
