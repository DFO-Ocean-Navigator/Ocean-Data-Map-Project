import React, { useContext } from "react";
import { Button } from "react-bootstrap";

import { useTranslation } from "react-i18next";

import { MapFeaturesContext, MapToolsContext } from "../contexts/MapContext";

export default function ObservationTools({ updateUI, setObservationArea }) {
  const { setObsDrawActive, setObsDrawType } = useContext(MapToolsContext);

  const { loadMapFeatures } = useContext(MapFeaturesContext);

  const { t } = useTranslation();

  const observationSelect = (selection) => {
    let type = selection["type"];
    delete selection["type"];
    let result = Object.keys(selection)
      .map(function (key) {
        return `${key}=${selection[key]}`;
      })
      .join(";");
    if (type == "track") {
      loadMapFeatures("observation_tracks", result);
    } else {
      loadMapFeatures("observation_points", result);
    }
  };

  const handleClose = () => {
    setObservationArea([])
    updateUI({ showDrawingTools: false, showObservationTools: false });
  };

  const handleAll = () => {
    setObservationArea([])
    updateUI({ modalType: "observationSelect", showModal: true });
  };

  const handlePoint = () => {
    setObsDrawType("Point");
    setObsDrawActive(true);
  };

  const handleArea = () => {
    setObsDrawType("Polygon");
    setObsDrawActive(true);
  };

  const handleDrifters = () => {
    let today = new Date();
    let start = new Date(new Date().setDate(today.getDate() - 30));
    observationSelect({
      start_date: start.toISOString().slice(0, 10),
      end_date: new Date().toISOString().slice(0, 10),
      type: "track",
      quantum: "day",
      platform_type: ["drifter"],
    });
  };

  const handleClass4 = () => {
    updateUI({ modalType: "class4Selector", showModal: true });
  };

  return (
    <div className={"obs-tools"}>
      <Button className="plot-button" onClick={handleAll}>
        {t("All")}
      </Button>
      <Button className="plot-button" onClick={handleArea}>
        {t("Select Area")}
      </Button>
      <Button className="plot-button" onClick={handlePoint}>
        {t("Select point")}
      </Button>
      {/* <Button className="plot-button" onClick={handleDrifters}>
        {t("Show Active Drifters")}
      </Button> */}
      <Button className="plot-button" onClick={handleClass4}>
        {t("Class4")}
      </Button>
      <Button className="close-button" onClick={handleClose}>
        {t("Close")}
      </Button>
    </div>
  );
}
