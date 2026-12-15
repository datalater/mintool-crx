// DOM 편집 모드: 패널 하나에서 "DOM 항상 숨기기"(저장)와 "DOM 편집"(일시) 탭을 전환합니다. (top frame)
// - 우클릭 메뉴로 열면 우클릭한 요소를 미리 골라 두고(고정하지 않음), 마지막에 쓴 탭으로 엽니다.
// - 탭을 바꿔도 숨기기 초안과 편집 작업은 유지됩니다. 패널을 닫으면 숨기기 초안만 버려집니다.
// - 편집 작업은 새로고침이나 "모두 초기화"로 사라집니다.
// 의존: configs/dom-editor.global.js, services/dom-editor/*.global.js, services/dom-hider/*(content-isolated 포함),
//       utils/content-isolated/target-picker.global.js
(() => {
  const api = mintoolDomEditor;
  const hider = mintoolDomHider;
  const config = api.config;
  const history = api.createHistory();
  let lastContextTarget = null;
  let session = null;
  let opening = null;

  document.addEventListener("contextmenu", (event) => {
    if (!api.isOwnUi(event.target)) lastContextTarget = event.target;
  }, true);

  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.action !== config.startAction) return;
    const element = resolveCrossFrameTarget(message.frameUrl, lastContextTarget);
    api.open({ element }).then(() => respond({ ok: true }), (error) => respond({ ok: false, error: error.message }));
    return true;
  });

  registerMintoolResettable({ getSummary, reset });

  /** 패널을 엽니다. 이미 열려 있으면 탭과 선택만 바꿉니다. tab을 생략하면 마지막에 쓴 탭입니다. */
  api.open = async ({ tab, element, statusText } = {}) => {
    if (!session) session = await (opening ||= startSession().finally(() => { opening = null; }));
    session.resume();
    session.switchTo(tab || await readLastTab());
    session.focusOn(element, statusText);
  };

  api.close = () => session?.close();
  api.updateHideStorage = (stored) => session?.updateHideStorage(stored);

  function getSummary() {
    const parts = [["제거", history.count("remove")], ["숨김", history.count("hide")]]
      .filter(([, count]) => count > 0).map(([label, count]) => `${label} ${count}개`);
    return parts.length ? parts.join(", ") : null;
  }

  function reset() {
    session?.close();
    history.undoAll();
  }

  async function readFeatures() {
    const { features = {} } = await chrome.storage.sync.get("features");
    return features;
  }

  async function readLastTab() {
    try {
      const stored = await chrome.storage.local.get(config.lastTabStorageKey);
      return stored[config.lastTabStorageKey];
    } catch (error) {
      return null;
    }
  }

  function saveLastTab(tabId) {
    chrome.storage.local.set({ [config.lastTabStorageKey]: tabId }).catch(() => {});
  }

  async function startSession() {
    const features = await readFeatures();
    const tabs = config.tabs.map((tab) => ({ ...tab, available: features[tab.featureKey] !== false }));
    if (!tabs.some((tab) => tab.available)) throw new Error(`설정에서 ${config.menuTitle} 기능을 켜주세요.`);
    const hideData = tabs.find((tab) => tab.id === "hide").available ? await hider.beginEditing() : null;
    return createSession(tabs, hideData);
  }

  function createSession(tabs, hideData) {
    const events = new AbortController();
    const originalFocus = document.activeElement;
    const views = {};
    let active = null;
    let closed = false;
    let suspended = false;
    const shell = api.createShell({ tabs, onTabChange: switchTo, onClose: close });
    const picker = createTargetPicker({
      shield: shell.shield, host: shell.host, outline: shell.outline, selectable: hider.selectable,
      isBlocked: () => closed || suspended || shell.isDragging() || !!active?.isBusy(),
      onChange: (target) => active?.onTargetChange(target),
      onFreezeChange: (frozen) => Object.values(views).forEach((view) => view.showFrozen(frozen)),
      onPosition: (target) => shell.showTargetLabel(target),
    });
    if (hideData) {
      views.hide = hider.startPicker({
        shell, picker, ...hideData, requestClose: close, onSaved: hider.refresh, onActiveChange: hider.setDraftActive,
      });
    }
    if (tabs.find((tab) => tab.id === "edit").available) {
      views.edit = api.startEditView({ shell, picker, history, requestClose: close, openStyleEditor });
    }

    listen(shell.shield, "click", (event) => active?.onShieldClick(event));
    // 패널이 열린 채 우클릭하면 그 자리 요소를 고릅니다.
    listen(shell.shield, "contextmenu", (event) => { picker.pickAt(event.clientX, event.clientY); picker.setFrozen(true); });
    listen(window, "keydown", handleKey, { capture: true });
    shell.shield.focus();

    return {
      switchTo, focusOn, close, resume,
      updateHideStorage: (stored) => views.hide?.updateStorage(stored),
    };

    function listen(element, type, handler, extra = {}) {
      element.addEventListener(type, handler, { ...extra, signal: events.signal });
    }

    function switchTo(tabId) {
      const tab = tabs.find((item) => item.id === tabId && item.available) || tabs.find((item) => item.available);
      if (active === views[tab.id]) return;
      active?.deactivate();
      active = views[tab.id];
      shell.setTab(tab.id);
      active.activate();
      saveLastTab(tab.id);
    }

    /** 우클릭한 요소를 미리 골라 둡니다. 고정하지 않으므로 마우스를 움직이면 바로 다른 요소로 바뀝니다. */
    function focusOn(element, statusText = "우클릭한 요소를 골랐습니다. 마우스를 움직이면 바뀌고, F2로 고정합니다.") {
      picker.setFrozen(false);
      if (!hider.selectable(element)) {
        if (element) active.status("고를 수 없는 요소입니다. 마우스로 고르세요.");
        return;
      }
      picker.select(element);
      active.status(statusText);
    }

    function handleKey(event) {
      if (suspended || active?.isBusy()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
        return;
      }
      active?.handleKey(event);
    }

    // 스타일 편집기가 열려 있는 동안 패널을 잠시 숨깁니다. (숨기기 초안과 편집 작업은 그대로)
    // "← DOM 편집 모드"를 누르면 같은 요소를 고른 채 돌아오고, 스타일 편집기를 "닫기"로 닫으면 패널도 닫힙니다.
    function openStyleEditor(target) {
      if (typeof window.mintoolOpenStyleEditor !== "function") return;
      suspend();
      window.mintoolOpenStyleEditor(target, {
        backLabel: `← ${config.menuTitle}`,
        onBack: (element) => api.open({ tab: "edit", element, statusText: "스타일 편집에서 돌아왔습니다." }),
        onClose: close,
      });
    }

    function suspend() {
      suspended = true;
      active.deactivate();
      shell.host.style.display = "none";
    }

    function resume() {
      if (!suspended) return;
      suspended = false;
      shell.host.style.removeProperty("display");
      active.activate();
      shell.shield.focus();
    }

    function close() {
      if (closed) return;
      closed = true;
      events.abort();
      picker.destroy();
      Object.values(views).forEach((view) => view.destroy());
      shell.remove();
      if (hideData) hider.endEditing();
      if (originalFocus?.isConnected) originalFocus.focus({ preventScroll: true });
      session = null;
    }
  }
})();
