import React, { useContext, useState } from "react";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import { useTranslation } from "react-i18next";

import { AnnotationOverlay } from "./Map/AnnotationOverlay.jsx";
import { MapInstancesContext } from "../contexts/MapContext.jsx";

export default function AnnotationTextWindow(props) {
  const { map0, map1 } = useContext(MapInstancesContext);
  const [inputText, setInputText] = useState("");

  const { t } = useTranslation();

  const mapAnnotationOverlays = (map) => {
    return map
      .getOverlays()
      .getArray()
      .filter((overlay) => {
        const id = String(overlay.getId() ?? "");
        return id.startsWith("annotation_");
      });
  };

  const addAnnotationLabel = (text) => {
    const coord = map0.getView().getCenter();
    let overlay = new AnnotationOverlay(text, coord);
    map0.addOverlay(overlay);

    if (props.compareDatasets && map1) {
      overlay.linkOverlay(map1);
    }
  };

  const undoAnnotationLabel = () => {
    const annotationOverlays = mapAnnotationOverlays(map0);

    if (annotationOverlays.length > 0) {
      const lastOverlay = annotationOverlays[annotationOverlays.length - 1];

      if (map0) {
        map0.removeOverlay(lastOverlay);
      }

      if (lastOverlay.linkedOverlay && map1) {
        map1.removeOverlay(lastOverlay.linkedOverlay);
      }
    }
  };

  const clearAnnotationLabels = () => {
    const annotationOverlays = mapAnnotationOverlays(map0);

    annotationOverlays.forEach((overlay) => {
      if (map0) {
        map0.removeOverlay(overlay);
      }
      if (overlay.linkedOverlay && map1) {
        map1.removeOverlay(overlay.linkedOverlay);
      }
    });
  };

  const onSubmit = () => {
    addAnnotationLabel(inputText.trim());
    props.updateUI({ modalType: "", showModal: false });
  };

  const onUndo = () => {
    undoAnnotationLabel();
  };

  const onClear = () => {
    clearAnnotationLabels();
  };

  return (
    <div className="annotation-text-window">
      <Form.Label>Annotation Text</Form.Label>
      <Form.Control
        type="text"
        value={inputText}
        onChange={(e) => setInputText(e.target.value)}
        placeholder="Enter annotation text..."
        autoFocus
      />
      <div className="controls mt-3">
        <Button
          onClick={onSubmit}
          disabled={!inputText.trim()}
          variant="primary"
          className="me-2"
        >
          {t("Add")}
        </Button>
        <Button onClick={onUndo} variant="secondary" className="me-2">
          {t("Undo")}
        </Button>
        <Button onClick={onClear} variant="outline-danger">
          {t("Clear")}
        </Button>
      </div>
    </div>
  );
}
