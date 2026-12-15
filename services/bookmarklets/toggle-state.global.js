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
