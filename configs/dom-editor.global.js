// DOM 편집 모드 설정입니다. 하나의 패널 안에서 "DOM 항상 숨기기"(저장)와 "DOM 편집"(일시)을 전환합니다.
// background(importScripts)와 content script가 함께 읽으므로 top-level에서는 document/window를 쓰지 않습니다.
globalThis.mintoolDomEditor = globalThis.mintoolDomEditor || {};
mintoolDomEditor.config = Object.freeze({
  menuId: "mintool-dom-edit",
  menuTitle: "DOM 편집 모드",
  startAction: "mintool:start-dom-editor",
  hostId: "mintool-dom-mode",
  panelWidth: 320,
  panelZIndex: 2147483647,
  viewportMargin: 8,
  maxDescriptionLength: 60,
  // 마지막으로 쓴 탭을 기억해 다음에 열 때 그 탭으로 엽니다.
  lastTabStorageKey: "domModeLastTab",
  tabs: Object.freeze([
    // featureKey가 꺼져 있으면 그 탭은 고를 수 없습니다.
    Object.freeze({ id: "hide", label: "DOM 항상 숨기기", featureKey: "domHideRules", accent: "#345edb" }),
    // "DOM 편집" 탭은 기존 "DOM 제거/숨기기" 설정 키를 그대로 이어 씁니다.
    Object.freeze({ id: "edit", label: "DOM 편집", featureKey: "domEraser", accent: "#d9480f" }),
  ]),
  // DOM 편집 탭에서 수정키 없이 누르는 단축키입니다. (입력 컨트롤 밖에서만)
  // 복사는 ⌘C/Ctrl+C로도 됩니다.
  shortcuts: Object.freeze({ remove: ["Delete", "Backspace"], hide: ["h"], style: ["s"], copy: ["c"] }),
});
