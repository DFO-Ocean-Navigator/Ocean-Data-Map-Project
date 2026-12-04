import { useEffect, useRef } from "react";
import { Style, Circle, Stroke, Fill } from "ol/style";
import Select from "ol/interaction/Select.js";
import { pointerMove } from "ol/events/condition";

import { featureTextStyle } from "../../../utils/featureUtils";

export function HoverSelect({ map, source, projection }) {
  const hoverSelectRef = useRef(null);

  useEffect(() => {
    if (!map || !source) return;

    if (!hoverSelectRef.current) {
      hoverSelectRef.current = new Select({
        condition: pointerMove,
        layers: [source],
        filter: (feature) =>
          feature.get("type") !== "class4" &&
          feature.get("class") !== "observation",
        style: (feature, _) => {
          const select = map
            .getInteractions()
            .getArray()
            .find((interaction) => interaction.get("id") === "select-features");

          if (!select) return;

          const isSelected = select.getFeatures().getArray().includes(feature);

          const fillColor = isSelected ? "#0099ff" : "#ff0000";

          if (feature.getGeometry()?.getType() === "Point") {
            return new Style({
              stroke: new Stroke({ color: "#ffffff88", width: 16 }),
              image: new Circle({
                radius: 6,
                fill: new Fill({ color: fillColor }),
                stroke: new Stroke({ color: "#ffffffff", width: 3 }),
              }),
            });
          }

          let hoverStyles = [
            new Style({
              stroke: new Stroke({ color: "#ffffff22", width: 16 }),
            }),
            new Style({
              stroke: new Stroke({ color: "#ffffff88", width: 12 }),
            }),
            new Style({
              stroke: new Stroke({ color: "#ffffffff", width: 8 }),
            }),
            new Style({
              stroke: new Stroke({ color: fillColor, width: 4 }),
            }),
          ];

          const textStyle = featureTextStyle(
            feature,
            "#000",
            "#ffffff",
            projection,
          );

          if (textStyle) hoverStyles.push(textStyle);

          return hoverStyles;
        },
      });
    }

    const hoverSelect = hoverSelectRef.current;
    hoverSelect.set("id", "hover-select");

    const hasSelect = map.getInteractions().getArray().includes(hoverSelect);
    if (!hasSelect) map.addInteraction(hoverSelect);

    return () => {
      map.removeInteraction(hoverSelect);
    };
  }, [map, source, projection]);

  return null;
}
