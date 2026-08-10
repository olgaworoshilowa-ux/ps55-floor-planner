import {
  canvasSettings,
  initCanvas,
  renderPlan,
  resetView,
  setSelectedFurniture,
  setZoom,
} from "./canvas.js";
import { initIcons } from "./icons.js";

const frame = document.getElementById("frame");
const projectTrigger = document.getElementById("projectTrigger");
const projectMenu = document.getElementById("projectMenu");
const exportTrigger = document.getElementById("exportTrigger");
const exportPanel = document.getElementById("exportPanel");
const settingsTrigger = document.getElementById("settingsTrigger");
const settingsPanel = document.getElementById("settingsPanel");
const unitsTrigger = document.getElementById("unitsTrigger");
const unitsPanel = document.getElementById("unitsPanel");
const panelScrim = document.getElementById("panelScrim");
const toast = document.getElementById("statusToast");
const unitSwitch = document.getElementById("unitSwitch");
const lineColorSwatches = document.getElementById("lineColorSwatches");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const centerViewBtn = document.getElementById("centerViewBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const appsTrigger = document.getElementById("appsTrigger");
const appsPanel = document.getElementById("appsPanel");
const topbarSettingsTrigger = document.getElementById("topbarSettingsTrigger");
const createThumbnailItem = document.getElementById("createThumbnailItem");
const furniturePanel = document.getElementById("furniturePanel");
const furnitureToolBtn = document.getElementById("furnitureToolBtn");
const planLayer = document.getElementById("planLayer");

const state = {
  projectOpen: false,
  exportOpen: false,
  settingsOpen: false,
  settingsSource: null,
  unitsOpen: false,
  appsOpen: false,
  furnitureSelected: false,
  toastTimer: null,
};

function showToast(message) {
  // Intentionally disabled: this prototype shouldn't show action-toasts.
}

function syncActiveRows() {
  exportTrigger?.classList.toggle("active", state.exportOpen);
  settingsTrigger?.classList.toggle("active", state.settingsOpen && state.settingsSource === "project");
  unitsTrigger?.classList.toggle("active", state.unitsOpen);
}

function resetSettingsPanelPosition() {
  settingsPanel.style.top = "";
  settingsPanel.style.left = "";
}

function positionSettingsPanel() {
  if (!settingsPanel || !state.settingsOpen) return;
  const frameRect = frame.getBoundingClientRect();

  if (state.settingsSource === "topbar") {
    const triggerRect = topbarSettingsTrigger.getBoundingClientRect();
    const top = triggerRect.bottom - frameRect.top + 8;
    const left = triggerRect.right - frameRect.left - settingsPanel.offsetWidth;
    settingsPanel.style.top = `${top}px`;
    settingsPanel.style.left = `${Math.max(12, left)}px`;
    return;
  }

  if (state.settingsSource === "project" && settingsTrigger && projectMenu) {
    const triggerRect = settingsTrigger.getBoundingClientRect();
    const top = triggerRect.top - frameRect.top - 8;
    const left = projectMenu.offsetLeft + projectMenu.offsetWidth + 12;
    settingsPanel.style.top = `${Math.max(60, top)}px`;
    settingsPanel.style.left = `${left}px`;
  }
}

function positionExportPanel() {
  if (!exportTrigger || !exportPanel || !state.exportOpen) return;
  const frameRect = frame.getBoundingClientRect();
  const triggerRect = exportTrigger.getBoundingClientRect();
  const top = triggerRect.top - frameRect.top - 8;
  const left = projectMenu.offsetLeft + projectMenu.offsetWidth + 12;
  exportPanel.style.top = `${Math.max(60, top)}px`;
  exportPanel.style.left = `${left}px`;
}

function positionUnitsPanel() {
  if (!unitsTrigger || !unitsPanel || !state.unitsOpen) return;
  const frameRect = frame.getBoundingClientRect();
  const triggerRect = unitsTrigger.getBoundingClientRect();
  const top = triggerRect.top - frameRect.top - 8;
  const left = settingsPanel.offsetLeft + settingsPanel.offsetWidth + 12;
  unitsPanel.style.top = `${Math.max(60, top)}px`;
  unitsPanel.style.left = `${left}px`;
}

function positionAppsPanel() {
  if (!appsTrigger || !appsPanel || !state.appsOpen) return;
  const frameRect = frame.getBoundingClientRect();
  const triggerRect = appsTrigger.getBoundingClientRect();
  const top = triggerRect.bottom - frameRect.top + 8;
  const left = triggerRect.right - frameRect.left - appsPanel.offsetWidth;
  appsPanel.style.top = `${top}px`;
  appsPanel.style.left = `${Math.max(12, left)}px`;
}

/** Figma wide panel (115:9925) is 791px. Compact (117:9005) when it won't fit. */
const FURNITURE_WIDE_WIDTH = 791;

function updateFurniturePanelLayout() {
  if (!frame) return;

  if (!state.furnitureSelected) {
    frame.classList.remove("is-furniture-compact");
    syncAreaPillCompact();
    return;
  }

  const frameRect = frame.getBoundingClientRect();

  // At ≤1024 use the stacked Figma layout
  if (frameRect.width <= 1024) {
    frame.classList.add("is-furniture-compact");
    syncAreaPillCompact();
    return;
  }

  // Free horizontal lane between side toolbars (ignore bottom-left —
  // it shares the bottom band and would always "collide" with a bottom panel)
  const leftToolbar = document.querySelector(".left-toolbar");
  const rightToolbar = document.querySelector(".right-toolbar");

  const leftEdge = (leftToolbar?.getBoundingClientRect().right ?? frameRect.left + 64) + 16;
  const rightEdge = (rightToolbar?.getBoundingClientRect().left ?? frameRect.right - 64) - 16;
  const safeWidth = Math.max(0, rightEdge - leftEdge);

  const needsCompact = safeWidth < FURNITURE_WIDE_WIDTH;
  frame.classList.toggle("is-furniture-compact", needsCompact);
  syncAreaPillCompact();
}

function syncFurnitureSelection() {
  const selected = Boolean(canvasSettings.selectedFurnitureId);
  state.furnitureSelected = selected;
  frame.classList.toggle("is-furniture-selected", selected);
  furniturePanel?.setAttribute("aria-hidden", String(!selected));
  furnitureToolBtn?.classList.toggle("is-active", selected);
  furnitureToolBtn?.setAttribute("aria-pressed", String(selected));

  // Keep Select active when furniture tool is not selected
  const selectBtn = document.querySelector('.left-toolbar .tool-btn[data-tool="select"]');
  if (selectBtn && !selected) {
    selectBtn.classList.add("is-active");
    selectBtn.setAttribute("aria-pressed", "true");
  } else if (selectBtn && selected) {
    selectBtn.classList.remove("is-active");
    selectBtn.setAttribute("aria-pressed", "false");
  }

  requestAnimationFrame(updateFurniturePanelLayout);
}

function selectFurniture(id = "sofa-1") {
  if (canvasSettings.hideObjects) return;
  closeAll();
  setSelectedFurniture(id);
  syncFurnitureSelection();
}

function clearFurnitureSelection() {
  if (!canvasSettings.selectedFurnitureId) return;
  setSelectedFurniture(null);
  syncFurnitureSelection();
}

function syncPanels() {
  frame.classList.toggle("is-project-open", state.projectOpen);
  frame.classList.toggle("is-export-open", state.exportOpen);
  frame.classList.toggle("is-settings-open", state.settingsOpen);
  frame.classList.toggle("is-settings-topbar", state.settingsOpen && state.settingsSource === "topbar");
  frame.classList.toggle("is-settings-project", state.settingsOpen && state.settingsSource === "project");
  frame.classList.toggle("is-units-open", state.unitsOpen);
  frame.classList.toggle("is-apps-open", state.appsOpen);
  projectTrigger?.classList.toggle("is-active", state.projectOpen);
  projectTrigger?.setAttribute("aria-expanded", String(state.projectOpen));
  appsTrigger?.classList.toggle("is-active", state.appsOpen);
  appsTrigger?.setAttribute("aria-expanded", String(state.appsOpen));
  topbarSettingsTrigger?.classList.toggle("is-active", state.settingsOpen && state.settingsSource === "topbar");
  topbarSettingsTrigger?.setAttribute("aria-expanded", String(state.settingsOpen && state.settingsSource === "topbar"));
  syncActiveRows();
  syncFurnitureSelection();

  if (createThumbnailItem) {
    createThumbnailItem.style.display = state.settingsSource === "topbar" ? "none" : "";
  }

  if (state.exportOpen) {
    requestAnimationFrame(positionExportPanel);
  }
  if (state.settingsOpen) {
    requestAnimationFrame(positionSettingsPanel);
  }
  if (state.unitsOpen) {
    requestAnimationFrame(positionUnitsPanel);
  }
  if (state.appsOpen) {
    requestAnimationFrame(positionAppsPanel);
  }
}

function closeAll() {
  state.projectOpen = false;
  state.exportOpen = false;
  state.settingsOpen = false;
  state.settingsSource = null;
  state.unitsOpen = false;
  state.appsOpen = false;
  resetSettingsPanelPosition();
  syncPanels();
}

function closeProjectPanels() {
  state.projectOpen = false;
  state.exportOpen = false;
  state.settingsOpen = false;
  state.settingsSource = null;
  state.unitsOpen = false;
  resetSettingsPanelPosition();
  syncPanels();
}

function toggleTopbarSettings() {
  const willOpen = !(state.settingsOpen && state.settingsSource === "topbar");
  state.settingsOpen = willOpen;
  state.settingsSource = willOpen ? "topbar" : null;
  state.unitsOpen = false;
  state.appsOpen = false;
  state.projectOpen = false;
  state.exportOpen = false;
  if (!willOpen) resetSettingsPanelPosition();
  syncPanels();
  showToast(willOpen ? "Settings opened" : "Settings closed");
}

function toggleAppsMenu() {
  state.appsOpen = !state.appsOpen;
  if (state.appsOpen) {
    closeProjectPanels();
  }
  syncPanels();
  showToast(state.appsOpen ? "Apps menu opened" : "Apps menu closed");
}

function toggleProjectMenu() {
  state.projectOpen = !state.projectOpen;
  if (!state.projectOpen) {
    state.exportOpen = false;
    if (state.settingsSource === "project") {
      state.settingsOpen = false;
      state.settingsSource = null;
      state.unitsOpen = false;
      resetSettingsPanelPosition();
    }
  } else {
    state.appsOpen = false;
  }
  syncPanels();
}

function openExport() {
  state.projectOpen = true;
  state.exportOpen = true;
  state.settingsOpen = false;
  state.settingsSource = null;
  state.unitsOpen = false;
  state.appsOpen = false;
  resetSettingsPanelPosition();
  syncPanels();
  showToast("Export opened");
}

function openSettings() {
  state.projectOpen = true;
  state.exportOpen = false;
  state.settingsOpen = true;
  state.settingsSource = "project";
  state.unitsOpen = false;
  state.appsOpen = false;
  syncPanels();
  showToast("Settings opened");
}

function openUnits() {
  if (state.settingsSource === "topbar") {
    state.settingsOpen = true;
    state.unitsOpen = true;
    state.projectOpen = false;
    state.exportOpen = false;
    state.appsOpen = false;
  } else {
    state.projectOpen = true;
    state.settingsOpen = true;
    state.settingsSource = "project";
    state.unitsOpen = true;
    state.appsOpen = false;
  }
  syncPanels();
  showToast("Units & Dimensions opened");
}

function getCurrentStep() {
  if (state.unitsOpen) return 4;
  if (state.settingsOpen) return 3;
  if (state.exportOpen) return 3;
  if (state.projectOpen) return 2;
  return 1;
}

function setDemoStep(step) {
  const value = Number(step);
  state.projectOpen = value >= 2;
  state.exportOpen = false;
  state.settingsOpen = value >= 3;
  state.unitsOpen = value >= 4;
  syncPanels();
}

function activateExclusive(selector, activeButton, className = "active") {
  for (const node of document.querySelectorAll(selector)) {
    node.classList.toggle(className, node === activeButton);
  }
}

function syncDimSetting(key, enabled) {
  canvasSettings[key] = enabled;
  renderPlan();
}

projectTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleProjectMenu();
  showToast(state.projectOpen ? "Project menu opened" : "Project menu closed");
});

exportTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  openExport();
});

settingsTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  openSettings();
});

topbarSettingsTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleTopbarSettings();
});

unitsTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  openUnits();
});

appsTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleAppsMenu();
});

panelScrim?.addEventListener("click", () => {
  closeAll();
  showToast("Panels closed");
});

for (const panel of [projectMenu, exportPanel, settingsPanel, unitsPanel, appsPanel, furniturePanel]) {
  panel?.addEventListener("click", (event) => event.stopPropagation());
}

furnitureToolBtn?.addEventListener("click", (event) => {
  event.stopPropagation();
  if (state.furnitureSelected) {
    clearFurnitureSelection();
    return;
  }
  selectFurniture("sofa-1");
});

for (const btn of document.querySelectorAll(".left-toolbar .tool-btn:not(.tool-btn--add):not(#furnitureToolBtn)")) {
  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    clearFurnitureSelection();
    for (const other of document.querySelectorAll(".left-toolbar .tool-btn:not(.tool-btn--add)")) {
      const on = other === btn;
      other.classList.toggle("is-active", on);
      other.setAttribute("aria-pressed", String(on));
    }
  });
}

planLayer?.addEventListener("click", (event) => {
  const furniture = event.target.closest(".furniture");
  if (furniture) {
    event.stopPropagation();
    selectFurniture(furniture.getAttribute("data-furniture-id") || "sofa-1");
    return;
  }
  clearFurnitureSelection();
});

