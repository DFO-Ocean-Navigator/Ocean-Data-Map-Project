import React, { useState } from "react";
import { Accordion, Card, Row, Col, Nav } from "react-bootstrap";
import ComboBox from "../lib/ComboBox.jsx";
import CheckBox from "../lib/CheckBox.jsx";
import ImageSize from "../ImageSize.jsx";
import PlotImage from "./PlotImage.jsx";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";

import {
  useGetClass4Forecasts,
  useGetClass4Models,
} from "../../remote/queries.js";

export default function Class4Window({
  dataset,
  feature,
  class4type,
  init = {},
  updateSubquery,
}) {
  const [forecast, setForecast] = useState(init.forecast || "best");
  const [showmap, setShowmap] = useState(init.showmap || false);
  const [climatology, setClimatology] = useState(init.climatology || false);
  const [error, setError] = useState(init.error || "none");
  const [plotSize, setPlotSize] = useState(init?.size || "10x7");
  const [plotDpi, setPlotDpi] = useState(init?.dpi || 144);
  const [models, setModels] = useState(init.models || []);

  const class4Forecasts = useGetClass4Forecasts(class4type, feature.id);
  const class4Models = useGetClass4Models(class4type, feature.id);

  const { t } = useTranslation();

  const handleErrorUpdate = (_, value) => {
    setError(
      Array.isArray(value)
        ? value[0] || "none"
        : typeof value === "object" && value
          ? value.id || value.value || "none"
          : value || "none",
    );
  };

  const updatePlotSize = (key, value) => {
    if (key === "size") {
      setPlotSize(value);
    } else if (key === "dpi") {
      setPlotDpi(value);
    }
  };

  const plotQuery = {
    class4type,
    dataset,
    forecast: forecast,
    class4id: feature.id,
    showmap,
    climatology,
    error,
    models,
  };

  const permlink_subquery = {
    forecast,
    showmap,
    climatology,
    error,
    size: plotSize,
    dpi: plotDpi,
    models,
  };

  const error_options = [
    { id: "none", value: t("None") },
    { id: "observation", value: t("Value - Observation") },
    { id: "climatology", value: t("Value - Climatology") },
  ];

  return (
    <div className="Class4Window">
      <Nav variant="tabs" activeKey={1}>
        <Nav.Item>
          <Nav.Link eventKey={1} disabled>
            {t("Class4")}
          </Nav.Link>
        </Nav.Item>
      </Nav>
      <Row className="plot-window-container">
        <Col className="settings-col" lg={2}>
          <Card>
            <Card.Header>{t("Class 4 Settings")}</Card.Header>
            <Card.Body>
              <ComboBox
                key="forecast"
                id="forecast"
                selected={forecast}
                options={class4Forecasts.data}
                label={t("Forecast")}
                onChange={(_, value) => setForecast(value)}
              />
              <CheckBox
                id="showmap"
                checked={showmap}
                onUpdate={(_, value) => setShowmap(value)}
                title={t("Show Location")}
              >
                {t("showmap_help")}
              </CheckBox>
              <CheckBox
                id="climatology"
                checked={climatology}
                onUpdate={(_, value) => setClimatology(value)}
                title={t("Show Climatology")}
              >
                {t("climatology_help")}
              </CheckBox>
              <ComboBox
                key="models"
                id="models"
                selected={models}
                onChange={(_, value) => setModels(value)}
                options={class4Models.data}
                label={t("Additional Models")}
                multiple={true}
              />
              <ComboBox
                key="error"
                id="error"
                selected={error}
                options={error_options}
                label={t("Show Error")}
                onChange={handleErrorUpdate}
              />
              <Accordion>
                <Accordion.Header>{t("Plot Options")}</Accordion.Header>
                <Accordion.Body>
                  <ImageSize
                    id="size"
                    onUpdate={updatePlotSize}
                    title={t("Saved Image Size")}
                  />
                </Accordion.Body>
              </Accordion>
            </Card.Body>
          </Card>
        </Col>
        <Col lg={10} className="plot-col">
          <PlotImage
            plotType="class4"
            query={plotQuery}
            permlink_subquery={permlink_subquery}
            featureId={feature.id}
            updateSubquery={updateSubquery}
            size={plotSize}
            dpi={plotDpi}
          />
        </Col>
      </Row>
    </div>
  );
}
//***********************************************************************
Class4Window.propTypes = {
  dataset: PropTypes.string.isRequired,
  class4type: PropTypes.string.isRequired,
  feature: PropTypes.object.isRequired,
  init: PropTypes.object,
  updateSubquery: PropTypes.func,
};
