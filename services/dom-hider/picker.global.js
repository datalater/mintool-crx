(() => {
  const api = mintoolDomHider;
  // DOM 편집 모드 패널의 "DOM 항상 숨기기" 탭 동작입니다. 패널 껍데기(shell)와 선택 엔진(picker)은
  // 탭이 함께 쓰므로 밖에서 받고, 이 탭은 후보 초안·미리보기·저장만 맡습니다.
  // 다른 탭으로 바꿔도 초안은 남고, 패널을 닫으면(취소) 버려집니다.
  api.startPicker = ({ shell, picker, requestClose, onSaved, onActiveChange, rules, storageSnapshot }) => {
    const ui = api.createPickerUi(shell);
    const previewLayer = api.createPreviewLayer(shell.root);
    const events = new AbortController();
    const startUrl = location.href;
    const expected = api.contextRules(rules, startUrl).map((rule) => ({ ...rule }));
    let candidates = expected.map((rule, index) => ({ ...rule, number: index + 1 }));
    let nextNumber = candidates.length + 1;
    let activeId = null;
    let options = [];
    let optionIndex = 0;
    let saving = false;
    let active = false;

    listen(ui.get("match"), "change", () => { optionIndex = Number(ui.get("match").value); render(); shell.focusPage(); });
    listen(ui.get("scope"), "change", () => {
      candidates.filter((rule) => !expected.some((original) => original.id === rule.id))
        .forEach((rule) => { rule.page = ui.get("scope").value === "site" ? null : api.pageKey(startUrl); });
      renderRows(); render(); shell.focusPage();
    });
    listen(ui.get("parent"), "click", picker.selectParent);
    listen(ui.get("child"), "click", picker.selectChild);
    listen(ui.get("prev"), "click", () => picker.selectSibling(-1));
    listen(ui.get("next"), "click", () => picker.selectSibling(1));
    listen(ui.get("add"), "click", () => addCandidate());
    listen(ui.get("clear-all"), "click", removeAllCandidates);
    listen(ui.get("lock"), "click", toggleFreeze);
    listen(ui.get("cancel"), "click", requestClose);
    listen(ui.get("save"), "click", save);
    ui.showStorage(storageSnapshot);
    renderRows();

    return {
      isBusy: () => saving,
      hasDraft: () => api.ruleSnapshot(candidates) !== api.ruleSnapshot(expected),
      activate, deactivate, handleKey, onShieldClick,
      onTargetChange: select, showFrozen: ui.showFrozen, status: ui.status,
      updateStorage: ui.showStorage, destroy,
    };

    function listen(element, type, handler, extra = {}) {
      element.addEventListener(type, handler, { ...extra, signal: events.signal });
    }

    function activate() {
      active = true;
      onActiveChange(true);
      select(picker.target);
      renderRows();
    }

    function deactivate() {
      active = false;
      previewLayer.set([]);
      shell.setOutlineBadge("");
      onActiveChange(false);
    }

    // 고정된 대상 안을 클릭하면 그 대상(↑로 넓힌 범위 포함)을 추가하고,
    // 바깥을 클릭하면 고정을 풀고 클릭한 요소를 추가합니다.
    function onShieldClick(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!picker.frozen) picker.flushPointer();
      else if (!picker.target?.contains(picker.elementAt(event.clientX, event.clientY))) {
        picker.setFrozen(false);
        picker.pickAt(event.clientX, event.clientY);
      }
      // 페이지 클릭은 토글입니다. 이미 후보(주황)인 곳을 다시 클릭하면 그 후보를 뺍니다.
      addCandidate({ toggle: true });
      // 키보드로 고정했던 대상을 담았으면 고정을 풀어 다시 마우스로 고르게 합니다.
      if (picker.frozen) picker.setFrozen(false);
    }

    function handleKey(event) {
      if (saving) return false;
      const handled = picker.handleKey(event, { inControl: isEventInFormControl(event, shell.root) });
      if (handled && event.key === "F2") ui.status(picker.frozen ? "고정했습니다." : "고정을 풀었습니다.");
      return handled;
    }

    function select(target) {
      shell.setOutlineBadge("");
      ui.showElement(target);
      options = target ? api.selectionOptions(target) : [];
      optionIndex = options.length > 1 ? 1 : 0;
      ui.showOptions(options, optionIndex);
      ui.status(""); render();
    }

    function toggleFreeze() {
      picker.toggleFreeze();
      ui.status(picker.frozen ? "고정했습니다." : "고정을 풀었습니다.");
    }

    function render() {
      if (!active) return;
      const preview = options[optionIndex]?.selector;
      previewLayer.set([...candidates.filter((rule) => rule.enabled), ...(preview ? [{ selector: preview }] : [])]);
      ui.showCurrent(options[optionIndex]);
      ui.get("parent").disabled = !picker.canSelectParent();
      ui.get("child").disabled = !picker.canSelectChild();
      ui.get("prev").disabled = !picker.canSelectSibling(-1);
      ui.get("next").disabled = !picker.canSelectSibling(1);
      ui.get("match").disabled = saving || !options.length;
      ui.get("add").disabled = saving || !options.length;
      ui.setDirty(api.ruleSnapshot(candidates) !== api.ruleSnapshot(expected), saving);
      picker.position();
    }

    function renderRows() {
      ui.showCandidates(candidates, { remove: removeCandidate, change: changeCandidate, locate: locateCandidate }, activeId);
      if (activeId) ui.focusCandidate(activeId);
    }

    function addCandidate({ toggle = false } = {}) {
      if (saving || !options[optionIndex]) return;
      const { selector } = options[optionIndex];
      const matches = api.resolveSelector(selector);
      if (!matches?.length) { ui.status("대상이 바뀌었습니다. 다시 고르세요.", { error: true }); return; }
      const existing = candidates.find((rule) => rule.selector === selector || (rule.enabled &&
        matches.every((element) => (api.resolveSelector(rule.selector) || []).some((other) => other === element || other.contains(element)))));
      if (existing && toggle) { dropCandidate(existing); return; }
      if (existing) {
        activeId = existing.id; renderRows();
        shell.setOutlineBadge(`#${existing.number}`);
        ui.status(`이미 후보 ${existing.number}번에 있습니다.`); return;
      }
      const rule = {
        id: `rule-${crypto.getRandomValues(new Uint32Array(4)).join("-")}`,
        origin: location.origin, page: ui.get("scope").value === "site" ? null : api.pageKey(startUrl),
        selector, enabled: true, number: nextNumber++,
      };
      candidates.push(rule); activeId = rule.id;
      renderRows(); render();
      shell.setOutlineBadge(`#${rule.number}`);
      ui.status(`후보 ${rule.number}번을 담았습니다. (${matches.length}개)`);
    }

    /** 클릭 토글로 후보를 뺍니다. 대상은 그대로 두어 다시 클릭하면 바로 다시 담깁니다. */
    function dropCandidate(rule) {
      candidates = candidates.filter((item) => item !== rule);
      if (activeId === rule.id) activeId = null;
      shell.setOutlineBadge("");
      renderRows(); render();
      ui.status(`후보 ${rule.number}번을 뺐습니다.`);
    }

    function clearHover() {
      picker.clear(); options = [];
      ui.showOptions([], 0); ui.showElement(null); shell.setOutlineBadge("");
    }

    function removeAllCandidates() {
      if (saving || !candidates.length) return;
      const count = candidates.length;
      candidates = [];
      activeId = null;
      clearHover(); renderRows(); render();
      ui.status(`후보 ${count}개를 지웠습니다. 취소하면 되돌아옵니다.`);
      shell.focusPage();
    }

    function removeCandidate(id) {
      candidates = candidates.filter((rule) => rule.id !== id);
      if (activeId === id) activeId = null;
      clearHover(); renderRows(); render();
      ui.status("후보를 지웠습니다. 취소하면 되돌아옵니다.");
    }

    function changeCandidate(id, patch) {
      const rule = candidates.find((item) => item.id === id);
      Object.assign(rule, patch.scope ? { page: patch.scope === "site" ? null : api.pageKey(startUrl) } : patch);
      activeId = id;
      clearHover(); renderRows(); render();
      const invalid = api.resolveSelector(rule.selector) === null;
      ui.status(invalid ? "selector가 올바르지 않거나 고를 수 없는 영역입니다." : `후보 ${rule.number}번을 고쳤습니다.`, { error: invalid });
    }

    function locateCandidate(id) {
      const rule = candidates.find((item) => item.id === id);
      const matches = api.resolveSelector(rule.selector) || [];
      activeId = id; clearHover(); picker.setFrozen(true);
      const target = matches.find((element) => { const r = element.getBoundingClientRect(); return r.width && r.height; }) || null;
      target?.scrollIntoView({ block: "center", behavior: "auto" });
      picker.setTarget(target); ui.showElement(target);
      renderRows(); render();
      shell.setOutlineBadge(`#${rule.number}`);
      ui.status(target ? `후보 ${rule.number}번 위치입니다. (${matches.length}개 중 첫 번째)` : `후보 ${rule.number}번은 화면에 보이는 영역이 없습니다.`);
    }

    async function save() {
      if (saving || api.ruleSnapshot(candidates) === api.ruleSnapshot(expected)) return;
      if (location.href !== startUrl) { ui.status("페이지가 바뀌었습니다. 닫고 다시 여세요.", { error: true }); return; }
      if (candidates.some((rule) => api.resolveSelector(rule.selector) === null)) {
        ui.status("올바르지 않은 selector를 고치거나 지우세요.", { error: true }); return;
      }
      saving = true; ui.busy(true); ui.status("저장 중…");
      let saved = false;
      try {
        const response = await chrome.runtime.sendMessage({
          type: api.config.messageType, operation: api.config.operations.saveEditor, url: startUrl,
          expected, rules: candidates.map(({ id, origin, page, selector, enabled }) => ({ id, origin, page, selector, enabled })),
        });
        if (!response?.ok) throw new Error(response?.error || "저장 응답이 없습니다.");
        saved = true;
        await onSaved(); requestClose();
      } catch (error) {
        if (saved) { requestClose(); console.warn("[MinTool] 저장은 완료됐습니다. 재적용하려면 새로고침하세요.", error); return; }
        saving = false; ui.busy(false); renderRows(); render();
        ui.status(`저장하지 못했습니다. ${error.message}`, { error: true });
      }
    }

    function destroy() {
      events.abort();
      previewLayer.remove();
      ui.remove();
    }
  };
})();