document.addEventListener("click", (event) => {
  const insideMenus = event.target.closest(
    "#projectTrigger, #projectMenu, #exportPanel, #settingsPanel, #unitsPanel, #appsTrigger, #appsPanel, #topbarSettingsTrigger",
  );
  if (!insideMenus) closeAll();

  if (event.target.closest("#canvasStage") && !event.target.closest(".furniture, #furniturePanel")) {
    clearFurnitureSelection();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeAll();
    clearFurnitureSelection();
    showToast("Panels closed");
    return;
  }
  if (event.key === "ArrowRight") {
    const next = Math.min(4, getCurrentStep() + 1);
    setDemoStep(next);
    showToast(`Step ${next}`);
  }
  if (event.key === "ArrowLeft") {
    const next = Math.max(1, getCurrentStep() - 1);
    setDemoStep(next);
    showToast(`Step ${next}`);
  }
});

for (const toggle of document.querySelectorAll(".toggle")) {
  toggle.addEventListener("click", (event) => {
    event.stopPropagation();
    toggle.classList.toggle("on");
    const dimKey = toggle.dataset.dim;
    const settingKey = toggle.dataset.setting;
    if (dimKey) {
      const map = {
        external: "external",
        internal: "internal",
        objectDistance: "objectDistance",
        extensionLines: "extensionLines",
      };
      syncDimSetting(map[dimKey], toggle.classList.contains("on"));
    }
    if (settingKey === "hideObjects") {
      canvasSettings.hideObjects = toggle.classList.contains("on");
      if (canvasSettings.hideObjects) clearFurnitureSelection();
      renderPlan();
    }
    if (settingKey === "rotate3d") {
      toggle.setAttribute("aria-pressed", String(toggle.classList.contains("on")));
    }
    const title =
      toggle.closest(".setting-item, .units-row")?.querySelector(".setting-title")?.textContent?.trim() ||
      "Toggle";
    showToast(`${title} ${toggle.classList.contains("on") ? "enabled" : "disabled"}`);
  });
}

