import React, { useContext, useEffect, useRef, useState } from "react";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import ReactGA from "react-ga";
import { isMobile } from "react-device-detect";
import { useTranslation } from "react-i18next";

import { DATASET_DEFAULTS } from "./Defaults.js";
import MapContainer from "./Map/MapContainer.jsx";
import MapInputs from "./MapInputs.jsx";
import MapTools from "./MapTools.jsx";
import ScaleViewer from "./ScaleViewer.jsx";
import ActivePlotsContainer from "./plot-components/ActivePlotsContainer.jsx";
import MinimizedPlotBar from "./plot-components/MinimizedPlotBar.jsx";
import PredefinedFeaturesWindow from "./PredefinedFeaturesWindow.jsx";
import ModifyFeaturesWindow from "./ModifyFeaturesWindow/ModifyFeaturesWindow.jsx";
import AnnotationButton from "./AnnotationButton.jsx";
import AnnotationTextWindow from "./AnnotationTextWindow.jsx";
import ObservationSelector from "./ObservationSelector.jsx";
import SettingsWindow from "./SettingsWindow.jsx";
import InfoHelpWindow from "./InfoHelpWindow.jsx";
import Class4Selector from "./Class4Selector.jsx";
import Permalink from "./Permalink.jsx";
import ToggleLanguage from "./ToggleLanguage.jsx";
import LinkButton from "./LinkButton.jsx";
import BugReportButton from "./BugReportButton.jsx";
import ReportWindow from "./Reportwindow.jsx";
import HideOverlaysToggle from "./HideOverlaysButton.jsx";
import {
  MapInstancesContext,
  MapSettingsContext,
  MapFeaturesContext,
} from "../contexts/MapContext.jsx";

