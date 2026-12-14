import { useContext, useEffect, useRef } from "react";
import Draw from "ol/interaction/Draw";
import { transform } from "ol/proj";

import { MapToolsContext } from "../../../contexts/MapContext";

export function DrawObs({ map, source, projection}) {
  const { obsDrawActive, obsDrawType } = useContext(MapToolsContext);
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
        // Disable zooming when drawing
        const lonlat = transform(
          e.feature.getGeometry().getCoordinates(),
          projection,
          "EPSG:4326",
        );

        // Send area to Observation Selector
        source.clear();
        action("setObsArea", [[lonlat[1], lonlat[0]]]);
      } else if (obsDrawType == "Polygon") {
        const points = e.feature
          .getGeometry()
          .getCoordinates()[0]
          .map(function (c) {
            const lonlat = transform(c, projection, "EPSG:4326");
            return [lonlat[1], lonlat[0]];
          });
        // Send area to Observation Selector
        action("setObsArea", points);
        map.removeInteraction(drawRef.current);
        setTimeout(function () {
          source.clear();
        }, 251);
      }

      map.removeInteraction(drawRef.current);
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
