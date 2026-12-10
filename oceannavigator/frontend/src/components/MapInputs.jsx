import React, { useContext } from "react";
import Button from "react-bootstrap/Button";
import OverlayTrigger from "react-bootstrap/OverlayTrigger";
import Tooltip from "react-bootstrap/Tooltip";
import Fade from "react-bootstrap/Fade";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEyeSlash } from "@fortawesome/free-solid-svg-icons";

import DatasetPanel from "./DatasetPanel.jsx";
import DrawingTools from "./DrawingTools.jsx";
import ObservationTools from "./ObservationTools.jsx";

import { useTranslation } from "react-i18next";

import { MapSettingsContext } from "../contexts/MapContext.jsx";

export default function MapInputs({
  dataset0,
  dataset1,
  updateDataset0,
  updateDataset1,
  uiSettings,
  updateUI,
  compareDatasets,
  action,
  toggleCompare,
  showCompare,
  show,
}) {
  const { mapSettings, updateMapSettings } = useContext(MapSettingsContext);
  const { t } = useTranslation();

  const drawingTools = uiSettings.showDrawingTools ? (
    <DrawingTools
      uiSettings={uiSettings}
      updateUI={updateUI}
      action={action}
    />
  ) : null;

  const observationTools = uiSettings.showObservationTools ? (
    <ObservationTools
      action={action}
      uiSettings={uiSettings}
      updateUI={updateUI}
    />
  ) : null;

  const hideDataSwitch = showCompare ? (
    <OverlayTrigger
      placement="top"
      overlay={<Tooltip id="tooltip">{t("Hide Data Layer")}</Tooltip>}
    >
      <Button
        className="hide-data-button"
        onClick={() =>
          updateMapSettings("hideDataLayer", !mapSettings.hideDataLayer)
        }
      >
        <FontAwesomeIcon icon={faEyeSlash} size="2xs" />
      </Button>
    </OverlayTrigger>
  ) : null;

  return (
    <Fade in={show}>
      <div className="map-inputs-container">
        {drawingTools}
        {observationTools}
        <div className="dataset-selector-container">
          <div className={"map-inputs"}>
            <DatasetPanel
              key="map-inputs-dataset0-panel"
              id="map-inputs-dataset0-panel"
              mountedDataset={dataset0}
              onUpdate={updateDataset0}
              mapSettings={mapSettings}
              horizontalLayout={true}
              showTimeSlider={!compareDatasets}
              showCompare={showCompare}
              compareDatasets={compareDatasets}
              toggleCompare={toggleCompare}
              datasetSearch={true}
            />
            {showCompare ? hideDataSwitch : null}
          </div>
          {compareDatasets ? (
            <div className={"map-inputs"}>
              <DatasetPanel
                key="map-inputs-dataset1-panel"
                id="map-inputs-dataset1-panel"
                mountedDataset={dataset1}
                onUpdate={updateDataset1}
                mapSettings={mapSettings}
                action={action}
                horizontalLayout={true}
                showTimeSlider={!compareDatasets}
                showSearchBtn={true}
              />
            </div>
          ) : null}
        </div>
      </div>
    </Fade>
  );
}
