// 페이지의 우클릭/선택/복사 차단 해제 기능 설정입니다.
// MAIN world, ISOLATED world, background(importScripts)에서 모두 읽으므로
// top-level에서는 document/window를 쓰지 않습니다.
var MINTOOL_UNBLOCK_CONFIG = Object.freeze({
  menuId: "page-unblock",
  featureKey: "pageUnblock",
  // 이 style 요소가 문서에 있으면 "현재 페이지 차단 해제 ON" 상태입니다.
  styleId: "mintool-unblock-style",
  styleText: `
    *, *::before, *::after {
      -webkit-user-select: text !important;
      user-select: text !important;
      -webkit-user-drag: auto !important;
    }
  `,
  // 차단 해제 ON일 때 preventDefault를 무력화할 이벤트입니다.
  unblockedEvents: [
    "contextmenu",
    "selectstart",
    "dragstart",
    "copy",
    "cut",
    "paste",
    "mousedown",
    "mouseup",
    "keydown",
  ],
  // inline 핸들러(oncontextmenu="return false" 등)까지 지울 이벤트입니다.
  inlineHandlerEvents: ["contextmenu", "selectstart", "dragstart", "copy", "cut"],
  // keydown은 페이지 단축키를 깨지 않도록 복사/선택 관련 조합만 허용합니다.
  clipboardKeys: ["a", "c", "x", "v"],
});