unitSwitch?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-unit]");
  if (!button) return;
  event.stopPropagation();
  activateExclusive("#unitSwitch button", button);
  canvasSettings.unit = button.dataset.unit;
  renderPlan();
  showToast(`Units set to ${button.textContent.trim()}`);
});

lineColorSwatches?.addEventListener("click", (event) => {
  const swatch = event.target.closest(".swatch[data-color]");
  if (!swatch) return;
  event.stopPropagation();
  activateExclusive("#lineColorSwatches .swatch", swatch);
  canvasSettings.lineColor = swatch.dataset.color;
  renderPlan();
  showToast(`Line color set to ${swatch.dataset.color}`);
});

zoomInBtn?.addEventListener("click", () => {
  const zoom = setZoom(canvasSettings.zoom + 0.1);
  showToast(`Zoom ${Math.round(zoom * 100)}%`);
});

zoomOutBtn?.addEventListener("click", () => {
  const zoom = setZoom(canvasSettings.zoom - 0.1);
  showToast(`Zoom ${Math.round(zoom * 100)}%`);
});

centerViewBtn?.addEventListener("click", () => {
  resetView();
  showToast("View centered");
});

function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function syncFullscreenButton() {
  if (!fullscreenBtn) return;
  const on = isFullscreen();
  fullscreenBtn.classList.toggle("is-active", on);
  fullscreenBtn.setAttribute("aria-pressed", String(on));
  fullscreenBtn.setAttribute("aria-label", on ? "Exit fullscreen" : "Fullscreen");
  const enter = fullscreenBtn.querySelector(".fullscreen-enter");
  const exit = fullscreenBtn.querySelector(".fullscreen-exit");
  if (enter) enter.hidden = on;
  if (exit) exit.hidden = !on;
}