export default function OceanNavigator({}) {
  const mapRef = useRef();
  const [dataset0, setDataset0] = useState(DATASET_DEFAULTS);
  const [dataset1, setDataset1] = useState(DATASET_DEFAULTS);
  const [compareDatasets, setCompareDatasets] = useState(false);
  const [uiSettings, setUiSettings] = useState({
    showModal: false,
    modalType: "",
    showDrawingTools: false,
    showObservationTools: false,
  });
  const [class4Type, setClass4Type] = useState("ocean_predict");
  const [observationArea, setObservationArea] = useState([]);
  const [observationQuery, setObservationQuery] = useState({});
  const [subquery, setSubquery] = useState();
  const [showPermalink, setShowPermalink] = useState(false);
  const [showMobile, setShowMobile] = useState(isMobile);
  const [showOverlays, setShowOverlays] = useState(true);

  const { t } = useTranslation();

  const { view, initMap } = useContext(MapInstancesContext);
  const { mapSettings } = useContext(MapSettingsContext);
  const { getMapFeatures, plotFeatures } = useContext(MapFeaturesContext);

  useEffect(() => {
    ReactGA.ga("send", "pageview");
    if (window.location.search.length > 0) {
      try {
        const query = JSON.parse(
          decodeURIComponent(window.location.search.replace("?query=", "")),
        );

        initMap(query);

        for (let key in query) {
          switch (key) {
            case "dataset0":
              setDataset0(query.dataset0);
              break;
            case "dataset1":
              setDataset1(query.dataset1);
              setCompareDatasets(query.compareDatasets);
              break;
            case "subquery":
              setSubquery(query.subquery);
              break;
          }
        }
      } catch (err) {
        console.error(err);
      }
    }
  }, []);

  const action = (name, arg, arg2) => {
    switch (name) {
      case "drawObsPoint":
        mapRef.current.drawObsPoint();
        break;
      case "setObsArea":
        if (arg) {
          setObservationArea(arg);
          updateUI({ modalType: "observationSelect", showModal: true });
        }
        break;
      case "setObsQuery":
        if (arg) {
          setObservationQuery(arg);
        }
        break;
      case "toggleCompare":
        setCompareDatasets((prevCompare) => !prevCompare);
        break;
      case "permalink":
        setSubquery(arg);
        setShowPermalink(true);
        break;
    }
  };

  const updateDataset0 = (key, value) => {
    switch (key) {
      case "dataset":
        setDataset0(value);
        break;
      case "variable_scale":
        setDataset0((prev) => ({
          ...prev,
          variable: { ...prev.variable, scale: value },
        }));
        break;
      default:
        setDataset0((prevDataset) => ({
          ...prevDataset,
          [key]: value,
        }));
    }
  };

  const updateDataset1 = (key, value) => {
    switch (key) {
      case "dataset":
        setDataset1(value);
        break;
      case "variable_scale":
        setDataset1((prev) => ({
          ...prev,
          variable: { ...prev.variable, scale: value },
        }));
        break;
      default:
        setDataset1((prevDataset) => ({
          ...prevDataset,
          [key]: value,
        }));
    }
  };

  const updateUI = (newSettings) => {
    setUiSettings((prevUISettings) => ({
      ...prevUISettings,
      ...newSettings,
    }));
  };

  const closeModal = () => {
    setUiSettings((prevUiSettings) => ({
      ...prevUiSettings,
      showModal: false,
      modalType: "",
    }));
  };

  const swapViews = () => {
    const tempDataset = dataset0;
    setDataset0(dataset1);
    setDataset1(tempDataset);
  };

  const updateSubquery = (newQuery) => {
    setSubquery(newQuery);
    setShowPermalink(true);
  };

  const generatePermLink = (permalinkSettings) => {
    let query = {};
    query.subquery = subquery;
    query.modalType = uiSettings.modalType;
    query.showModal = false;
    query.plotFeatures = plotFeatures;

    for (let setting in permalinkSettings) {
      if (permalinkSettings[setting] === true) {
        switch (setting) {
          case "dataset0":
            query.dataset0 = { ...dataset0 };
            break;
          case "dataset1":
            query.dataset1 = { ...dataset1 };
            query.compareDatasets = compareDatasets;
            break;
          case "mapSettings":
            query.mapSettings = { ...mapSettings };
            break;
          case "features":
            query.mapFeatures = getMapFeatures({ formatCoords: false });
            break;
          case "mapView":
            query.mapView = {
              projection: view.getProjection().getCode(),
              center: view.getCenter(),
              zoom: view.getZoom(),
              minZoom: view.getMinZoom(),
              maxZoom: view.getMaxZoom(),
              extent: view.get("extent"),
            };
            break;
        }
      }
    }

    return (
      window.location.origin +
      window.location.pathname +
      `?query=${encodeURIComponent(JSON.stringify(query))}`
    );
  };
  let modalBodyContent = null;
  let modalTitle = "";
  let modalSize = "lg";

  switch (uiSettings.modalType) {
    case "report":
      modalBodyContent = (
        <ReportWindow
          generatePermLink={generatePermLink}
          compareDatasets={compareDatasets}
          updateUI={updateUI}
        />
      );
      modalTitle = t("Report Bug");
      break;

    case "presetFeatures":
      modalBodyContent = <PredefinedFeaturesWindow handleClose={closeModal} />;
      modalTitle = "Preset Features";
      break;
    case "editFeatures":
      modalBodyContent = <ModifyFeaturesWindow handleClose={closeModal} />;
      modalTitle = t("Edit Map Features");
      break;
    case "annotation":
      modalBodyContent = (
        <AnnotationTextWindow mapRef={mapRef} updateUI={updateUI} />
      );
      modalTitle = t("Add Annotation Label");
      modalSize = "md";
      break;
    case "observationSelect":
      modalBodyContent = (
        <ObservationSelector
          area={observationArea}
          action={action}
          handleClose={closeModal}
        />
      );
      modalTitle = "Select Observations";
      break;
    case "class4Selector":
      modalBodyContent = (
        <Class4Selector
          class4Type={class4Type}
          updateClass4Type={setClass4Type}
          handleClose={closeModal}
        />
      );
      modalTitle = "Select Class4";
      modalSize = "sm";
      break;
    case "settings":
      modalBodyContent = <SettingsWindow />;
      modalTitle = t("Settings");
      break;
    case "info-help":
      modalBodyContent = <InfoHelpWindow />;
      modalTitle = t("Info/Help");
      break;
  }

  return (
    <div className="OceanNavigator">
      <div className="top-panel-components">
        <div className="scale-viewer-container">
          <ScaleViewer
            dataset={dataset0}
            mapSettings={mapSettings}
            onUpdate={updateDataset0}
            mapRef={mapRef}
            show={showOverlays}
          />
          {compareDatasets && (
            <ScaleViewer
              dataset={dataset1}
              mapSettings={mapSettings}
              onUpdate={updateDataset1}
              mapRef={mapRef}
              show={showOverlays}
              className="right"
            />
          )}
        </div>
        <MinimizedPlotBar />
        <AnnotationButton
          uiSettings={uiSettings}
          updateUI={updateUI}
          action={action}
        />
        <HideOverlaysToggle
          showOverlays={showOverlays}
          onChange={setShowOverlays}
        />
        <LinkButton action={action} />
        <BugReportButton action={action} updateUI={updateUI} />
        <ToggleLanguage />
      </div>
      <MapContainer
        dataset0={dataset0}
        dataset1={dataset1}
        compareDatasets={compareDatasets}
      />
      <MapInputs
        dataset0={dataset0}
        dataset1={dataset1}
        updateDataset0={updateDataset0}
        updateDataset1={updateDataset1}
        uiSettings={uiSettings}
        updateUI={updateUI}
        compareDatasets={compareDatasets}
        action={action}
        toggleCompare={() => setCompareDatasets((prevCompare) => !prevCompare)}
        showCompare={true}
        show={showOverlays}
      />
      <MapTools
        uiSettings={uiSettings}
        updateUI={updateUI}
        show={showOverlays}
      />
      <ActivePlotsContainer
        dataset0={dataset0}
        dataset1={dataset1}
        mapSettings={mapSettings}
        updateDataset0={updateDataset0}
        updateDataset1={updateDataset1}
        subquery={subquery}
        updateSubquery={updateSubquery}
        compareDatasets={compareDatasets}
        setCompareDatasets={setCompareDatasets}
        observationQuery={observationQuery}
        class4Type={class4Type}
        swapViews={swapViews}
      />
      <Modal
        show={uiSettings.showModal}
        onHide={closeModal}
        dialogClassName="full-screen-modal"
        size={modalSize}
      >
        <Modal.Header closeButton closeVariant="white" closeLabel={t("Close")}>
          <Modal.Title>{modalTitle}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{modalBodyContent}</Modal.Body>
        <Modal.Footer>
          <Button onClick={closeModal}>{t("Close")}</Button>
        </Modal.Footer>
      </Modal>
      <Modal
        show={showPermalink}
        onHide={() => setShowPermalink(false)}
        dialogClassName="permalink-modal"
        backdrop={true}
      >
        <Modal.Header closeButton closeVariant="white" closeLabel={t("Close")}>
          <Modal.Title>{t("Share Link")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Permalink
            modalType={uiSettings.modalType}
            compareDatasets={compareDatasets}
            generatePermLink={generatePermLink}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button onClick={() => setShowPermalink(false)}>{t("Close")}</Button>
        </Modal.Footer>
      </Modal>
      <Modal show={showMobile} onHide={() => setShowMobile(false)}>
        <Modal.Header
          style={{ backgroundColor: "red" }}
          closeButton
          closeVariant="white"
          closeLabel={t("Close")}
        >
          <Modal.Title style={{ fontSize: "1.25rem" }}>
            {t("Mobile Device Warning")}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {t(
            "This application has not be optimized for mobile devices. Please consider using a computer.",
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
}
