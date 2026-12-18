import React, { useContext, useEffect, useMemo, useState } from "react";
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
      handleGeometryChange();
    }, 500);

    return () => clearTimeout(timer);
  }, [geometry.coordinates]);

  const handleGeometryChange = () => {
    if (!geometry) return;
    let alerts = [];

    const newType = geometry.type;
    let coordinates = parseCoordinates();

    for (let coordinate of coordinates) {
      if (
        isNaN(Number(coordinate[0])) |
        isNaN(Number(coordinate[1])) |
        (coordinate[0].length === 0) |
        (coordinate[1].length === 0)
      ) {
        alerts.push(
          <Alert variant="warning" key={`invCoordAlert${alerts.length}`}>
            Invalid coordinate(s).
          </Alert>,
        );
      }
      if ((coordinate[1] > 90) | (coordinate[1] < -90)) {
        alerts.push(
          <Alert variant="warning" key="invLatAlert">
            Latitude outside of expected range (-90°, 90°).
          </Alert>,
        );
      } else if ((coordinate[0] > 360) | (coordinate[0] < -360)) {
        alerts.push(
          <Alert variant="warning" key="invLonAlert">
            Longitude outside of expected range (-360°, 360°).
          </Alert>,
        );
      }
    }
    if (
      (newType === "Point" && coordinates.length < 1) |
      (newType === "LineString" && coordinates.length < 2) |
      (newType === "Polygon" && coordinates.length < 3)
    ) {
      alerts.push(
        <Alert variant="warning" key="insufPtsAlert">
          Insufficient points for feature type.
        </Alert>,
      );
    }
    if (newType === "Point" && coordinates.length > 1) {
      alerts.push(
        <Alert variant="warning" key="tooManyPtsAlert">
          Too many points for feature type.
        </Alert>,
      );
    }

    setCoordinateAlerts(alerts);
    if (alerts.length === 0) updateFeatureGeometry(feature.id, geometry);
  };

  const parseCoordinates = () => {
    // return coordinates in consistent array format for all geometries
    let coordinates = [...geometry.coordinates];
    if (geometry.type == "Point") coordinates = [coordinates];
    if (geometry.type == "Polygon") coordinates = coordinates[0];

    return coordinates;
  };

  const updateCoordinate = (row, col, value) => {
    let coordinates = parseCoordinates();
    if (coordinates.length < row) coordinates.push(["", ""]);

    let parsed = value
      .replace(/[^0-9.-]/g, "")
      .replace(/^(-)|-+/g, "$1")
      .replace(/^([^.]*\.)|\.+/g, "$1");

    if (Number.isFinite(Number(parsed))) parsed = Number(parsed);

    coordinates[row][col] = parsed;
    if (geometry.type === "Point") coordinates = coordinates[0];
    if (geometry.type === "Polygon") coordinates = [coordinates];

    setGeometry((prevGeometry) => {
      return { ...prevGeometry, coordinates };
    });
  };

  const updateGeometryType = (e) => {
    let type = e.target.value;
    let coordinates = parseCoordinates();
    if (type == "Point") coordinates = coordinates[0];
    if (type == "Polygon") coordinates = [coordinates];

    setGeometry({ type, coordinates });
    handleGeometryChange();
  };

  const removeCoordinate = (index) => {
    let coordinates = parseCoordinates();
    coordinates.splice(index, 1);

    setGeometry((prevGeometry) => {
      return { ...prevGeometry, coordinates };
    });
  };

  const addRow = () => {
    let coordinates = parseCoordinates();
    coordinates = [...coordinates, [0,0]]
    if (geometry.type==="Polygon") coordinates = [coordinates]

    setGeometry((prevGeometry) => {
      return {
        ...prevGeometry,
        coordinates: coordinates,
      };
    });
  };

  const tableEntries = useMemo(() => {
    if (!feature || geometry.coordinates.length === 0) return null;

    let coordinates = parseCoordinates();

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
  }, [feature, geometry.coordinates]);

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
