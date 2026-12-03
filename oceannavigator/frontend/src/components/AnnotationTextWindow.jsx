import React, { useEffect, useState } from "react";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import { useTranslation } from "react-i18next";

export default function AnnotationTextWindow(props) {
  const [inputText, setInputText] = useState("");
  const [distanceMode, setDistanceMode] = useState(false);
  const [areaMode, setAreaMode] = useState(false);

  const { t, i18n } = useTranslation();

  const onSubmit = () => {
    const text = inputText.trim();
    distanceMode
      ? props.mapRef.current.startDistanceDraw(text)
      : props.mapRef.current.addAnnotationLabel(text);
    if(areaMode)props.mapRef.current.startAreaDraw(text);
    props.updateUI({ modalType: "", showModal: false });
  };

  const onUndo = () => {
    props.mapRef.current.undoAnnotationLabel();
  };

  const onClear = () => {
    props.mapRef.current.clearAnnotationLabels();
  };

  useEffect(() => {
    if (!distanceMode) props.mapRef.current.stopFeatureDraw();
  }, [distanceMode]);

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
          disabled={!distanceMode && !areaMode && !inputText.trim()}
          variant="primary"
          className="me-2"
        >
          {t("Add")}
        </Button>
        <Button onClick={onUndo} variant="secondary" className="me-2">
          {t("Undo")}
        </Button>
        <Button
          onClick={() => setDistanceMode(!distanceMode)}
          variant={distanceMode ? "primary" : "secondary"}
          className="me-2"
        >
          {distanceMode ? t("Distance") : t("Point")}
        </Button>
        <Button
          onClick={() => setAreaMode(!areaMode)}
          variant= "secondary"
          className="me-2"
        >
          {t("Area")}
        </Button>
        <Button onClick={onClear} variant="outline-danger">
          {t("Clear")}
        </Button>
      </div>
    </div>
  );
}
