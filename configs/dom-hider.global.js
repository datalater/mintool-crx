globalThis.mintoolDomHider = globalThis.mintoolDomHider || {};
mintoolDomHider.config = Object.freeze({
  storageKey: "domHideRulesV1",
  featureKey: "domHideRules",
  menuId: "mintool-hide-mode",
  hostId: "mintool-hide-mode",
  sheetAttribute: "data-mintool-hide-sheet",
  uiAttribute: "data-mintool-hide-ui",
  revealAttribute: "data-mintool-hide-revealed",
  markersHostId: "mintool-hide-markers",
  markerSize: 28,
  panelWidth: 320,
  // 미리보기 색: DevTools inspector처럼 후보는 주황(margin 색), 지금 고르는 범위는 파랑(content 색)
  previewColors: Object.freeze({
    candidate: Object.freeze({ fill: "rgba(246, 178, 107, 0.55)", border: "#e8913a", label: "#b35900" }),
    current: Object.freeze({ fill: "rgba(111, 168, 220, 0.55)", border: "#4a8fd4", label: "#1f5fa8" }),
  }),
  viewportMargin: 8,
  tooltipGap: 6,
  messageType: "mintool:dom-hide-rules",
  startAction: "mintool:start-hide-mode",
  operations: Object.freeze({ list: "list", add: "add", remove: "remove", toggle: "toggle", disableSite: "disable-site", saveEditor: "save-editor" }),
  navigationAction: "mintool:hide-rules-navigation",
  maxRules: 200,
  maxSelectorLength: 2000,
  maxSuggestions: 8,
  maxAttributeLength: 120,
  pathDepth: 20,
  panelZIndex: 2147483647,
  // 고를 수 없는 요소입니다. main·article 같은 큰 영역은 고를 수 있습니다. (잘못 담으면 사용자가 취소)
  protectedSelector: "html, body, head, script, style, link, meta, title, noscript, template",
  groupAttributes: ["data-ad-slot", "data-ad-unit", "data-ad-client", "data-ad-type", "data-sponsored"],
});
