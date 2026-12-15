import { useContext, useEffect, useRef } from "react";
import Draw from "ol/interaction/Draw";
import Feature from "ol/Feature.js";
import { circular } from "ol/geom/Polygon.js";
import { transform } from "ol/proj";

import { MapToolsContext } from "../../../contexts/MapContext";

export function DrawObs({ map, source, updateUI, setObservationArea, projection }) {
  const { obsDrawActive, setObsDrawActive, obsDrawType, obsDrawRadius } =
    useContext(MapToolsContext);
  const drawRef = useRef();

  useEffect(() => {
    if (!map) return;

    drawRef.current = new Draw({
      source: source,
      type: obsDrawType,
      stopClick: true,
    });

    drawRef.current.on("drawend", function (e) {
      if (obsDrawType == "Point") {
        const lonlat = transform(
          e.feature.getGeometry().getCoordinates(),
          projection,
          "EPSG:4326",
        );

        source.clear();

        const centerLonLat = lonlat;
        const radiusInMeters = obsDrawRadius * 1000;
        const numberOfVertices = 64;

        const geodesicCircle = circular(
          centerLonLat,
          radiusInMeters,
          numberOfVertices,
        ).transform("EPSG:4326", map.getView().getProjection());

        const circleFeature = new Feature({
          geometry: geodesicCircle,
        });

        source.addFeature(circleFeature);

        setObservationArea([[lonlat[1], lonlat[0]]]);
      } else if (obsDrawType == "Polygon") {
        const points = e.feature
          .getGeometry()
          .getCoordinates()[0]
          .map(function (c) {
            const lonlat = transform(c, projection, "EPSG:4326");
            return [lonlat[1], lonlat[0]];
          });
        // Send area to Observation Selector
        setObservationArea(points);
        map.removeInteraction(drawRef.current);
        setTimeout(function () {
          source.clear();
        }, 251);
      }

      setObsDrawActive(false);
      map.removeInteraction(drawRef.current);
      updateUI({ modalType: "observationSelect", showModal: true })
    });

    const hasDraw = map.getInteractions().getArray().includes(drawRef.current);
    if (!hasDraw) map.addInteraction(drawRef.current);

    return () => {
      map.removeInteraction(drawRef.current);
    };
  }, [map, source, obsDrawType]);

  useEffect(() => {
    const draw = drawRef.current;
    if (!draw) return;

    draw.setActive(obsDrawActive);
  }, [drawRef.current, obsDrawActive]);

  return null;
}
