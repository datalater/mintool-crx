// DOM 편집 모드 패널의 "DOM 편집" 탭 동작입니다. 고른 요소를 이번만 제거·숨기거나 스타일 편집기로 엽니다.
// 작업 기록(history)은 패널 밖에서 받아, 패널을 닫았다 열어도 남습니다.
(() => {
  const api = mintoolDomEditor;

  api.startEditView = ({ shell, picker, history, requestClose, openStyleEditor }) => {
    const config = api.config;
    const ui = api.createEditViewUi(shell);
    const events = new AbortController();
    let active = false;

    listen(ui.get("parent"), "click", picker.selectParent);
    listen(ui.get("child"), "click", picker.selectChild);
    listen(ui.get("prev"), "click", () => picker.selectSibling(-1));
    listen(ui.get("next"), "click", () => picker.selectSibling(1));
    listen(ui.get("lock"), "click", picker.toggleFreeze);
    listen(ui.get("remove"), "click", () => applyAction("remove"));
    listen(ui.get("hide"), "click", () => applyAction("hide"));
    listen(ui.get("style"), "click", openStyle);
    listen(ui.get("copy"), "click", copyTarget);
    listen(ui.get("undo-all"), "click", undoAll);
    listen(ui.get("done"), "click", requestClose);
    renderEntries();

    return {
      isBusy: () => false,
      activate() { active = true; renderEntries(); render(); },
      deactivate() { active = false; },
      onTargetChange: render, onShieldClick, handleKey,
      showFrozen: ui.showFrozen, status: ui.status,
      destroy() { events.abort(); ui.remove(); },
    };

    function listen(element, type, handler) {
      element.addEventListener(type, handler, { signal: events.signal });
    }

    function stop(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    /** 클릭한 요소를 고르고 고정합니다. 다른 요소는 다시 클릭하거나 화살표로 옮깁니다. */
    function onShieldClick(event) {
      stop(event);
      picker.pickAt(event.clientX, event.clientY);
      picker.setFrozen(true);
      ui.status("");
    }

    function handleKey(event) {
      const inControl = isEventInFormControl(event, shell.root);
      if (picker.handleKey(event, { inControl })) return true;
      if (inControl || event.altKey) return false;
      const withCommand = event.metaKey || event.ctrlKey;
      const action = findShortcutAction(event.key);
      // ⌘C/Ctrl+C는 복사로 받고, 다른 수정키 조합은 페이지·브라우저에 넘깁니다.
      if (!action || (withCommand && action !== "copy")) return false;
      stop(event);
      if (action === "style") openStyle();
      else if (action === "copy") copyTarget();
      else applyAction(action);
      return true;
    }

    function findShortcutAction(key) {
      const normalized = key.length === 1 ? key.toLowerCase() : key;
      const entry = Object.entries(config.shortcuts).find(([, keys]) => keys.includes(normalized));
      return entry?.[0] || null;
    }

    function applyAction(action) {
      const target = picker.target;
      if (!target?.isConnected) return;
      if (action === "hide" && history.isHidden(target)) { ui.status("이미 숨긴 요소입니다."); return; }
      const entry = history.apply(action, target);
      picker.clear();
      picker.setFrozen(false);
      ui.status(action === "remove" ? "제거했습니다." : "숨겼습니다.");
      renderEntries();
      render();
    }

    function openStyle() {
      const target = picker.target;
      if (target?.isConnected) openStyleEditor(target);
    }

    async function copyTarget() {
      const target = picker.target;
      if (!target?.isConnected) return;
      ui.status("복사 중…");
      try {
        const result = await api.copyElement(target);
        ui.status(`${result.kind}로 복사했습니다. (${formatSize(result.size)})`);
      } catch (error) {
        ui.status(`복사하지 못했습니다. ${error.message}`, { error: true });
      }
      shell.focusPage();
    }

    function formatSize(length) {
      return length < 1024 ? `${length}자` : `${(length / 1024).toFixed(1)}KB`;
    }

    function undoEntry(id) {
      history.undo(id);
      ui.status("되돌렸습니다.");
      renderEntries();
      render();
    }

    function undoAll() {
      history.undoAll();
      ui.status("모두 되돌렸습니다.");
      renderEntries();
      render();
    }

    function render() {
      if (!active) return;
      const target = picker.target;
      ui.showSelection({
        target,
        canParent: picker.canSelectParent(),
        canChild: picker.canSelectChild(),
        canPrev: picker.canSelectSibling(-1),
        canNext: picker.canSelectSibling(1),
        canHide: !!target && !history.isHidden(target),
        canStyle: typeof window.mintoolOpenStyleEditor === "function",
      });
      picker.position();
    }

    function renderEntries() {
      ui.showEntries(history.entries, undoEntry);
    }
  };
})();
