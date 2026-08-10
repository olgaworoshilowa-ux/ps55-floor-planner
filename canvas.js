const FT_TO_M = 0.3048;
const ROOM_WIDTH_FT = 20;
const ROOM_HEIGHT_FT = 14;
const WALL_THICKNESS = 8;
const PX_PER_FT = 18;

export const canvasSettings = {
  unit: "imperial",
  external: true,
  internal: true,
  objectDistance: true,
  extensionLines: true,
  lineColor: "dark",
  hideObjects: false,
  selectedFurnitureId: null,
  zoom: 1,
  panX: 0,
  panY: 0,
};

const roomOrigin = {
  x: (1200 - ROOM_WIDTH_FT * PX_PER_FT) / 2,
  y: (800 - ROOM_HEIGHT_FT * PX_PER_FT) / 2,
};

function formatLength(feet, unit) {
  if (unit === "metric") {
    const meters = feet * FT_TO_M;
    return `${meters.toFixed(2)} m`;
  }
  const wholeFeet = Math.floor(feet);
  const inches = Math.round((feet - wholeFeet) * 12);
  if (inches === 0) return `${wholeFeet}' 0"`;
  return `${wholeFeet}' ${inches}"`;
}

function dimColor() {
  return canvasSettings.lineColor === "light" ? "#ffffff" : "#1e1e1e";
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function drawRoom(group) {
  group.replaceChildren();
  const w = ROOM_WIDTH_FT * PX_PER_FT;
  const h = ROOM_HEIGHT_FT * PX_PER_FT;
  const { x, y } = roomOrigin;

  const outer = svgEl("rect", {
    x,
    y,
    width: w,
    height: h,
    fill: "#ffffff",
    stroke: "#2a2a2a",
    "stroke-width": WALL_THICKNESS,
  });
  group.appendChild(outer);

  if (!canvasSettings.hideObjects) {
    const sofa = svgEl("rect", {
      x: x + 40,
      y: y + h - 70,
      width: 90,
      height: 36,
      rx: 6,
      fill: "#d8d4cc",
      stroke: "#9a9488",
      "stroke-width": 1.5,
      class: "furniture",
      "data-furniture-id": "sofa-1",
      role: "button",
      tabindex: "0",
      "aria-label": "Sofa",
    });
    if (canvasSettings.selectedFurnitureId === "sofa-1") {
      sofa.classList.add("is-selected");
      sofa.setAttribute("stroke", "#23a63b");
      sofa.setAttribute("stroke-width", "2.5");
    }
    group.appendChild(sofa);
  }
}

function drawDimensionLine(group, x1, y1, x2, y2, label, offset, horizontal) {
  const color = dimColor();
  const showExtensions = canvasSettings.extensionLines;
  const g = svgEl("g", { class: "dim-group" });

  if (showExtensions) {
    if (horizontal) {
      g.appendChild(svgEl("line", { x1, y1: y1 - offset, x2, y2: y1 - offset, stroke: color, "stroke-width": 1 }));
      g.appendChild(svgEl("line", { x1, y1, x2, y2: y1, stroke: color, "stroke-width": 1, "stroke-dasharray": "4 3" }));
      g.appendChild(svgEl("line", { x1, y1: y2, x2, y2: y2, stroke: color, "stroke-width": 1, "stroke-dasharray": "4 3" }));
    } else {
      g.appendChild(svgEl("line", { x1: x1 - offset, y1, x2: x1 - offset, y2, stroke: color, "stroke-width": 1 }));
      g.appendChild(svgEl("line", { x1, y1, x2: x1, y2, stroke: color, "stroke-width": 1, "stroke-dasharray": "4 3" }));
      g.appendChild(svgEl("line", { x1: x2, y1, x2, y2, stroke: color, "stroke-width": 1, "stroke-dasharray": "4 3" }));
    }
  } else {
    if (horizontal) {
      g.appendChild(svgEl("line", { x1, y1: y1 - offset / 2, x2, y2: y1 - offset / 2, stroke: color, "stroke-width": 1.5 }));
    } else {
      g.appendChild(svgEl("line", { x1: x1 - offset / 2, y1, x2: x1 - offset / 2, y2, stroke: color, "stroke-width": 1.5 }));
    }
  }

  const midX = horizontal ? (x1 + x2) / 2 : x1 - offset - 14;
  const midY = horizontal ? y1 - offset - 10 : (y1 + y2) / 2;

  const text = svgEl("text", {
    x: midX,
    y: midY,
    fill: color,
    "font-size": 13,
    "font-family": "SF Pro Display, Segoe UI, sans-serif",
    "text-anchor": "middle",
  });
  text.textContent = label;
  g.appendChild(text);
  group.appendChild(g);
}

function renderExternalDims(group) {
  group.replaceChildren();
  if (!canvasSettings.external) return;

  const w = ROOM_WIDTH_FT * PX_PER_FT;
  const h = ROOM_HEIGHT_FT * PX_PER_FT;
  const { x, y } = roomOrigin;
  const unit = canvasSettings.unit;

  drawDimensionLine(group, x, y, x + w, y, formatLength(ROOM_WIDTH_FT, unit), 28, true);
  drawDimensionLine(group, x + w, y, x + w, y + h, formatLength(ROOM_HEIGHT_FT, unit), 28, false);
}

function renderInternalDims(group) {
  group.replaceChildren();
  if (!canvasSettings.internal) return;

  const w = ROOM_WIDTH_FT * PX_PER_FT;
  const h = ROOM_HEIGHT_FT * PX_PER_FT;
  const { x, y } = roomOrigin;
  const inset = WALL_THICKNESS / 2 + 4;
  const unit = canvasSettings.unit;
  const innerW = ROOM_WIDTH_FT - 1.2;
  const innerH = ROOM_HEIGHT_FT - 1.2;

  drawDimensionLine(
    group,
    x + inset,
    y + inset + 30,
    x + w - inset,
    y + inset + 30,
    formatLength(innerW, unit),
    18,
    true,
  );
  drawDimensionLine(
    group,
    x + inset + 30,
    y + inset,
    x + inset + 30,
    y + h - inset,
    formatLength(innerH, unit),
    18,
    false,
  );
}

function renderObjectDims(group) {
  group.replaceChildren();
  if (!canvasSettings.objectDistance) return;

  const h = ROOM_HEIGHT_FT * PX_PER_FT;
  const { x, y } = roomOrigin;
  const sofaBack = y + h - 70;
  const wallInner = y + h - WALL_THICKNESS / 2;
  const distFt = (wallInner - sofaBack) / PX_PER_FT;
  const color = dimColor();
  const unit = canvasSettings.unit;

  const g = svgEl("g", { class: "dim-group" });
  const lineX = x + 180;

  if (canvasSettings.extensionLines) {
    g.appendChild(svgEl("line", { x1: lineX, y1: sofaBack, x2: lineX, y2: wallInner, stroke: color, "stroke-width": 1 }));
    g.appendChild(svgEl("line", { x1: lineX - 6, y1: sofaBack, x2: lineX + 6, y2: sofaBack, stroke: color, "stroke-width": 1 }));
    g.appendChild(svgEl("line", { x1: lineX - 6, y1: wallInner, x2: lineX + 6, y2: wallInner, stroke: color, "stroke-width": 1 }));
  } else {
    g.appendChild(svgEl("line", { x1: lineX, y1: sofaBack, x2: lineX, y2: wallInner, stroke: color, "stroke-width": 1.5 }));
  }

  const text = svgEl("text", {
    x: lineX + 14,
    y: (sofaBack + wallInner) / 2 + 4,
    fill: color,
    "font-size": 12,
    "font-family": "SF Pro Display, Segoe UI, sans-serif",
  });
  text.textContent = formatLength(distFt, unit);
  g.appendChild(text);
  group.appendChild(g);
}

export function renderPlan() {
  const roomGroup = document.getElementById("roomGroup");
  const externalDims = document.getElementById("externalDims");
  const internalDims = document.getElementById("internalDims");
  const objectDims = document.getElementById("objectDims");
  if (!roomGroup) return;

  drawRoom(roomGroup);
  renderExternalDims(externalDims);
  renderInternalDims(internalDims);
  renderObjectDims(objectDims);
}

export function applyCanvasTransform() {
  const stage = document.getElementById("canvasStage");
  if (!stage) return;
  stage.style.transform = `translate(${canvasSettings.panX}px, ${canvasSettings.panY}px) scale(${canvasSettings.zoom})`;
}

export function setZoom(nextZoom) {
  canvasSettings.zoom = Math.max(0.6, Math.min(1.6, nextZoom));
  applyCanvasTransform();
  return canvasSettings.zoom;
}

export function resetView() {
  canvasSettings.zoom = 1;
  canvasSettings.panX = 0;
  canvasSettings.panY = 0;
  applyCanvasTransform();
}

export function setSelectedFurniture(id) {
  canvasSettings.selectedFurnitureId = id;
  renderPlan();
  return canvasSettings.selectedFurnitureId;
}

export function initCanvas() {
  renderPlan();
  applyCanvasTransform();
}
