import React, { useState, useEffect } from "react";
import { Accordion, Button, Card, Col, Form, Row, Nav } from "react-bootstrap";
import PlotImage from "./PlotImage.jsx";
import ComboBox from "../lib/ComboBox.jsx";
import ColormapRange from "../ColormapRange.jsx";
import CheckBox from "../lib/CheckBox.jsx";
import ContourSelector from "../ContourSelector.jsx";
import AreaQuiverSelector from "./AreaQuiverSelector.jsx";
import ImageSize from "../ImageSize.jsx";
import CustomPlotLabels from "../CustomPlotLabels.jsx";
import DatasetPanel from "../DatasetPanel.jsx";
import SubsetPanel from "../SubsetPanel.jsx";
import PropTypes from "prop-types";

import { useGetColormaps } from "../../remote/queries.js";

import { useTranslation } from "react-i18next";

export default function AreaWindow({
  dataset0,
  dataset1,
  feature,
  mapSettings,
  names,
  updateDataset0,
  updateDataset1,
  init,
  action,
  compareDatasets,
  setCompareDatasets,
  swapViews,
}) {
  // UI state
  const [currentTab, setCurrentTab] = useState(1);

  // Scale settings
  const [scale, setScale] = useState("auto");
  const [autoScale, setAutoScale] = useState(init?.autoScale ?? true);

  // Colormap settings
  const [leftColormap, setLeftColormap] = useState(
    init?.leftColormap || "default",
  );
  const [diffColormap, setDiffColormap] = useState(
    init?.colormap_diff || "default",
  );

  // Plot settings
  const [plotSize, setPlotSize] = useState("10x7");
  const [plotDpi, setPlotDpi] = useState(144);
  const [plotTitle, setPlotTitle] = useState();

  // Map settings
  const [showArea, setShowArea] = useState(true);
  const [bathymetry, setBathymetry] = useState(true);


  // Feature settings
  const [quiver, setQuiver] = useState(
    init?.quiver ?? {
      variable: "none",
      magnitude: "length",
      colormap: "default",
    },
  );

  const [contour, setContour] = useState(
    init?.contour ?? {
      variable: "none",
      colormap: "default",
      levels: "auto",
      legend: true,
      hatch: false,
    },
  );

  const { t } = useTranslation();

  const colormaps = useGetColormaps();

  useEffect(() => {
    if (!init) return;
    setDiffColormap(init.colormap_diff);
    setPlotSize(init.size);
    setPlotDpi(init.dpi);
    setPlotTitle(init.plotTitle);
    setShowArea(init.showarea);
    setBathymetry(init.bathymetry);
  }, [init]);
  // Sync scale when dataset0.variable changes
  useEffect(() => {
    if (!autoScale) {
      setScale(init?.scale ?? dataset0.variable.scale);
    }
  }, []);

  const handleQuiverUpdate = (key, value) => {
    setQuiver(typeof value === "object" ? { ...quiver, ...value } : value);
  };

  const handleContourUpdate = (key, value) => {
    setContour(typeof value === "object" ? { ...contour, ...value } : value);
  };

  const compareChanged = (checked) => {
    const newScale = checked
      ? autoScale
        ? "auto"
        : [-10, 10]
      : dataset0.variable.scale;
    setScale(newScale);
    setCompareDatasets(checked);
  };

  const toggleAutoScale = () => {
    let newScale = "auto";
    if (autoScale) {
      newScale = compareDatasets
        ? [-10, 10]
        : dataset0.variable.scale;
    }
    setScale(newScale);
    setAutoScale((p) => !p);
  };

  const updatePlotSize = (key, value) => {
    if (key === "size") {
      setPlotSize(value);
    } else if (key === "dpi") {
      setPlotDpi(value);
    }
  };

  // Prepare UI segments
  const plotOptions = (
    <div>
      <ImageSize
        id="size"
        onUpdate={updatePlotSize}
        title={t("Saved Image Size")}
      />
      <CustomPlotLabels
        id="title"
        title={t("Plot Title")}
        updatePlotTitle={setPlotTitle}
        plotTitle={plotTitle}
      />
    </div>
  );

  const mapSettingsCard = (
    <Card variant="primary">
      <Card.Header>{t("Area Settings")}</Card.Header>
      <Card.Body className="global-settings-card">
        {!dataset0.variable.data_categories && (
          <CheckBox
            id="dataset_compare"
            checked={compareDatasets}
            onUpdate={(_, checked) => compareChanged(checked)}
            title={t("Compare Datasets")}
          />
        )}

        {/* Displays Options for Compare Datasets */}
        {/* <Button
          variant="default"
          style={{ display: compareDatasets ? "block" : "none" }}
          onClick={swapViews}
        >
          {t("Swap Views")}
        </Button> */}
        {!dataset0.variable.data_categories && (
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
                id="scale"
                state={scale}
                onUpdate={(_, s) => setScale(s)}
              />
            )}
          </>
        )}
        {compareDatasets && !autoScale && (
          <ComboBox
            id="colormap_diff"
            selected={diffColormap}
            onChange={(_, value) => setDiffColormap(value)}
            label={t("Diff. Colourmap")}
            options={colormaps.data}
          >
            {t("colourmap_help")}
            <img src="/api/v2.0/plot/colormaps.png/" alt="" />
          </ComboBox>
        )}

        {/* End of Compare Datasets options */}
        <CheckBox
          id="bathymetry"
          checked={bathymetry}
          onUpdate={(_, value) => setBathymetry(value)}
          title={t("Show Bathymetry Contours")}
        />

        <CheckBox
          id="showarea"
          checked={showArea}
          onUpdate={(_, value) => setShowArea(value)}
          title={t("Show Selected Area(s)")}
        />
        {/* Arrow Selector Drop Down menu */}
        <AreaQuiverSelector
          id="quiver"
          state={quiver}
          onUpdate={handleQuiverUpdate}
          dataset={dataset0}
          title={t("Arrows")}
        >
          {t("arrows_help")}
        </AreaQuiverSelector>

        {/* Contour Selector drop down menu */}
        <ContourSelector
          id="contour"
          state={contour}
          onUpdate={handleContourUpdate}
          dataset={dataset0}
          title={t("Additional Contours")}
        >
          {t("contour_help")}
        </ContourSelector>

        <Accordion>
          <Accordion.Header>{t("Plot Options")}</Accordion.Header>
          <Accordion.Body>{plotOptions}</Accordion.Body>
        </Accordion>
      </Card.Body>
    </Card>
  );

  const subsetPanel = (
    <SubsetPanel
      id="SubsetPanel"
      dataset={dataset0}
      area={feature.geometry.coordinates}
    />
  );

  const datasetCard = (
    <Card id="left_map" variant="primary">
      <Card.Header>
        {compareDatasets ? t("Left Map (Anchor)") : t("Main Map")}
      </Card.Header>
      <Card.Body className="global-settings-card">
        <DatasetPanel
          id="area-window-dataset0-panel"
          onUpdate={updateDataset0}
          showQuiverSelector={false}
          showVariableRange={false}
          mapSettings={mapSettings}
          mountedDataset={dataset0}
        />
        {!compareDatasets && (
          <ComboBox
            key="leftColormap"
            id="leftColormap"
            selected={leftColormap}
            placeholder="default"
            onChange={(_, value) => setLeftColormap(value)}
            options={colormaps.data}
            label={t("Colourmap")}
          >
            {t("colourmap_help")}
            <img src="/api/v2.0/plot/colormaps.png/" alt="" />
          </ComboBox>
        )}
      </Card.Body>
    </Card>
  );

  const compareDatasetCard = compareDatasets && (
    <Card id="right_map" variant="primary">
      <Card.Header>{t("Right Map")}</Card.Header>
      <Card.Body className="global-settings-card">
        <DatasetPanel
          id="area-window-dataset1-panel"
          onUpdate={updateDataset1}
          showQuiverSelector={false}
          showVariableRange={false}
          mapSettings={mapSettings}
          mountedDataset={dataset1}
        />
      </Card.Body>
    </Card>
  );

  // Build plot query for Tab 1
  let content = null;
  if (currentTab === 1) {
    const area =
      typeof feature.geometry.coordinates[0] === "string"
        ? [feature.geometry.coordinates[0]]
        : [
            {
              polygons: [feature.geometry.coordinates],
              innerrings: [],
              name: "",
            },
          ];

    const plotQuery = {
      dataset: dataset0.id,
      scale: scale.toString(),
      name: names[0],
      plotTitle: plotTitle,
      colormap: compareDatasets
        ? diffColormap.toString()
        : leftColormap.toString(),
      time: dataset0.time.id,
      area,
      depth: dataset0.depth,
      bathymetry: bathymetry,
      quiver,
      contour,
      showarea: showArea,
      variable: dataset0.variable.id,
      projection: mapSettings.projection,
      interp: mapSettings.interpType,
      radius: mapSettings.interpRadius,
      neighbours: mapSettings.interpNeighbours,
      ...(compareDatasets &&
        dataset1.time.id > 0 && {
          compare_to: {
            dataset: dataset1.id,
            variable: dataset1.variable.id,
            time: dataset1.time.id,
            depth: dataset1.depth,
            scale: "auto",
            scale_diff: scale?.toString(),
            colormap_diff: diffColormap.toString(),
          },
        }),
    };

    const permlink_subquery = {
      currentTab,
      scale,
      autoScale,
      scale_diff: scale.toString(),
      leftColormap: leftColormap.toString(),
      colormap_diff: diffColormap.toString(),
      size: plotSize,
      dpi: plotDpi,
      plotTitle,
      showarea: showArea,
      bathymetry,
      quiver,
      contour,
    };

    content = (
      <PlotImage
        plotType="map"
        query={plotQuery}
        permlink_subquery={permlink_subquery}
        featureId={feature.id}
        action={action}
        size={plotSize}
        dpi={plotDpi}
      />
    );
  }

  return (
    <div className="AreaWindow Window">
      <Nav variant="tabs" activeKey={currentTab} onSelect={setCurrentTab}>
        <Nav.Item>
          <Nav.Link eventKey={1} disabled>
            {t("Map")}
          </Nav.Link>
        </Nav.Item>
      </Nav>
      <Row className="plot-window-container">
        <Col className="settings-col" lg={2}>
          {mapSettingsCard}
          {subsetPanel}
        </Col>
        <Col className="plot-col" lg={8}>
          {content}
        </Col>
        <Col className="settings-col" lg={2}>
          {datasetCard}
          {compareDatasetCard}
        </Col>
      </Row>
    </div>
  );
}

AreaWindow.propTypes = {
  feature: PropTypes.object.isRequired,
  generatePermLink: PropTypes.func,
  dataset1: PropTypes.object.isRequired,
  compareDatasets: PropTypes.bool,
  variable: PropTypes.string,
  projection: PropTypes.string,
  dataset0: PropTypes.object.isRequired,
  name: PropTypes.string,
  onUpdate: PropTypes.func,
  init: PropTypes.object,
  action: PropTypes.func,
  showHelp: PropTypes.func,
  swapViews: PropTypes.func,
  setCompareDatasets: PropTypes.func.isRequired,
  updateDataset0: PropTypes.func.isRequired,
  updateDataset1: PropTypes.func.isRequired,
  mapSettings: PropTypes.object.isRequired,
};
