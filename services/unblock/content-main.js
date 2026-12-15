// 페이지가 막아둔 우클릭/선택/복사를 되살립니다. (MAIN world, document_start)
// - Shift+우클릭: 항상 페이지의 contextmenu 차단을 무시합니다.
// - 차단 해제 ON(문서에 unblock style 존재): 선택/드래그/복사 차단도 무시합니다.
// 이벤트 전파는 막지 않고 preventDefault만 무력화하므로, 페이지와 MinTool의
// 다른 리스너는 그대로 실행됩니다.
// 의존: configs/unblock.global.js
(function () {
  const config = MINTOOL_UNBLOCK_CONFIG;
  const noop = () => {};

  function isPageUnblocked() {
    return Boolean(document.getElementById(config.styleId));
  }

  function isClipboardShortcut(event) {
    if (!event.metaKey && !event.ctrlKey) return false;
    return config.clipboardKeys.includes(String(event.key).toLowerCase());
  }

  function shouldUnblock(event) {
    if (event.type === "contextmenu" && event.shiftKey) return true;
    if (!isPageUnblocked()) return false;
    if (event.type === "keydown") return isClipboardShortcut(event);
    return true;
  }

  function neutralizeCancel(event) {
    Object.defineProperty(event, "preventDefault", { value: noop, configurable: true });
    Object.defineProperty(event, "returnValue", { get: () => true, set: noop, configurable: true });
  }

  // `return false`를 쓰는 inline 핸들러는 preventDefault 무력화로 못 막으므로 지웁니다.
  function clearInlineHandlers(event) {
    if (!config.inlineHandlerEvents.includes(event.type)) return;
    const property = `on${event.type}`;
    event.composedPath().forEach((node) => {
      if (node && node[property]) node[property] = null;
    });
  }

  function handleEvent(event) {
    if (!shouldUnblock(event)) return;
    neutralizeCancel(event);
    clearInlineHandlers(event);
  }

  config.unblockedEvents.forEach((type) => {
    window.addEventListener(type, handleEvent, true);
  });
})();
