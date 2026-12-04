import { useEffect, useRef } from "react";
import Select from "ol/interaction/Select.js";

import { getSelectedFeatureStyle } from "../../../utils/featureUtils";

export function SelectFeatures({ map, projection }) {
  const selectRef = useRef(null);

  useEffect(() => {
    if (!map) return;

    const select = new Select({
      layers: (layer) => layer.get("name") === "feature-layer",
      style: (feature, _) => getSelectedFeatureStyle(feature, projection),
    });
    select.set("id", "select-features");
    selectRef.current = select;

    const selectedCollection = select.getFeatures();

    const onSelect = (e) => {
      const currentFeatures = selectedCollection.getArray();
      let nextSelected = e.selected;

      if (
        e.selected.length === 0 ||
        e.selected[0].getGeometry()?.getType() === "Point"
      ) {
        nextSelected = Array.from(
          new Set([...e.selected, ...currentFeatures]),
        ).filter(
          (feature) =>
            feature.getGeometry()?.getType() === "Point" &&
            !e.deselected.some((d) => d.getId() === feature.getId()),
        );
      }

      [...currentFeatures, ...e.deselected].forEach((f) => {
        f.set("selected", false);
      });

      selectedCollection.clear();

      nextSelected.forEach((feature) => {
        feature.set("selected", true);
        selectedCollection.push(feature);
      });
    };

    select.on("select", onSelect);
    map.addInteraction(select);

    return () => {
      select.un("select", onSelect);
      map.removeInteraction(select);
    };
  }, [map, projection]);

  return null;
}
