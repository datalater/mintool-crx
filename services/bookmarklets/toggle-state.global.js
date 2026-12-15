// 토글형 북마클릿의 "현재 켜져 있는지" 판별 함수 모음입니다.
// - content script가 우클릭 시점 상태를 보고할 때 사용합니다.
// - 북마클릿 실행 시 켜기/끄기 분기에도 사용합니다.
// top-level에서는 document/window를 쓰지 않습니다 (background importScripts 호환).
var MINTOOL_BOOKMARKLET_TOGGLE_STATES = Object.freeze({
  outline: function isOutlineActive() {
    return Boolean(document.getElementById("outline-style"));
  },
  "find-overflow": function isFindOverflowActive() {
    return Boolean(
      document.querySelector("[data-mintool-original-outline-value]"),
    );
  },
});

// 토글 메뉴는 아니지만 "모두 초기화" 대상인 북마클릿입니다.
// 켜져 있으면 clearId 북마클릿의 run()으로 끕니다.
var MINTOOL_BOOKMARKLET_RESET_ONLY_STATES = Object.freeze({
  "view-grid": {
    clearId: "view-grid-clear",
    isActive: function isViewGridActive() {
      return Boolean(
        document.getElementById("mintool-view-grid-style") ||
          document.querySelector("[data-mintool-view-grid-panel]"),
      );
    },
  },
});
