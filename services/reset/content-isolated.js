// 페이지 단위 토글(designMode, 차단 해제, 토글형 북마클릿)을 "모두 초기화" 대상으로 등록합니다.
// 북마클릿 끄기는 registry의 clear()/run()을 쓰므로, background가 초기화 직전에
// registry 파일을 같은 프레임에 주입합니다.
// 의존: utils/content-isolated/resettable.global.js, configs/unblock.global.js,
//       services/bookmarklets/toggle-state.global.js
(function () {
  function findBookmarklet(id) {
    if (typeof MINTOOL_BOOKMARKLETS === "undefined") return null;
    return MINTOOL_BOOKMARKLETS.find((bookmarklet) => bookmarklet.id === id);
  }

  registerMintoolResettable({
    getSummary: () => (document.designMode === "on" ? "designMode" : null),
    reset: () => {
      document.designMode = "off";
    },
  });

  registerMintoolResettable({
    getSummary: () =>
      document.getElementById(MINTOOL_UNBLOCK_CONFIG.styleId) ? "차단 해제" : null,
    reset: () => document.getElementById(MINTOOL_UNBLOCK_CONFIG.styleId)?.remove(),
  });

  Object.entries(MINTOOL_BOOKMARKLET_TOGGLE_STATES).forEach(([id, isActive]) => {
    registerMintoolResettable({
      getSummary: () => (isActive() ? id : null),
      reset: () => isActive() && findBookmarklet(id)?.clear(),
    });
  });

  Object.entries(MINTOOL_BOOKMARKLET_RESET_ONLY_STATES).forEach(([id, state]) => {
    registerMintoolResettable({
      getSummary: () => (state.isActive() ? id : null),
      reset: () => state.isActive() && findBookmarklet(state.clearId)?.run(),
    });
  });
})();
