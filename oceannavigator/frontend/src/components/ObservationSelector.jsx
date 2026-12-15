import React, { useContext, useEffect, useState } from "react";
import ComboBox from "./lib/ComboBox.jsx";
import PropTypes from "prop-types";
import DatePicker from "react-datepicker";
import Slider from "rc-slider";
import { Card, Button, Form } from "react-bootstrap";
import Autocomplete from "./lib/Autocomplete.jsx";
import { MapFeaturesContext } from "../contexts/MapContext";

import "rc-slider/assets/index.css";
import "react-datepicker/dist/react-datepicker.css";

import {
  useGetObservationDatatypes,
  useGetObservationTimeRange,
  useGetObservationMetaKeys,
  useGetObservationMetaValues,
} from "../remote/queries.js";

import { useTranslation } from "react-i18next";

const STD_DEPTHS = {
  0: "0m",
  1: "10m",
  2: "20m",
  3: "30m",
  4: "40m",
  5: "50m",
  6: "75m",
  7: "100m",
  8: "125m",
  9: "150m",
  10: "200m",
  11: "250m",
  12: "500m",
  13: "1,000m",
  14: "1,500m",
  15: "2,000m",
  16: "3,000m",
  17: "4,000m",
  18: "5,000m",
  19: "7,500m",
  20: "10,000m",
};

const PLATFORMS = [
  { id: "argo", value: "Argo Float" },
  { id: "drifter", value: "Drifting Buoy" },
  { id: "animal", value: "Instrumented Animal" },
  { id: "mission", value: "Oceanographic Mission" },
  { id: "glider", value: "Glider" },
];

