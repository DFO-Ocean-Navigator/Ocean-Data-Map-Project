import React, { useState, useEffect, useMemo } from "react";
import { Accordion, Button, Card, Nav, Row, Col, Form } from "react-bootstrap";
import { getDistance } from "ol/sphere";

import PlotImage from "./PlotImage.jsx";
import ComboBox from "../lib/ComboBox.jsx";
import ColormapRange from "../ColormapRange.jsx";
import CheckBox from "../lib/CheckBox.jsx";
import ImageSize from "../ImageSize.jsx";
import TransectLimiter from "../TransectLimiter.jsx";
import DatasetPanel from "..//DatasetPanel.jsx";
import CustomPlotLabels from "../CustomPlotLabels.jsx";
import PropTypes from "prop-types";
import Slider from "rc-slider";
import "rc-slider/assets/index.css";

import {
  useGetColormaps,
  useGetDatasetVariables,
} from "../../remote/queries.js";

import { useTranslation } from "react-i18next";

export default function LineWindow({
  dataset0,
  dataset1,
  feature,
  mapSettings,
  names,
  onUpdate,
  updateDataset0,
  updateDataset1,
  init,
  action,
  compareDatasets,
  setCompareDatasets,
  swapViews,
}) {
  // UI state

  const only2d = props.dataset0?.only2d || props.dataset1?.only2d;
  const [selected, setSelected] = useState(
    props.init?.selected || only2d ? 2 : 1,
  );

  // Scale settings
  const [autoScale, setAutoScale] = useState(init?.autoScale ?? true);
  const [scaleDiff, setScaleDiff] = useState(init?.scale_diff || "auto");

  // Colormap settings
  const [mainColormap, setMainColormap] = useState(init?.colormap || "default");
  const [rightColormap, setRightColormap] = useState(
    init?.colormap_right || "default",
  );
  const [diffColormap, setDiffColormap] = useState(
    init?.colormap_diff || "default",
  );

  // Plot settings
  const [plotSize, setPlotSize] = useState(init?.size || "10x7");
  const [plotDpi, setPlotDpi] = useState(init?.dpi || 144);
  const [plotTitles, setPlotTitles] = useState(
    init?.plotTitles || Array(2).fill(""),
  );

  // Map and display settings
  const [showMap, setShowMap] = useState(init?.showmap ?? true);
  const [surfaceVariable, setSurfaceVariable] = useState(
    init?.surfacevariable || "none",
  );
  const [selectedPlots, setSelectedPlots] = useState(
    init?.selectedPlots || [0, 1, 1],
  );

  // Transect-specific settings
  const [linearThresh, setLinearThresh] = useState(init?.linearthresh || false);
  const [depthLimit, setDepthLimit] = useState(init?.depth_limit || false);
  const [profileDistance, setProfileDistance] = useState(
    init?.profile_distance || -1,
  );
  const [showProfile, setShowProfile] = useState(init?.show_profile || false);

  const { t } = useTranslation();

  const colormaps = useGetColormaps();
  const variables = useGetDatasetVariables(dataset0);

  const lineDistance = useMemo(() => {
    let dist = 0;
    const coords = feature.geometry.coordinates
    for (let i = 1; i < coords.length; i++) {
      let start = [coords[i - 1][1], coords[i - 1][0]];
      let end = [coords[i][1], coords[i][0]];
      dist += getDistance(start, end);
    }
    return dist;
  }, [feature]);

  useEffect(() => {
    if (compareDatasets && showProfile) {
      setShowProfile(false);
      setProfileDistance(-1);
    }
  }, [compareDatasets]);

  const onSelect = (key) => {
    setSelected(parseInt(key));
  };

  const toggleAutoScale = () => {
    let newScale = "auto";
    if (autoScale) {
      newScale = compareDatasets ? [-10, 10] : dataset0.variable_scale;
    }
    setScaleDiff(newScale);
    setAutoScale((p) => !p);
  };

  const updatePlotSize = (key, value) => {
    if (key === "size") {
      setPlotSize(value);
    } else if (key === "dpi") {
      setPlotDpi(value);
    }
  };

  const updatePlotTitle = (title) => {
    const idx = selected - 1;
    setPlotTitles((prev) => {
      const titles = [...prev];
      titles[idx] = title;
      return titles;
    });
  };

  const handleProfileCheck = (e) => {
    setShowProfile(e.target.checked);
    setProfileDistance(e.target.checked ? 0 : -1);
  };

  const handleSliderChange = (x) => {
    setProfileDistance((x / 100) * lineDistance);
  };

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

  const globalSettings = (
    <Card id="global_settings" variant="primary">
      <Card.Header>{t("Global Settings")}</Card.Header>
      <Card.Body>
        {!dataset0.variable.data_categories && (
          <CheckBox
            id="dataset_compare"
            checked={compareDatasets}
            onUpdate={(_, checked) => setCompareDatasets(checked)}
            title={t("Compare Datasets")}
          />
        )}
        {/* <Button
          id="swap_views"
          style={{ display: compareDatasets ? "block" : "none" }}
          onClick={swapViews}
        >
          {t("Swap Views")}
        </Button> */}
        {compareDatasets && (
          <>
            <Form.Check
              type="checkbox"
              id={id + "_auto"}
              checked={autoScale}
              onChange={toggleAutoScale}
              label={"Auto Range"}
            />
            {autoScale ? null : (
              <ColormapRange
                id="scale_diff"
                state={scaleDiff}
                onUpdate={(_, value) => setScaleDiff(value)}
                title={t("Diff. Variable Range")}
              />
            )}
          </>
        )}
        <CheckBox
          id="showmap"
          checked={showMap}
          onUpdate={(_, value) => setShowMap(value)}
          title={t("Show Location")}
        >
          {t("showmap_help")}
        </CheckBox>
        <Accordion>
          <Accordion.Header>{t("Plot Options")}</Accordion.Header>
          <Accordion.Body>{plotOptions}</Accordion.Body>
        </Accordion>
      </Card.Body>
    </Card>
  );

  const transectSettingsCard = (
    <Card id="transect_settings" variant="primary">
      <Card.Header>{t("Transect Settings")}</Card.Header>
      <Card.Body>
        <ComboBox
          key="surfacevariable"
          id="surfacevariable"
          selected={surfaceVariable}
          onChange={(_, value) => {
            setSurfaceVariable(value);
          }}
          label={t("Surface Variable")}
          options={variables.data}
          includeNone={true}
        >
          {t("surfacevariable_help")}
        </ComboBox>
        <TransectLimiter
          id="linearthresh"
          state={linearThresh}
          onUpdate={(value) => setLinearThresh(value)}
          title={t("Exponential Plot")}
          parameter={t("Linear Threshold")}
        >
          {t("linearthresh_help")}
        </TransectLimiter>
        <TransectLimiter
          id="depth_limit"
          state={depthLimit}
          onUpdate={(value) => setDepthLimit(value)}
          title={t("Limit Depth")}
          parameter={t("Depth")}
        />
        <Form.Check
          id="show_profile"
          checked={showProfile}
          onChange={handleProfileCheck}
          label={t("Extract Profile Plot")}
          disabled={compareDatasets}
        />
        {showProfile && (
          <div className="slider-container">
            <Slider
              min={0}
              max={100}
              marks={{
                0: "0km",
                25: (lineDistance / 1000 / 4).toFixed(1),
                50: (lineDistance / 1000 / 2).toFixed(1),
                75: (((lineDistance / 1000) * 3) / 4).toFixed(1),
                100: (lineDistance / 1000).toFixed(1),
              }}
              onChangeComplete={handleSliderChange}
            />
          </div>
        )}
        {compareDatasets && (
          <ComboBox
            key="colormap_diff"
            id="colormap_diff"
            selected={diffColormap}
            onChange={(_, value) => setDiffColormap(value)}
            label={t("Diff. Colourmap")}
            options={colormaps.data}
          >
            {t("colourmap_help")}
            <img src="/plot/colormaps.png/" alt="" />
          </ComboBox>
        )}
      </Card.Body>
    </Card>
  );

  const leftDataset = (
    <Card id="left_map" variant="primary">
      <Card.Header>
        {compareDatasets ? t("Left Map (Anchor)") : t("Main Map")}
      </Card.Header>
      <Card.Body className="global-settings-card">
        <DatasetPanel
          id="line-window-dataset0-panel"
          onUpdate={updateDataset0}
          hasDepth={selected === 1}
          showQuiverSelector={false}
          showDepthSelector={selected === 2}
          showTimeRange={selected === 2}
          showVariableRange={false}
          mapSettings={mapSettings}
          mountedDataset={dataset0}
        />
        <ComboBox
          key="colormap"
          id="colormap"
          selected={mainColormap}
          onChange={(_, value) => setMainColormap(value)}
          label={t("Colourmap")}
          options={colormaps.data}
        >
          {t("colourmap_help")}
          <img src="/plot/colormaps.png/" alt="" />
        </ComboBox>
      </Card.Body>
    </Card>
  );

  const rightDataset = compareDatasets && (
    <Card id="right_map" variant="primary">
      <Card.Header>{t("Right Map")}</Card.Header>
      <Card.Body className="global-settings-card">
        <DatasetPanel
          id="line-window-dataset1-panel"
          onUpdate={updateDataset1}
          hasDepth={selected === 1}
          showQuiverSelector={false}
          showDepthSelector={selected === 2}
          showTimeRange={selected === 2}
          showVariableRange={false}
          mapSettings={mapSettings}
          mountedDataset={dataset1}
        />
        <ComboBox
          key="rightColormap"
          id="rightColormap"
          selected={rightColormap}
          onChange={(_, value) => setRightColormap(value)}
          label={t("Colourmap")}
          options={colormaps.data}
        >
          {t("colourmap_help")}
          <img src="/plot/colormaps.png/" alt="" />
        </ComboBox>
      </Card.Body>
    </Card>
  );

  let plotType;
  let plotQuery = {
    dataset: dataset0.id,
    name: names[0],
    variable: dataset0.variable.id,
    scale: "auto",
    path: feature.geometry.coordinates,
    colormap: mainColormap.toString(),
    showmap: showMap,
    plotTitle: plotTitles[selected - 1],
  };

  if (selected === 1) {
    plotQuery = {
      ...plotQuery,
      time: dataset0.time.id,
      linearthresh: linearThresh,
      surfacevariable: surfaceVariable,
      depth_limit: depthLimit,
      profile_distance: profileDistance,
      selectedPlots: selectedPlots.toString(),
      ...(compareDatasets &&
        dataset1.time.id > 0 && {
          compare_to: {
            dataset: dataset1.id,
            variable: dataset1.variable.id,
            time: dataset1.time.id,
            scale: "auto",
            scale_diff: scaleDiff.toString(),
            colormap: rightColormap.toString(),
            colormap_diff: diffColormap.toString(),
          },
        }),
    };
    plotType = "transect";
  } else {
    plotQuery = {
      ...plotQuery,
      starttime: dataset0.starttime.id,
      endtime: dataset0.time.id,
      depth: dataset0.depth,
      ...(compareDatasets &&
        dataset1.time.id > 0 && {
          compare_to: {
            dataset: dataset1.id,
            variable: dataset1.variable.id,
            starttime: dataset1.starttime.id,
            endtime: dataset1.time.id,
            depth: dataset1.depth,
            scale: "auto",
            scale_diff: scaleDiff.toString(),
            colormap: rightColormap.toString(),
            colormap_diff: diffColormap.toString(),
          },
        }),
    };
    plotType = "hovmoller";
  }

  // Create permlink_subquery from current state
  const permlink_subquery = {
    selected,
    scale_diff: scaleDiff,
    colormap: mainColormap.toString(),
    colormap_right: rightColormap.toString(),
    colormap_diff: diffColormap.toString(),
    size: plotSize,
    dpi: plotDpi,
    plotTitles,
    showmap: showMap,
    surfacevariable: surfaceVariable,
    selectedPlots,
    linearthresh: linearThresh,
    depth_limit: depthLimit,
    profile_distance: profileDistance,
    show_profile: showProfile,
    autoScale: autoScale,
  };

  return (
    <div className="LineWindow Window">
      <Nav variant="tabs" activeKey={selected} onSelect={onSelect}>
        <Nav.Item>
          <Nav.Link eventKey={1} disabled={only2d}>
            {t("Transect")}
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey={2}>{t("Hovmöller Diagram")}</Nav.Link>
        </Nav.Item>
      </Nav>
      <Row className="plot-window-container">
        <Col lg={2} className="settings-col">
          {globalSettings}
          {selected === 1 ? transectSettingsCard : null}
        </Col>
        <Col lg={8} className="plot-col">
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
        <Col lg={2} className="settings-col">
          {leftDataset}
          {rightDataset}
        </Col>
      </Row>
    </div>
  );
}

LineWindow.propTypes = {
  compareDatasets: PropTypes.bool,
  dataset0: PropTypes.object.isRequired,
  dataset1: PropTypes.object.isRequired,
  mapSettings: PropTypes.object.isRequired,
  setCompareDatasets: PropTypes.func.isRequired,
  swapViews: PropTypes.func.isRequired,
  updateDataset0: PropTypes.func.isRequired,
  updateDataset1: PropTypes.func.isRequired,
  names: PropTypes.array,
  plotData: PropTypes.object,
  action: PropTypes.func,
  init: PropTypes.object,
};
