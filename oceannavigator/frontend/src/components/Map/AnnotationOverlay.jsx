import Overlay from "ol/Overlay.js";
import { createPlotData } from "./utils";
import { getArea } from "ol/sphere";

export class AnnotationOverlay extends Overlay {
  constructor({
    text,
    position,
    type = "point",
    feature = null,
    projection = null,
    lineDistance = null,
    polygonArea = null,
    id = null,
    linkedOverlay = null,
    removeFeatures = null,
  }) {
    if (type === "lineString" && feature) {
      position = feature.getGeometry().getCoordinateAt(0.5);
      const meters = createPlotData([feature], projection).distance;
      lineDistance = `Distance: ${(meters / 1000).toFixed(2)} km`;
    }

    if (type === "Polygon" && feature) {
      position = feature.getGeometry().getInteriorPoint().getCoordinates();
      const area = (
        getArea(feature.getGeometry(), { projection }) / 1_000_000
      ).toFixed(2);
      polygonArea = `Area: ${area} km²`;
    }
    const element = document.createElement("div");
    element.className = "annotation-container";
    element.innerHTML = `
      <div class="annotation-box">
        <button class="annotation-close">×</button>
        <div class="annotation-text">${text}</div>
         ${type === "lineString" ? `<div class="annotation-text">${lineDistance}</div>` : ""}
         ${type === "Polygon" ? `<div class="annotation-text">${polygonArea}</div>` : ""}
        <div class="annotation-arrow arrow-0"></div>
      </div>
    `;

    super({
      id:
        id || `annotation_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      element,
      position,
      positioning: "bottom-center",
      offset: [0, -10],
    });

    this.text = text;
    this.linkedOverlay = linkedOverlay;
    this.arrowDirection = 0;
    this.lineDistance = lineDistance;
    this.polygonArea = polygonArea;
    this.removeFeatures = removeFeatures;
    this.type = type;

    // Cache DOM elements
    this.box = element.querySelector(".annotation-box");
    this.arrow = element.querySelector(".annotation-arrow");
    this.closeBtn = element.querySelector(".annotation-close");

    // Single event listener
    this.handleEvents = this.handleEvents.bind(this);

    if (type === "point")
      element.addEventListener("mousedown", this.handleEvents);
      element.addEventListener("click", this.handleEvents);
  }

  handleEvents(e) {
    const { type, target, clientX, clientY } = e;

    if (target === this.closeBtn) {
      if (type === "click") this.delete();
      return;
    }

    if (type === "click" && !this.isDragging && this.type === "point") {
      this.rotateArrow();
    } else if (type === "mousedown") {
      this.startDrag(e);
    }
  }

  rotateArrow() {
    this.arrowDirection = (this.arrowDirection + 1) % 4;
    this.updateArrow(this.arrow, this.arrowDirection);

    if (this.linkedOverlay?.getElement) {
      this.linkedOverlay.arrowDirection = this.arrowDirection;
      this.updateArrow(
        this.linkedOverlay.getElement().querySelector(".annotation-arrow"),
        this.arrowDirection,
      );
    }
  }

  updateArrow(arrow, direction) {
    if (arrow) arrow.className = `annotation-arrow arrow-${direction}`;
  }

  startDrag({ clientX, clientY }) {
    let start = [clientX, clientY];
    this.isDragging = false;
    this.getElement().style.cursor = "move";

    const handleMove = (e) => {
      const [dx, dy] = [e.clientX - start[0], e.clientY - start[1]];

      if (!this.isDragging && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        this.isDragging = true;
      }

      if (this.isDragging) {
        const map = this.getMap();
        const pixel = map.getPixelFromCoordinate(this.getPosition());
        const newPos = map.getCoordinateFromPixel([
          pixel[0] + dx,
          pixel[1] + dy,
        ]);

        this.setPosition(newPos);
        this.linkedOverlay?.setPosition(newPos);
      }

      start = [e.clientX, e.clientY];
    };

    const handleUp = () => {
      this.getElement().style.cursor = "";
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      setTimeout(() => (this.isDragging = false), 10);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  }

  linkOverlay(map) {
    this.linkedOverlay = new AnnotationOverlay({
      type: this.type,
      text: this.text,
      position: this.getPosition(),
      lineDistance: this.lineDistance,
      polygonArea: this.polygonArea,
      id: this.getId(),
      linkedOverlay: this,
      removeFeatures: this.removeFeatures,
    });
    this.linkedOverlay.arrowDirection = this.arrowDirection;
    this.updateArrow(
      this.linkedOverlay.getElement().querySelector(".annotation-arrow"),
      this.arrowDirection,
    );
    map.addOverlay(this.linkedOverlay);
  }

  unlinkOverlay() {
    if (this.linkedOverlay) {
      this.linkedOverlay.getMap()?.removeOverlay(this.linkedOverlay);
      this.linkedOverlay = null;
    }
  }

  delete() {
    const map = this.getMap();
    if (map) {
      map.removeOverlay(this);
      this.removeFeatures([this.id]);
    }
    if (this.linkedOverlay) {
      this.linkedOverlay.getMap()?.removeOverlay(this.linkedOverlay);
      this.linkedOverlay.getMap()?.removeFeatures([this.linkedOverlay.id]);
    }

    this.cleanup();
  }

  cleanup() {
    this.getElement().removeEventListener("mousedown", this.handleEvents);
    this.getElement().removeEventListener("click", this.handleEvents);
    this.getElement().remove();
  }
}
