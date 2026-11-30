import {
  forwardRef,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Map as OlMap } from "ol";
import { defaults as defaultControls } from "ol/control/defaults.js";
import DoubleClickZoom from "ol/interaction/DoubleClickZoom.js";
import Graticule from "ol/layer/Graticule.js";
import { Stroke } from "ol/style";
import DragBox from "ol/interaction/DragBox.js";
import { platformModifierKeyOnly } from "ol/events/condition";

import { MapInstancesContext } from "../../contexts/MapContext";

import "ol/ol.css";

import HoverPopup from "./HoverPopup.jsx";

const Map = forwardRef(
  (
    { mapId, view, dataset, controls = [], compareDatasets = false, children },
    ref,
  ) => {
    const { map0, setMap0, map1, setMap1 } = useContext(MapInstancesContext);
    const [overlayCoordinates, setOverlayCoordinates] = useState();
    const mapRef = useRef(null);
    const popupElement = useRef(null);
    const hoverTimer = useRef();

    const map = mapId == 0 ? map0 : map1;
    const setMap = mapId == 0 ? setMap0 : setMap1;

    useImperativeHandle(ref, () => map, [map]);

    useEffect(() => {
      if (!mapRef.current) return;

      const mapConfig = {
        target: mapRef.current,
        controls: defaultControls({
          rotate: false,
          zoom: true,
        }).extend([
          new Graticule({
            strokeStyle: new Stroke({
              color: "rgba(128, 128, 128, 0.9)",
              lineDash: [0.5, 4],
            }),
          }),
        ]),
      };
      const olMap = new OlMap(mapConfig);

      olMap.getInteractions().forEach((interaction) => {
        if (interaction instanceof DoubleClickZoom) {
          interaction.setActive(false);
        }
      });

      olMap.on("pointermove", function (e) {
        var pixel = olMap.getEventPixel(e.originalEvent);
        var hit = olMap.hasFeatureAtPixel(pixel);
        olMap.getViewport().style.cursor = hit ? "pointer" : "";
      });

      const dragBox = new DragBox({
        condition: platformModifierKeyOnly,
      });
      olMap.addInteraction(dragBox);

      for (let control of controls) {
        olMap.addControl(control);
      }

      olMap.setView(view);

      olMap.on("pointermove", (e) => {
        clearTimeout(hoverTimer.current);

        let overlay = olMap.getOverlayById("hoverPopup");
        if (overlay) olMap.removeOverlay(overlay);

        setOverlayCoordinates(null);

        if (e.dragging) {
          return;
        }

        hoverTimer.current = setTimeout(() => {
          setOverlayCoordinates(e.coordinate);
        }, 500);
      });

      olMap.getTargetElement().addEventListener("pointerleave", () => {
        clearTimeout(hoverTimer.current);
        hoverTimer.current = setTimeout(() => {
          setOverlayCoordinates(null);
        }, 500);
      });

      setMap(olMap);

      return () => {
        olMap.setTarget(undefined);

        setMap(undefined);
      };
    }, [mapRef]);

    useEffect(() => {
      if (map) map.setView(view);
    }, [map, view]);

    return (
      <>
        <div className="title ol-popup" ref={popupElement} />
        {overlayCoordinates &&
          createPortal(
            <HoverPopup
              map={map}
              dataset={dataset}
              coordinates={overlayCoordinates}
              popupElement={popupElement}
            />,
            popupElement.current,
          )}
        <div ref={mapRef} className={compareDatasets ? "map compare" : "map"}>
          {children}
        </div>
      </>
    );
  },
);

export default Map;
