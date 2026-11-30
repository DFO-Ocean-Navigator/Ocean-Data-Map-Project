import { useEffect, useRef } from "react";
import { Style, Circle, Stroke, Fill } from "ol/style";
import Select from "ol/interaction/Select.js";

import { featureTextStyle } from "../styles";

export function SelectFeatures({ map, projection }) {
  const selectRef = useRef(null);

  useEffect(() => {
    if (!map) return;

    if (!selectRef.current) {
      selectRef.current = new Select({
        style: function (feat, _) {
          const styles = [
            new Style({
              stroke: new Stroke({ color: "#0099ff", width: 4 }),
              image: new Circle({
                radius: 4,
                fill: new Fill({ color: "#0099ff" }),
                stroke: new Stroke({ color: "#ffffff", width: 1 }),
              }),
            }),
          ];
          const textStyle = featureTextStyle(
            feat,
            "#000",
            "#ffffff",
            projection,
          );
          if (textStyle && feat.get("class") !== "class4")
            styles.push(textStyle);

          return styles;
        },
      });
    }

    const select = selectRef.current;
    select.set("id", "select-features");

    select.on("select", (e) => {
      let selected = e.selected;
      let features = select.getFeatures().getArray();

      if (
        e.selected.length === 0 ||
        e.selected[0]?.get("geometryType") === "Point"
      ) {
        selected = Array.from(new Set([...e.selected, ...features])).filter(
          (feature) =>
            feature.get("geometryType") === "Point" &&
            feature.getId() !== e.deselected[0]?.getId(),
        );
      }

      select?.getFeatures().clear();

      for (let feature of selected) {
        select.getFeatures().push(feature);
      }
    });

    const hasSelect = map.getInteractions().getArray().includes(select);
    if (!hasSelect) map.addInteraction(select);

    return () => {
      map.removeInteraction(select);
    };
  }, [map, projection]);

  return null;
}
