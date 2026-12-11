import { useEffect, useRef } from "react";
import Select from "ol/interaction/Select.js";
import { pointerMove } from "ol/events/condition";

import { getHoverFeatureStyle } from "../../../utils/featureUtils";

export function HoverSelect({ map, projection }) {
  const hoverSelectRef = useRef(null);

  useEffect(() => {
    if (!map) return;

    const hoverSelect = new Select({
      condition: pointerMove,
      layers: (layer) => layer.get("name") === "feature-layer",
      filter: (feature) =>
        feature.get("class") !== "class4" &&
        feature.get("class") !== "observation",
      style: (feature, _) => {
        return getHoverFeatureStyle(feature, projection);
      },
    });

    hoverSelect.set("id", "hover-select");
    hoverSelectRef.current = hoverSelect;

    const hasSelect = map.getInteractions().getArray().includes(hoverSelect);
    if (!hasSelect) map.addInteraction(hoverSelect);

    return () => {
      map.removeInteraction(hoverSelect);
    };
  }, [map, projection]);

  return null;
}