export default function ObservationSelector({
  area,
  handleClose,
  setObsQuery,
}) {
  const [startDate, setStartDate] = useState(
    new Date(new Date().setDate(new Date().getDate() - 30)),
  );
  const [endDate, setEndDate] = useState(new Date());
  const [metaKey, setMetaKey] = useState("Any");
  const [metaValue, setMetaValue] = useState("");
  const [platformType, setPlatformType] = useState(PLATFORMS.map((x) => x.id));
  const [platformActive, setPlatformActive] = useState(false);
  const [depthActive, setDepthActive] = useState(false);
  const [dataType, setDataType] = useState("sea_water_temperature");
  const [depthRange, setDepthRange] = useState([0, 5]);
  const [points, setPoints] = useState(true);
  const [quantum, setQuantum] = useState("day");
  const [radius, setRadius] = useState(50);

  const { loadMapFeatures } = useContext(MapFeaturesContext);

  const { t } = useTranslation();

  const timerange = useGetObservationTimeRange();
  const datatypes = useGetObservationDatatypes();
  const metaKeys = useGetObservationMetaKeys(platformType);
  const metaValues = useGetObservationMetaValues(
    platformType,
    metaKey,
    metaKey !== "",
  );

  const metaKeyOptions = metaKeys.data.map(function (o) {
    return { id: o, value: o };
  });

  const minCalendarDate = new Date(timerange.data.start_time);
  const maxCalendarDate = new Date(timerange.data.end_time);

  useEffect(() => {
    if (!isNaN(maxCalendarDate.getTime())) {
      const nextStart = new Date(
        new Date(maxCalendarDate) - 5 * 24 * 60 * 60 * 1000,
      );
      setStartDate(nextStart);
      setEndDate(maxCalendarDate);
    }
  }, [timerange.data]);

  const getSelection = () => {
    const newSelection = {
      start_date: startDate.toLocaleDateString("en-CA"),
      end_date: endDate.toLocaleDateString("en-CA"),
      type: points ? "points" : "track",
    };

    if (area.length > 0) {
      newSelection["area"] = JSON.stringify(area);
    }
    if (area.length == 1) {
      newSelection["radius"] = radius;
    }

    if (points) {
      newSelection["datatype"] = dataType;
    } else {
      newSelection["quantum"] = quantum;
    }

    if (platformActive) {
      Object.assign(newSelection, {
        platform_type: platformType,
        meta_key: metaKey,
        meta_value: metaValue,
      });
    }

    if (depthActive) {
      Object.assign(newSelection, {
        mindepth: parseFloat(STD_DEPTHS[depthRange[0]]),
        maxdepth: parseFloat(STD_DEPTHS[depthRange[1]]),
      });
    }

    return newSelection;
  };

  const observationSelect = () => {
    let selection = getSelection();
    let type = selection["type"];
    delete selection["type"];
    let result = Object.keys(selection)
      .map(function (key) {
        return `${key}=${selection[key]}`;
      })
      .join("&");
    if (type == "track") {
      setObsQuery({
        startDate,
        endDate,
        quantum,
      });
      loadMapFeatures("observation_tracks", result);
    } else {
      loadMapFeatures("observation_points", result);
    }
    handleClose();
  };

  return (
    <div className="observation-selector">
      <Card className="obs-card">
        <Card.Header className="obs-card-header">
          <Card.Title>Observation Type</Card.Title>
        </Card.Header>
        <Card.Body className="obs-card-body">
          <Form.Group>
            <Form.Check
              type="radio"
              inline
              name="type"
              id="point-check"
              label="Points"
              defaultChecked={true}
              onChange={(e) => setPoints(e.target.value == "on")}
            />
            <Form.Check
              type="radio"
              inline
              name="type"
              id="line-check"
              label="Tracks"
              onChange={(e) => setPoints(e.target.value != "on")}
            />
          </Form.Group>
        </Card.Body>
      </Card>

      <Card className="obs-card">
        <Card.Header className="obs-card-header">
          <Card.Title>Date &amp; Variable Filters</Card.Title>
        </Card.Header>
       <Card.Body className="obs-card-body">
          <div>
            <h1 className="obs-input-label">Start Date</h1>
            <DatePicker
              id="startDate"
              dateFormat="yyyy-MM-dd"
              selected={startDate}
              popperPlacement="top"
              onChange={(newDate) => setStartDate(newDate)}
              minDate={minCalendarDate}
              maxDate={endDate}
            />
          </div>
          <div>
            <h1 className="obs-input-label">End Date</h1>
            <DatePicker
              id="endDate"
              dateFormat="yyyy-MM-dd"
              selected={endDate}
              popperPlacement="top"
              onChange={(newDate) => setEndDate(newDate)}
              minDate={startDate}
              maxDate={maxCalendarDate}
            />
          </div>

          {points && (
            <ComboBox
              key="dataType"
              id="dataType"
              selected={dataType}
              label="Data Type"
              onChange={(key, value) => setDataType(value)}
              options={datatypes.data}
              alwaysShow
            />
          )}

          {!points && (
            <ComboBox
              key="quantum"
              id="quantum"
              selected={quantum}
              label="Track Simplification"
              onChange={(key, value) => setQuantum(value)}
              options={[
                { id: "minute", value: "Minute" },
                { id: "hour", value: "Hour" },
                { id: "day", value: "Day" },
                { id: "week", value: "Week" },
                { id: "month", value: "Month" },
                { id: "year", value: "Year" },
              ]}
            />
          )}
        </Card.Body>
      </Card>

      {area.length == 1 && (
        <Card className="obs-card">
          <Card.Header className="obs-card-header">
            <Card.Title>Search Radius</Card.Title>
          </Card.Header>
          <Card.Body className="obs-card-body slider-container">
            <h1 className="obs-input-label">
              Search Radius (km) around ({area[0][0].toFixed(4)}
              ,&nbsp;
              {area[0][1].toFixed(4)})
            </h1>
            <Slider
              range
              allowCross={false}
              min={0}
              max={250}
              marks={{
                0: "0km",
                50: "50km",
                100: "100km",
                150: "150km",
                200: "200km",
                250: "250km",
              }}
              defaultValue={radius}
              onChange={(x) => setRadius(x)}
            />
          </Card.Body>
        </Card>
      )}

      <Card className="obs-card">
        <Card.Header className="obs-card-header">
          <Card.Title>Platform Filters</Card.Title>
          <Form.Check
            type="switch"
            id="platform-toggle"
            onClick={() => {
              setPlatformActive(!platformActive);
            }}
          />
        </Card.Header>
        <Card.Body
          className={`obs-card-body ${!platformActive ? "obs-card-disabled" : ""}`}
        >
          <ComboBox
            key="platformType"
            id="platformType"
            selected={platformType}
            label={t("Platform Type")}
            onChange={(key, value) => setPlatformType(value)}
            options={PLATFORMS}
            multiple
            alwaysShow
          />
          <ComboBox
            key="metaKey"
            id="metaKey"
            selected={metaKey}
            label="Metadata Key"
            onChange={(key, value) => setMetaKey(value)}
            options={metaKeyOptions}
          />
          {metaKeyOptions.length > 1 && (
            <div>
              <h1 className="obs-input-label">Metadata Value</h1>
              <Autocomplete
                className="obs-autocomplete"
                suggestions={metaValues.data}
                onChange={(newValue) => setMetaValue(newValue)}
              />
            </div>
          )}
        </Card.Body>
      </Card>

      <Card className="obs-card">
        <Card.Header className="obs-card-header">
          <Card.Title>Depth Filter</Card.Title>
          <Form.Check
            type="switch"
            id="depth-toggle"
            onClick={() => {
              setDepthActive(!depthActive);
            }}
          />
        </Card.Header>
        <Card.Body
          className={`obs-card-body ${!depthActive ? "obs-card-disabled" : ""} slider-container`}
        >
          <Slider
            range
            allowCross={false}
            min={parseInt(Object.keys(STD_DEPTHS).slice(0)[0])}
            max={parseInt(Object.keys(STD_DEPTHS).slice(-1)[0])}
            marks={STD_DEPTHS}
            defaultValue={depthRange}
            onChange={(x) => setDepthRange(x)}
          />
        </Card.Body>
      </Card>
      <Button
        variant="primary"
        onClick={function () {
          observationSelect();
        }}
      >
        {"Apply"}
      </Button>
    </div>
  );
}

//***********************************************************************
ObservationSelector.propTypes = {
  area: PropTypes.array,
  handleClose: PropTypes.func,
  setObsQuery: PropTypes.func,
};
