// 우클릭 시점의 토글 상태(designMode, 토글형 북마클릿)를 background에 알려
// 컨텍스트 메뉴 체크 표시를 현재 프레임 상태와 동기화합니다.
// 의존: services/bookmarklets/toggle-state.global.js, configs/unblock.global.js,
//       utils/content-isolated/runtime-message.global.js, utils/content-isolated/resettable.global.js
function collectBookmarkletToggleStates() {
  const states = {};
  Object.entries(MINTOOL_BOOKMARKLET_TOGGLE_STATES).forEach(([id, isActive]) => {
    states[id] = isActive();
  });
  return states;
}

document.addEventListener(
  "contextmenu",
  () => {
    sendRuntimeMessageSafely({
      type: "CONTEXT_MENU_STATE",
      designMode: document.designMode === "on",
      pageUnblock: Boolean(document.getElementById(MINTOOL_UNBLOCK_CONFIG.styleId)),
      bookmarklets: collectBookmarkletToggleStates(),
      resetSummary: collectMintoolResetSummary(),
    });
  },
  true,
);
