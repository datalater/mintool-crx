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

    listen(ui.get("match"), "change", () => { optionIndex = Number(ui.get("match").value); render(); });
    listen(ui.get("scope"), "change", () => {
      candidates.filter((rule) => !expected.some((original) => original.id === rule.id))
        .forEach((rule) => { rule.page = ui.get("scope").value === "site" ? null : api.pageKey(startUrl); });
      renderRows(); render();
    });
    listen(ui.get("parent"), "click", picker.selectParent);
    listen(ui.get("child"), "click", picker.selectChild);
    listen(ui.get("prev"), "click", () => picker.selectSibling(-1));
    listen(ui.get("next"), "click", () => picker.selectSibling(1));
    listen(ui.get("add"), "click", addCandidate);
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
      addCandidate();
    }

    function handleKey(event) {
      if (saving) return false;
      const handled = picker.handleKey(event, { inControl: isEventInFormControl(event, shell.root) });
      if (handled && event.key === "F2") ui.status(picker.frozen ? "대상 고정됨" : "마우스로 대상 선택");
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
      ui.status(picker.frozen ? "대상 고정됨" : "마우스로 대상 선택");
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

    function addCandidate() {
      if (saving || !options[optionIndex]) return;
      const { selector } = options[optionIndex];
      const matches = api.resolveSelector(selector);
      if (!matches?.length) { ui.status("대상이 변경됐습니다. 다시 선택하세요.", { error: true }); return; }
      const existing = candidates.find((rule) => rule.selector === selector || (rule.enabled &&
        matches.every((element) => (api.resolveSelector(rule.selector) || []).some((other) => other === element || other.contains(element)))));
      if (existing) {
        activeId = existing.id; renderRows();
        shell.setOutlineBadge(`#${existing.number}`);
        ui.status(`#${existing.number}에 이미 포함됨`); return;
      }
      const rule = {
        id: `rule-${crypto.getRandomValues(new Uint32Array(4)).join("-")}`,
        origin: location.origin, page: ui.get("scope").value === "site" ? null : api.pageKey(startUrl),
        selector, enabled: true, number: nextNumber++,
      };
      candidates.push(rule); activeId = rule.id;
      renderRows(); render();
      shell.setOutlineBadge(`#${rule.number}`);
      ui.status(`#${rule.number} 추가 · ${matches.length}개`);
    }

    function clearHover() {
      picker.clear(); options = [];
      ui.showOptions([], 0); ui.showElement(null); shell.setOutlineBadge("");
    }

    function removeCandidate(id) {
      candidates = candidates.filter((rule) => rule.id !== id);
      if (activeId === id) activeId = null;
      clearHover(); renderRows(); render();
      ui.status("초안에서 삭제 · 저장 전까지 취소 가능");
    }

    function changeCandidate(id, patch) {
      const rule = candidates.find((item) => item.id === id);
      Object.assign(rule, patch.scope ? { page: patch.scope === "site" ? null : api.pageKey(startUrl) } : patch);
      activeId = id;
      clearHover(); renderRows(); render();
      const invalid = api.resolveSelector(rule.selector) === null;
      ui.status(invalid ? "유효하지 않거나 보호 영역을 포함하는 selector입니다." : `#${rule.number} 수정`, { error: invalid });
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
      ui.status(target ? `#${rule.number} 위치 · ${matches.length}개 중 첫 영역` : `#${rule.number}: 표시할 영역 없음`);
    }

    async function save() {
      if (saving || api.ruleSnapshot(candidates) === api.ruleSnapshot(expected)) return;
      if (location.href !== startUrl) { ui.status("페이지가 바뀌었습니다. 취소 후 다시 선택하세요.", { error: true }); return; }
      if (candidates.some((rule) => api.resolveSelector(rule.selector) === null)) {
        ui.status("유효하지 않은 selector를 수정하거나 제거하세요.", { error: true }); return;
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
        ui.status(`저장하지 못했습니다: ${error.message}`, { error: true });
      }
    }

    function destroy() {
      events.abort();
      previewLayer.remove();
      ui.remove();
    }
  };
})();
