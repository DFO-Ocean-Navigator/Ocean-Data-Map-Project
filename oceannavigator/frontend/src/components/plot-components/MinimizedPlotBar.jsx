import React, { useContext } from "react";
import Button from "react-bootstrap/Button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark, faExpand } from "@fortawesome/free-solid-svg-icons";

import { generatePlotTitle } from "../../utils/featureUtils.js";
import { MapFeaturesContext } from "../../contexts/MapContext";

const MinimizedPlotBar = ({}) => {
  const { plotFeatures, setPlotFeatures } = useContext(MapFeaturesContext);

  const handleRestore = (plotFeature) => {
    setPlotFeatures((prevPlotFeatures) =>
      prevPlotFeatures.map((prevPlotFeature) =>
        prevPlotFeature.id === plotFeature.id
          ? { ...prevPlotFeature, active: true }
          : { ...prevPlotFeature, active: false },
      ),
    );
  };

  const handleClose = (plotFeature) => {
    setPlotFeatures((prevPlotFeatures) =>
      prevPlotFeatures.filter((p) => p.id !== plotFeature.id),
    );
  };

  let plotTabs = plotFeatures.map((plotFeature) => {
    let active = plotFeature.active ? "active" : "minimized";
    let title = generatePlotTitle(plotFeature);
    return (
      <div key={plotFeature.id} className={`plot-tab ${active}`}>
        <div className="plot-tab-content">
          <span
            className={`plot-title ${active}`}
            onClick={() => handleRestore(plotFeature)}
            style={{ cursor: "pointer" }}
            title="Click to restore"
          >
            {title}
          </span>
          <div className={`plot-actions ${active}`}>
            <Button
              size="sm"
              onClick={() => handleRestore(plotFeature)}
              title="Restore"
              disabled={plotFeature.active}
            >
              <FontAwesomeIcon icon={faExpand} />
            </Button>
            <Button
              size="sm"
              onClick={() => handleClose(plotFeature)}
              title="Close"
            >
              <FontAwesomeIcon icon={faXmark} />
            </Button>
          </div>
        </div>
      </div>
    );
  });

  return plotFeatures.length > 0 ? (
    <div className="minimized-plot-bar">{plotTabs}</div>
  ) : null;
};

export default MinimizedPlotBar;
