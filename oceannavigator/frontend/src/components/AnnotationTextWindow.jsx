import React, { useEffect, useState } from "react";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import { useTranslation } from "react-i18next";

export default function AnnotationTextWindow(props) {
  const [inputText, setInputText] = useState("");
  const [mode, setMode] = useState("point"); // "point", "distance", or "area"

  const { t, i18n } = useTranslation();

  const onSubmit = () => {
    const text = inputText.trim();
    if (mode === "distance") {
      props.mapRef.current.startDistanceDraw(text);
    } else if (mode === "area") {
      props.mapRef.current.startAreaDraw(text);
    } else {
      props.mapRef.current.addAnnotationLabel(text);
    }
    props.updateUI({ modalType: "", showModal: false });
  };

  const onUndo = () => {
    props.mapRef.current.undoAnnotationLabel();
  };

  const onClear = () => {
    props.mapRef.current.clearAnnotationLabels();
  };

  return (
    <div className="annotation-text-window">
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          alignItems: "center",
          textAlign: "center",
          marginBottom: "1rem",
        }}
      >
        <span />
        {["Point Label", "Measure Distance", "Measure Area"].map((type) => (
          <span key={type}>{t(type[0].toUpperCase() + type.slice(1))}</span>
        ))}

        <span style={{ textAlign: "left" }}>Type :</span>
        {["point", "distance", "area"].map((type) => (
          <div key={type}>
            <Form.Check.Input
              type="radio"
              name="annotation-type"
              aria-label={type}
              checked={mode === type}
              onChange={() => setMode(type)}
              style={{ float: "none", margin: 0 }}
            />
          </div>
        ))}
      </div>

      <div className="d-flex align-items-center mt-3">
        <Form.Label className="mb-0 me-2 text-nowrap">
          Annotation Text :
        </Form.Label>
        <Form.Control
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Enter annotation text..."
          autoFocus
        />
      </div>

      <div className="controls mt-3">
        <Button
          onClick={onSubmit}
          disabled={mode === "point" && !inputText.trim()}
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
