import React, { useState } from "react";
import Accordion from "react-bootstrap/Accordion";
import { Card, Col, Row, Nav } from "react-bootstrap";
import DatePicker from "react-datepicker";

import PlotImage from "./PlotImage.jsx";
import ComboBox from "../lib/ComboBox.jsx";
import CheckBox from "../lib/CheckBox.jsx";
import ImageSize from "../ImageSize.jsx";
import PropTypes from "prop-types";
import DatasetPanel from "../DatasetPanel.jsx";
import {
  useGetTrackTimeRange,
  useGetObservationVariablesPlatform,
} from "../../remote/queries.js";

import { useTranslation } from "react-i18next";

export default function TrackWindow({
  dataset,
  feature,
  observationQuery,
  init,
  updateSubquery,
}) {
  const [showmap, setShowMap] = useState(true);
  const [plotDataset, setPlotDataset] = useState(dataset);
  const [latlon, setLatlon] = useState(false);
  const [trackvariable, setTrackVariable] = useState([0]);
  const [quantum, setQuantum] = useState(observationQuery.quantum);
  const [starttime, setStarttime] = useState(observationQuery.startDate);
  const [endtime, setEndtime] = useState(observationQuery.endDate);
  const [plotSize, setPlotSize] = useState("10x7");
  const [plotDpi, setPlotDpi] = useState(144);

  const { t } = useTranslation();

  const trackTimeRange = useGetTrackTimeRange(feature.id);
  const observationVariables = useGetObservationVariablesPlatform(feature.id);

  const handleDatasetUpdate = (key, value) => {
    setPlotDataset((prev) => ({ ...prev, ...value }));
  };

  const updateQuantum = (key, value) => {
    value = Array.isArray(value) ? value[0] : value;
    setQuantum(value);
  };

  const updatePlotSize = (key, value) => {
    if (key === "size") {
      setPlotSize(value);
    } else if (key === "dpi") {
      setPlotDpi(value);
    }
  };

  var plotQuery = {
    dataset: plotDataset.id,
    name: feature.props.name,
    track: [feature.id],
    starttime: starttime.toLocaleDateString("en-CA"),
    endtime: endtime.toLocaleDateString("en-CA"),
    showmap: showmap,
    variable: plotDataset.variable.id,
    latlon: latlon,
    trackvariable: trackvariable,
    depth: plotDataset.depth,
    track_quantum: quantum,
  };

  const permlink_subquery = {
    showmap,
    plotDataset,
    latlon,
    trackvariable,
    starttime: plotQuery.starttime,
    endtime: plotQuery.endtime,
    plotSize,
    plotDpi,
  };

  return (
    <div className="TrackWindow">
      <Nav variant="tabs" activeKey={1}>
        <Nav.Item>
          <Nav.Link eventKey={1} disabled>
            {t("Track")}
          </Nav.Link>
        </Nav.Item>
      </Nav>
      <Row>
        <Col className="settings-col" lg={2}>
          <Card variant="primary" key="map_settings">
            <Card.Header>{t("Track Settings")}</Card.Header>
            <Card.Body className="global-settings-card">
              <div className="inputs-container">
                <CheckBox
                  key="showmap"
                  id="showmap"
                  checked={showmap}
                  onUpdate={(_, value) => setShowMap(value)}
                  title={t("Show Map")}
                >
                  {t("showmap_help")}
                </CheckBox>
                <CheckBox
                  key="latlon"
                  id="latlon"
                  checked={latlon}
                  onUpdate={(_, value) => setLatlon(value)}
                  title={t("Show Latitude/Longitude Plots")}
                >
                  {t("latlon_help")}
                </CheckBox>
                <ComboBox
                  key="trackvariable"
                  id="trackvariable"
                  multiple
                  selected={trackvariable}
                  onChange={(_, value) => setTrackVariable(value.flat())}
                  options={observationVariables.data}
                  label={t("Observed Variable")}
                  alwaysShow={true}
                >
                  <h1>Track Variable</h1>
                </ComboBox>

                <div key="starttime-div">
                  <h1 className="time-label">Start Date</h1>
                  <DatePicker
                    key="starttime"
                    id="starttime"
                    dateFormat="yyyy-MM-dd"
                    selected={starttime}
                    onChange={(newDate) => setStarttime(newDate)}
                    minDate={trackTimeRange.data.min}
                    maxDate={endtime}
                  />
                </div>
                <div key="endtime-div">
                  <h1 className="time-label">End Date</h1>
                  <DatePicker
                    key="endtime"
                    id="endtime"
                    dateFormat="yyyy-MM-dd"
                    selected={endtime}
                    onChange={(newDate) => setEndtime(newDate)}
                    minDate={starttime}
                    maxDate={trackTimeRange.data.max}
                  />
                </div>
                <ComboBox
                  key="quantum"
                  id="quantum"
                  selected={quantum}
                  label="Track Simplification"
                  onChange={updateQuantum}
                  options={[
                    { id: "minute", value: "Minute" },
                    { id: "hour", value: "Hour" },
                    { id: "day", value: "Day" },
                    { id: "week", value: "Week" },
                    { id: "month", value: "Month" },
                    { id: "year", value: "Year" },
                  ]}
                />
                <Accordion key="plot-options-accordion">
                  <Accordion.Header>Plot Options</Accordion.Header>
                  <Accordion.Body className="plot-accordion">
                    <ImageSize
                      key="size"
                      id="size"
                      onUpdate={updatePlotSize}
                      title={t("Saved Image Size")}
                    />
                  </Accordion.Body>
                </Accordion>
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col className="plot-col" lg={8}>
          <PlotImage
            plotType="track"
            query={plotQuery} // For image saving link.
            permlink_subquery={permlink_subquery}
            featureId={feature.id}
            updateSubquery={updateSubquery}
            size={plotSize}
            dpi={plotDpi}
          />
        </Col>
        <Col lg={2} className="settings-col">
          <Card id="left_map" variant="primary">
            <Card.Header>{t("Main Map")}</Card.Header>
            <Card.Body className="global-settings-card">
              <DatasetPanel
                id="track-window-dataset-panel"
                onUpdate={handleDatasetUpdate}
                hasDepth={true}
                disableTimeSelector={true}
                showQuiverSelector={false}
                mountedDataset={plotDataset}
              />
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

//***********************************************************************
TrackWindow.propTypes = {
  dataset: PropTypes.object,
  feature: PropTypes.object,
  observationQuery: PropTypes.object,
  init: PropTypes.object,
  updateSubquery: PropTypes.func,
};
