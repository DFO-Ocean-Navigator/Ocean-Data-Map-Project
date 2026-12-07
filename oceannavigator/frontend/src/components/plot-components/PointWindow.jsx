import React, { useState, useEffect } from "react";
import { Card, Nav, Row, Col, Accordion } from "react-bootstrap";
import PlotImage from "./PlotImage.jsx";
import CheckBox from "../lib/CheckBox.jsx";
import ComboBox from "../lib/ComboBox.jsx";
import LocationInput from "../LocationInput.jsx";
import ImageSize from "../ImageSize.jsx";
import CustomPlotLabels from "../CustomPlotLabels.jsx";
import DatasetPanel from "../DatasetPanel.jsx";
import PropTypes from "prop-types";

import {
  useGetColormaps,
  useGetDatasetVariables,
  useGetObservationVariablesStation,
} from "../../remote/queries.js";

import { useTranslation } from "react-i18next";

const TabEnum = {
  PROFILE: 1,
  CTD: 2,
  TS: 3,
  SOUND: 4,
  OBSERVATION: 5,
  MOORING: 6,
};

export default function PointWindow({
  feature,
  dataset,
  mapSettings,
  names,
  action,
  init,
  updateDataset,
}) {
  // UI state
  const [selected, setSelected] = useState(
    init?.selected ??
      (feature.properties.class === "observation"
        ? TabEnum.OBSERVATION
        : TabEnum.PROFILE),
  );

  // Display settings
  const [showMap, setShowMap] = useState(init?.showmap || false);
  const [colormap, setColormap] = useState(init?.colormap || "default");

  // Data state
  const [observationVariable, setObservationVariable] = useState(
    init?.observation_variable || [0],
  );

  // Plot settings
  const [plotSize, setPlotSize] = useState(init?.size || "10x7");
  const [plotDpi, setPlotDpi] = useState(init?.dpi || 144);
  const [plotTitles, setPlotTitles] = useState(
    init?.plotTitles || Array(7).fill(""),
  );

  // Dataset state - keep as single object due to complexity
  const [plotDataset, setPlotDataset] = useState(
    init?.plotDataset || {
      ...dataset,
      variable: Array.isArray(dataset.variable)
        ? dataset.variable
        : [dataset.variable],
      axisRange: dataset.hasOwnProperty("axisRange")
        ? dataset.axisRange
        : { [dataset.variable.id]: null },
      unitSelection: dataset.hasOwnProperty("unitSelection")
        ? dataset.unitSelection
        : {
            all: false,
            depth: false,
            [dataset.variable.id]: false,
          },
    },
  );
  const [only2d, setOnly2d] = useState(false);

  const { t } = useTranslation();

  const colormaps = useGetColormaps();
  const variables = useGetDatasetVariables(plotDataset);
  const observationVariables = useGetObservationVariablesStation(
    feature.id,
    selected == TabEnum.OBSERVATION && typeof feature.id === "number",
  );

  useEffect(() => {
    const dataset2D =
      variables.data.length > 0 &&
      variables.data.every((v) => v.two_dimensional === true);

    if (dataset2D && selected !== TabEnum.MOORING) {
      setSelected(TabEnum.MOORING);
    } else if (
      selected === TabEnum.PROFILE &&
      plotDataset.variable[0]?.two_dimensional
    ) {
      let variable = variables.data.find((v) => v.two_dimensional === false);
      handleDatasetUpdate("dataset", { ...plotDataset, variable: [variable] });
    }
    setOnly2d(dataset2D);
  }, [plotDataset]);

  useEffect(() => {
    // Reset dataset when tab is changed
    setPlotDataset((prev) => ({
      ...prev,
      unitSelection: {
        all: false,
        depth: false,
        [dataset.variable.id]: false,
      },
      axisRange: Object.fromEntries(
        Object.keys(dataset.variable).map((key) => [key, null]),
      ),
    }));
    if (selected === TabEnum.CTD) {
      setPlotDataset((prev) => ({
        ...prev,
        variable: [
          variables.data.find((v) => /temp/i.test(v.value)),
          variables.data.find((v) => /salinity/i.test(v.value)),
        ],
      }));
    } else if (selected === TabEnum.SOUND) {
      setPlotDataset((prev) => ({
        ...prev,
        variable: [variables.data.find((v) => /speed/i.test(v.value))],
      }));
    } else {
      let nextVariable = variables.data.find((v) => /temp/i.test(v.value));
      if (!nextVariable) {
        nextVariable = variables.data[0];
      }

      setPlotDataset((prev) => ({
        ...prev,
        variable: [nextVariable],
      }));
    }
  }, [selected]);

  const handleDatasetUpdate = (key, value) => {
    setPlotDataset((prev) => ({ ...prev, ...value }));
    if (value.variable && value.depth !== "all") {
      if (!Array.isArray(value.variable)) {
        updateDataset("dataset", { ...value, variable: value.variable });
      } else if (value.variable.length === 1) {
        updateDataset("dataset", { ...value, variable: value.variable[0] });
      }
    }
  };

  // Handles when a tab is selected
  const onSelect = (tab) => {
    tab = parseInt(tab);
    if (tab !== TabEnum.PROFILE && Array.isArray(plotDataset.variable)) {
      handleDatasetUpdate("dataset", {
        ...plotDataset,
        variable: plotDataset.variable[0],
      });
    }
    setSelected(tab);
  };

  const updatePlotSize = (key, value) => {
    if (key === "size") {
      setPlotSize(value);
    } else if (key === "dpi") {
      setPlotDpi(value);
    }
  };

  // Updates Plot with User Specified Title
  const updatePlotTitle = (title) => {
    setPlotTitles((prev) => {
      const arr = [...prev];
      arr[selected - 1] = title;
      return arr;
    });
  };

  // Handle points update
  const handlePointsUpdate = (key, value) => {
    action("updatePoint", value);
  };

  // UI constants
  const only3d = [TabEnum.PROFILE, TabEnum.OBSERVATION].includes(selected);
  const showDepthSelector = selected === TabEnum.MOORING;
  const showTimeRange = [TabEnum.MOORING].includes(selected);
  const showVarSelector = [
    TabEnum.PROFILE,
    TabEnum.OBSERVATION,
    TabEnum.MOORING,
  ].includes(selected);
  const multipleVariables = selected === TabEnum.PROFILE;
  const showAxisRange = [
    TabEnum.PROFILE,
    TabEnum.CTD,
    TabEnum.SOUND,
    TabEnum.MOORING,
  ].includes(selected);
  const showUnitSelector =
    selected !== TabEnum.OBSERVATION && selected !== TabEnum.SOUND;
  const showDepthRange =
    [TabEnum.PROFILE, TabEnum.CTD, TabEnum.SOUND].includes(selected) ||
    (plotDataset.depth === "all" && selected === TabEnum.MOORING);

  const plotOptions = (
    <>
      <ImageSize
        id="size"
        onUpdate={updatePlotSize}
        title={t("Saved Image Size")}
      />
      <CustomPlotLabels
        id="title"
        title={t("Plot Title")}
        plotTitle={plotTitles[selected - 1]}
        updatePlotTitle={updatePlotTitle}
      />
    </>
  );

  let observationInputs = null;
  if (feature.properties.class === "observation") {
    let obsOptions =
      typeof feature.id === "number"
        ? observationVariables.data
        : feature.geometry.coordinates[0][2].datatypes.map((o, i) => ({
            id: i,
            value: o.replace(/ \[.*\]/, ""),
          }));
    observationInputs = (
      <Card key="obsSettings" variant="primary">
        <Card.Header>{t("Observation Settings")}</Card.Header>
        <Card.Body className="global-settings-card">
          <ComboBox
            key="observation_variable"
            id="observation_variable"
            multiple
            selected={observationVariable}
            options={obsOptions}
            label={t("Observation Variable")}
            onChange={(_, value) => setObservationVariable(value)}
            alwaysShow={true}
          />
        </Card.Body>
      </Card>
    );
  }

  const inputs = (
    <>
      <DatasetPanel
        key="point-window-dataset-panel"
        id="point-window-dataset-panel"
        onUpdate={handleDatasetUpdate}
        showQuiverSelector={false}
        showVariableRange={false}
        showUnitSelector={showUnitSelector}
        showAxisRange={showAxisRange}
        showDepthRange={showDepthRange}
        showTimeRange={showTimeRange}
        disableTimeSelector={selected === TabEnum.OBSERVATION}
        showDepthSelector={showDepthSelector}
        mapSettings={mapSettings}
        hasDepth={only3d}
        showVariableSelector={showVarSelector}
        showAllDepths={showDepthSelector}
        multipleVariables={multipleVariables}
        mountedDataset={plotDataset}
      />
      {selected !== TabEnum.OBSERVATION && (
        <CheckBox
          key="showmap"
          id="showmap"
          checked={showMap}
          onUpdate={(_, value) => setShowMap(value)}
          title={t("Show Location")}
        >
          {t("showmap_help")}
        </CheckBox>
      )}
      <Accordion key="plot-options">
        <Accordion.Header>{t("Plot Options")}</Accordion.Header>
        <Accordion.Body>{plotOptions}</Accordion.Body>
      </Accordion>
      {selected == TabEnum.MOORING && plotDataset.depth === "all" && (
        <ComboBox
          key="colormap"
          id="colormap"
          selected={colormap}
          options={colormaps.data}
          onChange={(_, value) => setColormap(value)}
          url="/api/v2.0/plot/colormaps"
          label={t("Colourmap")}
        >
          {" "}
          <img src="/plot/colormaps.png/" alt="" />{" "}
        </ComboBox>
      )}
    </>
  );

  // temp/salinity check
  // Checks if the current dataset's variables contain Temperature
  // and Salinity. This is used to enable/disable some tabs.
  const isObservation = feature.properties.class === "observation";
  const hasTemp = variables.data.some((v) => v.id === "votemper");
  const hasSal = variables.data.some((v) => v.id === "vosaline");
  const hasTempSal = hasTemp && hasSal;

  // Construct query for image
  let plotType = "";
  let plotName = Array.isArray(feature.properties.name)
    ? feature.properties.name
    : [feature.properties.name];
  let plotQuery = {
    dataset: plotDataset.id,
    names: plotName.map((name) => (name.length > 0 ? name : null)),
    plotTitle: plotTitles[selected - 1],
  };

  let axisRange = Object.fromEntries(
    Object.entries(plotDataset.axisRange).filter(
      ([key, value]) => value != null,
    ),
  );

  switch (selected) {
    case TabEnum.PROFILE:
      plotQuery = {
        ...plotQuery,
        station: feature.geometry.coordinates,
        showmap: showMap,
        unitSelection: plotDataset.unitSelection,
        time: plotDataset.time.id,
        variable: Array.isArray(plotDataset.variable)
          ? plotDataset.variable.map((v) => v.id)
          : plotDataset.variable.id,
        variable_range: axisRange,
      };
      plotType = "profile";
      break;
    case TabEnum.CTD:
      let tempId = variables.data.find((v) => /temp/i.test(v.value)).id;
      let salId = variables.data.find((v) => /salin/i.test(v.value)).id;
      plotQuery = {
        ...plotQuery,
        station: feature.geometry.coordinates,
        showmap: showMap,
        unitSelection: plotDataset.unitSelection,
        time: plotDataset.time.id,
        variable: `${hasTemp ? `${tempId},` : ""}${hasSal ? `${salId}` : ""}`,
        variable_range: axisRange,
      };
      plotType = "profile";
      break;
    case TabEnum.TS:
      plotQuery = {
        ...plotQuery,
        station: feature.geometry.coordinates,
        showmap: showMap,
        unitSelection: plotDataset.unitSelection,
        time: plotDataset.time.id,
      };
      plotType = "ts";
      break;
    case TabEnum.SOUND:
      plotQuery = {
        ...plotQuery,
        station: feature.geometry.coordinates,
        showmap: showMap,
        unitSelection: plotDataset.unitSelection,
        time: plotDataset.time.id,
        variable_range: axisRange,
      };
      plotType = "sound";
      break;
    case TabEnum.OBSERVATION:
      plotQuery = {
        ...plotQuery,
        variable: Array.isArray(plotDataset.variable)
          ? plotDataset.variable.map((v) => v.id)
          : plotDataset.variable.id,
        observation: [feature.id],
        observation_variable: observationVariable,
      };
      plotType = "observation";
      break;
    case TabEnum.MOORING:
      plotQuery = {
        ...plotQuery,
        variable: Array.isArray(plotDataset.variable)
          ? plotDataset.variable.map((v) => v.id)
          : plotDataset.variable.id,
        variable_range: axisRange,
        showmap: showMap,
        unitSelection: plotDataset.unitSelection,
        station: feature.geometry.coordinates,
        depth: plotDataset.depth,
        starttime: plotDataset.starttime.id,
        endtime: plotDataset.time.id,
        colormap: colormap.toString(),
        interp: mapSettings.interpType,
        radius: mapSettings.interpRadius,
        neighbours: mapSettings.interpNeighbours,
      };
      plotType = "timeseries";
      break;
  }

  // permlink_subquery from current state
  const permlink_subquery = {
    selected,
    starttime: plotDataset.starttime,
    showmap: showMap,
    colormap,
    size: plotSize,
    dpi: plotDpi,
    plotTitles,
    observation_variable: observationVariable,
    plotDataset,
    names: names,
  };

  return (
    <div className="PointWindow Window">
      <Nav variant="tabs" activeKey={selected} onSelect={onSelect}>
        <Nav.Item>
          <Nav.Link
            eventKey={TabEnum.PROFILE}
            disabled={isObservation || only2d}
          >
            {t("Profile")}
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link
            eventKey={TabEnum.CTD}
            disabled={isObservation || !hasTempSal || only2d}
          >
            {t("CTD Profile")}
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link
            eventKey={TabEnum.TS}
            disabled={isObservation || !hasTempSal || only2d}
          >
            {t("T/S Diagram")}
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link
            eventKey={TabEnum.SOUND}
            disabled={isObservation || !hasTempSal || only2d}
          >
            {t("Sound Speed Profile")}
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link
            eventKey={TabEnum.OBSERVATION}
            disabled={!isObservation || only2d}
          >
            {t("Observation")}
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey={TabEnum.MOORING} disabled={isObservation}>
            {t("Virtual Mooring")}
          </Nav.Link>
        </Nav.Item>
      </Nav>
      <Row className="plot-window-container">
        <Col lg={2} className="settings-col">
          <Card key="globalSettings" variant="primary">
            <Card.Header>{t("Global Settings")}</Card.Header>
            <Card.Body className="global-settings-card">{inputs}</Card.Body>
          </Card>
          {observationInputs}
        </Col>
        <Col lg={10} className="plot-col">
          <PlotImage
            plotType={plotType}
            query={plotQuery}
            permlink_subquery={permlink_subquery}
            featureId={feature.id}
            action={action}
            size={plotSize}
            dpi={plotDpi}
          />
        </Col>
      </Row>
    </div>
  );
}

PointWindow.propTypes = {
  feature: PropTypes.object.isRequired,
  mapSettings: PropTypes.object,
  names: PropTypes.array,
  action: PropTypes.func,
  init: PropTypes.object,
  updateDataset: PropTypes.func,
  dataset: PropTypes.object.isRequired,
};
