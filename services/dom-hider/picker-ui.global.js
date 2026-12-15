(() => {
  const api = mintoolDomHider;
  // DOM 편집 모드 패널(shell) 안의 "DOM 항상 숨기기" 탭 화면입니다.
  api.createPickerUi = (shell) => {
    const { root, get } = shell;
    const expanded = new Set();
    let busy = false;
    const view = document.createElement("div");
    view.className = "view";
    view.dataset.view = "hide";
    view.innerHTML = `
      <style>
        .selection { border-top:1px solid var(--line);padding:8px 0; }
        .current-element { display:block;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px;min-height:16px; }
        #match { width:100%;padding:4px 6px;font:11px/1.4 monospace; }
        #match-count { color:var(--ink);font-size:12px; }
        .candidate-heading { display:flex;gap:5px;align-items:center;padding:4px 0;font-size:var(--small); }
        #clear-all { font-size:var(--small);min-height:22px;padding:1px 6px; }
        #count { color:var(--muted);font-variant-numeric:tabular-nums; }
        #candidates { list-style:none;margin:0;padding:0;max-height:240px;overflow:auto; }
        #candidates li { border-bottom:1px solid var(--line);border-left:2px solid transparent; }
        #candidates li[data-active=true] { border-left-color:var(--accent);background:#f1f5ff; }
        .summary-row { display:grid;grid-template-columns:22px 22px minmax(0,1fr) auto 24px 24px 24px;gap:3px;align-items:center;min-height:34px;padding:3px 2px; }
        .summary-row .icon { width:24px;min-width:24px;min-height:24px; }
        .toggle { display:grid;place-items:center;width:22px;min-height:26px; }
        input[type=checkbox] { margin:0;accent-color:var(--accent);width:12px;height:12px; }
        .number { font-size:10px;font-weight:600;color:var(--muted); }
        li[data-active=true] .number { color:var(--accent); }
        .name { font:11px/1.4 monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis; }
        li[data-enabled=false] .name { color:#8992a3; }
        .matches { font-size:10px;color:var(--muted);font-variant-numeric:tabular-nums; }
        .rule-details { padding:3px 7px 8px 24px; }
        .selector-input { width:100%;font:11px/1.4 monospace;padding:4px 5px;margin:3px 0; }
        .detail-row { display:flex;align-items:center;gap:5px; }
        .detail-row select { min-width:0;flex:1;font-size:11px; }
        .detail-row button { font-size:11px; }
        .delete:hover:not(:disabled) { color:#b42318; }
        #scope { width:100%;font-size:11px;margin-top:4px; }
        pre { font:10px/1.5 monospace;max-height:160px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f7fa;padding:6px; }
        #draft-state { margin-right:auto;font-size:var(--small);color:var(--muted); }
        #draft-state[data-dirty=true] { color:var(--accent); }
      </style>
      <div id="controls" class="body">
        <div class="selection">
          <div class="section-label"><label for="match">현재 선택</label><strong id="match-count">—</strong></div>
          <code id="current-element" class="current-element"></code>
          <select id="match" aria-label="현재 선택 범위"></select><code id="selector" class="sr-only"></code>
          <div class="toolbar">
            <button id="parent" class="icon ghost" aria-label="부모 요소 선택" title="부모 요소 (↑)">↑</button>
            <button id="child" class="icon ghost" aria-label="자식 요소 선택" title="자식 요소 (↓)">↓</button>
            <button id="prev" class="icon ghost" aria-label="이전 형제 선택" title="이전 형제 (←)">←</button>
            <button id="next" class="icon ghost" aria-label="다음 형제 선택" title="다음 형제 (→)">→</button>
            <span class="spacer"></span>
            <button id="lock" class="ghost" aria-pressed="false" title="대상 고정 (F2)">고정</button>
            <button id="add" class="icon" aria-label="후보에 추가" title="후보에 추가">+</button>
          </div>
        </div>
        <div class="candidate-heading">후보 <span id="count">0</span><span class="spacer"></span><button id="clear-all" class="ghost delete" title="후보를 모두 지웁니다. 취소하면 되돌아옵니다.">전체 삭제</button></div>
        <ul id="candidates"></ul>
        <div class="utilities">
          <details id="help"><summary>도움말·설정</summary>
            <ul class="help-list">
              <li>클릭하면 후보에 담고, 다시 클릭하면 뺍니다.</li>
              <li>주황은 후보, 파랑은 지금 고른 범위입니다.</li>
              <li>저장해야 다음 방문에도 숨겨집니다.</li>
              <li>같은 클래스라도 모두 광고는 아닐 수 있습니다.</li>
            </ul>
            <p class="keys">↑↓ 부모·자식 · ←→ 형제 · F2 고정 · Esc 닫기</p>
            <label>새 후보 범위<select id="scope" aria-label="새 후보 적용 범위"><option value="page">이 페이지</option><option value="site">사이트 전체</option></select></label>
          </details>
          <details id="storage-preview"><summary>저장소</summary><p>저장된 규칙만 보여줍니다.</p><pre id="storage-json"></pre></details>
        </div>
      </div>
      <footer id="footer" class="footer">
        <div id="status" class="status" role="status" aria-live="polite"></div>
        <div class="footer-actions"><span id="draft-state">변경 없음</span><button id="cancel" class="ghost">취소</button><button id="save" class="primary" disabled>저장</button></div>
      </footer>`;
    shell.views.append(view);
    return {
      get,
      status(text, { error = false } = {}) { get("status").textContent = text; get("status").title = text; get("status").dataset.error = String(error); },
      showStorage(snapshot) { get("storage-json").textContent = JSON.stringify(snapshot, null, 2); },
      setDirty(dirty, saving) {
        get("save").disabled = saving || !dirty;
        get("draft-state").textContent = dirty ? "변경 있음" : "변경 없음";
        get("draft-state").dataset.dirty = String(dirty);
      },
      showCurrent(option) {
        get("selector").textContent = option?.selector || "요소를 가리키세요.";
        get("match-count").textContent = option ? `${option.count}개` : "—";
        shell.setMeta(`후보 ${get("count").textContent}`);
      },
      showElement(element) {
        if (element) get("current-element").replaceChildren(mintoolDomEditor.renderElementLabel(element));
        else get("current-element").textContent = "요소를 가리키세요.";
        get("current-element").dataset.empty = String(!element);
      },
      showOptions(options, index) {
        const values = options.length ? options : [{ selector: "요소를 가리키세요.", label: "", count: 0 }];
        get("match").replaceChildren(...values.map((option, i) => {
          const node = document.createElement("option"); node.value = String(i);
          node.textContent = options.length ? `${option.selector} · ${option.count}개` : option.selector;
          node.title = option.label; return node;
        }));
        get("match").value = String(index); get("match").disabled = !options.length;
        this.showCurrent(options[index]); get("add").disabled = !options.length;
      },
      showCandidates(candidates, actions, activeId) {
        const focused = root.activeElement, focusedId = focused?.closest("li")?.dataset.id, field = focused?.dataset.field;
        for (const id of expanded) if (!candidates.some((candidate) => candidate.id === id)) expanded.delete(id);
        get("count").textContent = String(candidates.length);
        get("clear-all").disabled = busy || !candidates.length;
        get("candidates").replaceChildren(...candidates.map((candidate) => createCandidateRow(candidate, actions, candidate.id === activeId)));
        if (focusedId && field) findRow(focusedId)?.querySelector(`[data-field="${field}"]`)?.focus({ preventScroll: true });
      },
      focusCandidate(id) {
        const row = findRow(id), list = get("candidates"); if (!row) return;
        const box = row.getBoundingClientRect(), viewport = list.getBoundingClientRect();
        if (box.bottom > viewport.bottom) list.scrollTop += box.bottom - viewport.bottom;
        else if (box.top < viewport.top) list.scrollTop -= viewport.top - box.top;
      },
      busy(value) {
        busy = value; view.querySelectorAll("button,select,input").forEach((element) => { element.disabled = value; });
        shell.setTabSwitchEnabled(!value); get("save").textContent = value ? "저장 중…" : "저장";
      },
      showFrozen(value) {
        get("lock").textContent = value ? "고정됨" : "고정";
        get("lock").title = value ? "고정 해제 (F2)" : "대상 고정 (F2)";
        get("lock").setAttribute("aria-pressed", String(value));
      },
      remove() { view.remove(); },
    };

    function findRow(id) { return [...get("candidates").children].find((row) => row.dataset.id === id); }

    function createCandidateRow(candidate, actions, active) {
      const item = document.createElement("li");
      item.dataset.id = candidate.id; item.dataset.active = String(active); item.dataset.enabled = String(candidate.enabled);
      if (active) item.setAttribute("aria-current", "true");
      const summary = document.createElement("div"); summary.className = "summary-row";
      const enabledLabel = document.createElement("label"); enabledLabel.className = "toggle";
      const enabled = document.createElement("input"); enabled.type = "checkbox"; enabled.checked = candidate.enabled; enabled.dataset.field = "enabled";
      enabled.setAttribute("aria-label", `후보 ${candidate.number} 사용`);
      enabled.addEventListener("change", () => actions.change(candidate.id, { enabled: enabled.checked })); enabledLabel.append(enabled);
      const number = document.createElement("strong"); number.className = "number"; number.textContent = `#${candidate.number}`; number.title = active ? "방금 고른 후보" : "후보 번호";
      const name = document.createElement("code"); name.className = "name"; name.textContent = candidate.selector; name.title = candidate.selector;
      const count = document.createElement("span"); count.className = "matches";
      const matches = api.resolveSelector(candidate.selector); count.textContent = matches === null ? "!" : String(matches.length); count.title = matches === null ? "selector가 올바르지 않습니다." : `${matches.length}개 일치`;
      const locate = document.createElement("button"); locate.className = "icon ghost"; locate.textContent = "⌖"; locate.dataset.action = "locate";
      locate.title = "위치 보기"; locate.setAttribute("aria-label", `후보 ${candidate.number} 위치 보기`); locate.addEventListener("click", () => actions.locate(candidate.id));
      const more = document.createElement("button"); more.className = "icon ghost"; more.dataset.action = "expand";
      more.title = "규칙 편집"; more.setAttribute("aria-label", `후보 ${candidate.number} 편집`);
      const details = document.createElement("div"); details.className = "rule-details"; details.id = `mintool-rule-detail-${candidate.number}`;
      more.setAttribute("aria-controls", details.id);
      const setOpen = (value) => { details.hidden = !value; more.textContent = value ? "▾" : "▸"; more.setAttribute("aria-expanded", String(value)); };
      setOpen(expanded.has(candidate.id));
      more.addEventListener("click", () => {
        if (busy) return;
        if (expanded.has(candidate.id)) expanded.delete(candidate.id); else expanded.add(candidate.id);
        setOpen(expanded.has(candidate.id));
      });
      const selector = document.createElement("input"); selector.type = "text"; selector.className = "selector-input"; selector.dataset.field = "selector"; selector.value = candidate.selector;
      selector.setAttribute("aria-label", `후보 ${candidate.number} selector`); selector.addEventListener("change", () => actions.change(candidate.id, { selector: selector.value.trim() }));
      const row = document.createElement("div"); row.className = "detail-row";
      const scope = document.createElement("select"); scope.dataset.field = "scope"; scope.setAttribute("aria-label", `후보 ${candidate.number} 적용 범위`);
      for (const [value, text] of [["page", "이 페이지"], ["site", "사이트 전체"]]) { const option = document.createElement("option"); option.value = value; option.textContent = text; scope.append(option); }
      scope.value = candidate.page === null ? "site" : "page"; scope.addEventListener("change", () => actions.change(candidate.id, { scope: scope.value }));
      // 삭제는 펼치지 않아도 줄 끝에서 바로 누를 수 있습니다.
      const remove = document.createElement("button"); remove.textContent = "×"; remove.className = "icon ghost delete"; remove.dataset.action = "remove";
      remove.title = "삭제"; remove.setAttribute("aria-label", `후보 ${candidate.number} 삭제`);
      remove.addEventListener("click", () => actions.remove(candidate.id));
      row.append(scope); details.append(selector, row);
      summary.append(enabledLabel, number, name, count, locate, more, remove); item.append(summary, details);
      return item;
    }
  };
})();