async function toggleFullscreen() {
  try {
    if (isFullscreen()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      const root = document.documentElement;
      if (root.requestFullscreen) await root.requestFullscreen();
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    }
  } catch {
    // Browser blocked fullscreen — ignore quietly in this prototype.
  }
  syncFullscreenButton();
}

fullscreenBtn?.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleFullscreen();
});

document.addEventListener("fullscreenchange", syncFullscreenButton);
document.addEventListener("webkitfullscreenchange", syncFullscreenButton);
syncFullscreenButton();

for (const button of document.querySelectorAll(".mode")) {
  button.addEventListener("click", () => {
    activateExclusive(".mode", button);
    showToast(`${button.textContent.trim()} mode selected`);
  });
}

for (const row of document.querySelectorAll(".apps-row")) {
  row.addEventListener("click", (event) => {
    event.stopPropagation();
    const title = row.querySelector(".apps-title")?.textContent?.trim() || "Apps";
    showToast(`${title} selected`);
  });
}

for (const row of document.querySelectorAll(".export-row")) {
  row.addEventListener("click", (event) => {
    event.stopPropagation();
    const title = row.querySelector(".export-title")?.textContent?.trim() || "Export";
    showToast(`${title} selected`);
  });
}

for (const row of document.querySelectorAll(".menu-row:not(#exportTrigger):not(#settingsTrigger)")) {
  row.addEventListener("click", (event) => {
    event.stopPropagation();
    state.exportOpen = false;
    state.settingsOpen = false;
    state.unitsOpen = false;
    syncActiveRows();
    activateExclusive(".menu-row", row);
    const label = row.querySelector("span:nth-child(2)")?.textContent?.trim() || "Menu";
    showToast(`${label} selected`);
  });
}

window.addEventListener("resize", () => {
  if (state.exportOpen) positionExportPanel();
  if (state.settingsOpen) positionSettingsPanel();
  if (state.unitsOpen) positionUnitsPanel();
  if (state.appsOpen) positionAppsPanel();
  updateFurniturePanelLayout();
  syncAreaPillCompact();
  syncTopbarCompact();
});

function syncAreaPillCompact() {
  if (!frame) return;
  const areaPill = document.querySelector(".area-pill");
  if (!areaPill) return;

  const frameW = frame.getBoundingClientRect().width;
  const narrow = window.innerWidth <= 1100 || frameW <= 1100;

  // Measure with full label first, then decide if it collides with furniture UI.
  frame.classList.remove("is-area-compact");
  void frame.offsetWidth;

  let crowded = false;
  if (state.furnitureSelected) {
    const areaRect = areaPill.getBoundingClientRect();
    const panel = furniturePanel || document.getElementById("furniturePanel");
    const banner = document.querySelector(".bottom-center");
    const gap = 16;

    const hits = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return false;
      const overlapX = areaRect.right + gap > r.left && areaRect.left - gap < r.right;
      const overlapY = areaRect.bottom > r.top && areaRect.top < r.bottom;
      return overlapX && overlapY;
    };

    crowded = hits(panel) || hits(banner);
  }

  frame.classList.toggle("is-area-compact", narrow || crowded);
}

function syncTopbarCompact() {
  if (!frame) return;
  const left = document.querySelector(".left-cluster");
  const right = document.querySelector(".right-cluster");
  const center = document.querySelector(".center-cluster");
  if (!left || !right || !center) return;

  const gap = 12;
  const overlaps = () => {
    const L = left.getBoundingClientRect();
    const R = right.getBoundingClientRect();
    const C = center.getBoundingClientRect();
    const hitsCenter = L.right + gap > C.left || R.left - gap < C.right;
    const hitsSides = L.right + gap > R.left;
    return hitsCenter || hitsSides;
  };

  frame.classList.remove("is-topbar-tight", "is-topbar-compact");
  // Force layout, then tighten step by step if clusters collide.
  void frame.offsetWidth;
  if (overlaps()) {
    frame.classList.add("is-topbar-tight");
    void frame.offsetWidth;
  }
  if (overlaps()) {
    frame.classList.add("is-topbar-compact");
  }
}

syncAreaPillCompact();

initIcons();
initCanvas();
syncPanels();
requestAnimationFrame(syncTopbarCompact);
