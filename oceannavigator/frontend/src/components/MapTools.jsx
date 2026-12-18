import React, { useContext } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faDrawPolygon,
  faTableList,
  faGear,
  faKeyboard,
  faSatelliteDish,
  faInfo,
  faRotateLeft,
  faChartLine,
} from "@fortawesome/free-solid-svg-icons";

import Button from "react-bootstrap/Button";
import OverlayTrigger from "react-bootstrap/OverlayTrigger";
import Tooltip from "react-bootstrap/Tooltip";
import Fade from "react-bootstrap/Fade";
import { useTranslation } from "react-i18next";

import { MapToolsContext, MapFeaturesContext } from "../contexts/MapContext";

export default function MapTools({ uiSettings, updateUI, show }) {
  const { setDrawActive } = useContext(MapToolsContext);
  const { addPlotFeatures, removeMapFeatures } = useContext(MapFeaturesContext);
  const { t } = useTranslation();

  const handleDrawing = () => {
    if (!uiSettings.showDrawingTools) {
      updateUI({
        showAnnotationTools: false,
        showDrawingTools: true,
        showObservationTools: false,
      });
      setDrawActive(true);
    } else {
      updateUI({
        showAnnotationTools: false,
        showDrawingTools: false,
        showObservationTools: false,
      });
      setDrawActive(false);
    }
  };

  const handleObservations = () => {
    if (!uiSettings.showObservationTools) {
      updateUI({
        showAnnotationTools: false,
        showDrawingTools: false,
        showObservationTools: true,
      });
    } else {
      updateUI({
        showAnnotationTools: false,
        showDrawingTools: false,
        showObservationTools: false,
      });
    }
  };

  const handleShowModal = (type) => {
    updateUI({ modalType: type, showModal: true });
  };

  return (
    <Fade in={show}>
      <div className="MapTools">
        <OverlayTrigger
          key="draw-overlay"
          placement="left"
          overlay={
            <Tooltip id={"draw-tooltip"}>{t("Draw Map Features")}</Tooltip>
          }
        >
          <Button
            key="draw-button"
            className="tool-button"
            onClick={handleDrawing}
          >
            <FontAwesomeIcon icon={faDrawPolygon} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="enter-overlay"
          placement="left"
          overlay={
            <Tooltip id={"enter-tooltip"}>{t("Edit Map Features")}</Tooltip>
          }
        >
          <Button
            key="enter-button"
            className="tool-button"
            onClick={() => handleShowModal("editFeatures")}
          >
            <FontAwesomeIcon icon={faKeyboard} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="preset-overlay"
          placement="left"
          overlay={
            <Tooltip id={"preset-tooltip"}>{t("Preset Features")}</Tooltip>
          }
        >
          <Button
            key="preset-button"
            className="tool-button"
            onClick={() => handleShowModal("presetFeatures")}
          >
            <FontAwesomeIcon icon={faTableList} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="obs-overlay"
          placement="left"
          overlay={<Tooltip id={"obs-tooltip"}>{t("Observations")}</Tooltip>}
        >
          <Button
            key="obs-button"
            className="tool-button"
            onClick={handleObservations}
          >
            <FontAwesomeIcon icon={faSatelliteDish} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="plot-overlay"
          placement="left"
          overlay={<Tooltip id={"plot-tooltip"}>{t("Plot")}</Tooltip>}
        >
          <Button
            key="plot-button"
            className="tool-button"
            onClick={() => addPlotFeatures()}
          >
            <FontAwesomeIcon icon={faChartLine} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="reset-overlay"
          placement="left"
          overlay={<Tooltip id={"reset-tooltip"}>{t("Reset Map")}</Tooltip>}
        >
          <Button
            key="reset-button"
            className="tool-button"
            onClick={() => removeMapFeatures({})}
          >
            <FontAwesomeIcon icon={faRotateLeft} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="settings-overlay"
          placement="left"
          overlay={<Tooltip id={"settings-tooltip"}>{t("Settings")}</Tooltip>}
        >
          <Button
            key="settings-button"
            className="tool-button"
            onClick={() => handleShowModal("settings")}
          >
            <FontAwesomeIcon icon={faGear} />
          </Button>
        </OverlayTrigger>

        <OverlayTrigger
          key="info-overlay"
          placement="left"
          overlay={<Tooltip id={"info-tooltip"}>{t("Info/Help")}</Tooltip>}
        >
          <Button
            key="info-button"
            className="tool-button"
            onClick={() => handleShowModal("info-help")}
          >
            <FontAwesomeIcon icon={faInfo} />
          </Button>
        </OverlayTrigger>
      </div>
    </Fade>
  );
}
