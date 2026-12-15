// DOM 편집 모드 패널(shell) 안의 "DOM 편집" 탭 화면입니다. 상태는 갖지 않고, 그리기만 합니다.
// id는 "DOM 항상 숨기기" 탭과 같은 shadow root를 쓰므로 edit- 접두사를 붙입니다.
(() => {
  const api = mintoolDomEditor;

  api.createEditViewUi = (shell) => {
    const view = document.createElement("div");
    view.className = "view";
    view.dataset.view = "edit";
    view.innerHTML = `
      <style>
        .edit-section { border-top:1px solid var(--line);padding:8px 0; }
        #edit-current { display:block;font:11px/1.4 monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:16px; }
        .edit-actions { display:flex;gap:4px;margin-top:6px; } .edit-actions button { flex:1; }
        kbd { font:10px monospace;color:var(--muted); }
        #edit-entries { list-style:none;margin:0;padding:0;max-height:220px;overflow:auto; }
        #edit-entries li { display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;gap:5px;align-items:center;min-height:28px;border-bottom:1px solid var(--line); }
        #edit-entries li.empty { display:block;color:var(--muted);font-size:11px;padding:4px 0;border:none; }
        .edit-number { font-size:10px;font-weight:600;color:var(--muted); } .edit-kind { font-size:11px; }
        .edit-name { font:11px/1.4 monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis; }
      </style>
      <div class="body">
        <div class="edit-section">
          <div class="section-label"><span>현재 선택</span></div>
          <code id="edit-current"></code>
          <div class="toolbar">
            <button id="edit-parent" class="icon ghost" aria-label="부모 요소 선택" title="부모 요소 (↑)">↑</button>
            <button id="edit-child" class="icon ghost" aria-label="자식 요소 선택" title="자식 요소 (↓)">↓</button>
            <button id="edit-prev" class="icon ghost" aria-label="이전 형제 선택" title="이전 형제 (←)">←</button>
            <button id="edit-next" class="icon ghost" aria-label="다음 형제 선택" title="다음 형제 (→)">→</button>
            <span class="spacer"></span>
            <button id="edit-lock" class="ghost" aria-pressed="false" title="대상 고정 (F2)">고정</button>
          </div>
          <div class="edit-actions">
            <button id="edit-remove" title="요소를 지웁니다. (Delete)">제거 <kbd>Del</kbd></button>
            <button id="edit-hide" title="요소를 가립니다. (H)">숨김 <kbd>H</kbd></button>
            <button id="edit-style" title="스타일 편집기를 엽니다. (S)">스타일 <kbd>S</kbd></button>
            <button id="edit-copy" title="HTML과 스타일을 함께 복사합니다. (C, ⌘C)">복사 <kbd>C</kbd></button>
          </div>
        </div>
        <div class="edit-section">
          <div class="section-label"><span>작업 <span id="edit-count">0</span></span></div>
          <ul id="edit-entries"></ul>
          <div class="utilities">
            <details><summary>도움말</summary>
              <ul class="help-list">
                <li>클릭하면 고정되고, 버튼이나 단축키로 편집합니다.</li>
                <li>복사한 내용은 CodePen에 붙여 넣으면 스타일까지 들어갑니다.</li>
                <li>새로고침하면 모두 원래대로 돌아옵니다.</li>
              </ul>
              <p class="keys">↑↓ 부모·자식 · ←→ 형제 · F2 고정 · Esc 닫기</p>
            </details>
          </div>
        </div>
      </div>
      <footer class="footer">
        <div id="edit-status" class="status" role="status" aria-live="polite"></div>
        <div class="footer-actions"><span class="spacer"></span><button id="edit-undo-all" class="ghost">모두 되돌리기</button><button id="edit-done">닫기</button></div>
      </footer>`;
    shell.views.append(view);
    const get = (id) => shell.get(`edit-${id}`);

    return {
      get,
      status(text, { error = false } = {}) { get("status").textContent = text; get("status").dataset.error = String(error); },
      showFrozen(value) {
        get("lock").textContent = value ? "고정됨" : "고정";
        get("lock").title = value ? "고정 해제 (F2)" : "대상 고정 (F2)";
        get("lock").setAttribute("aria-pressed", String(value));
      },
      showSelection({ target, canParent, canChild, canPrev, canNext, canHide, canStyle }) {
        const description = target ? api.describeElement(target) : "";
        if (target) get("current").replaceChildren(api.renderElementLabel(target));
        else get("current").textContent = "요소를 가리키세요.";
        get("current").dataset.empty = String(!target);
        get("current").title = description;
        get("parent").disabled = !canParent;
        get("child").disabled = !canChild;
        get("prev").disabled = !canPrev;
        get("next").disabled = !canNext;
        get("remove").disabled = !description;
        get("hide").disabled = !description || !canHide;
        get("style").disabled = !description || !canStyle;
        get("copy").disabled = !description;
      },
      showEntries(entries, onUndo) {
        get("count").textContent = String(entries.length);
        get("undo-all").disabled = !entries.length;
        shell.setMeta(`작업 ${entries.length}`);
        if (!entries.length) {
          const empty = document.createElement("li"); empty.className = "empty"; empty.textContent = "아직 작업이 없습니다.";
          get("entries").replaceChildren(empty); return;
        }
        get("entries").replaceChildren(...[...entries].reverse().map((entry) => createEntryRow(entry, onUndo)));
      },
      remove() { view.remove(); },
    };
  };

  function createEntryRow(entry, onUndo) {
    const item = document.createElement("li");
    const number = document.createElement("strong"); number.className = "edit-number"; number.textContent = `#${entry.number}`;
    const kind = document.createElement("span"); kind.className = "edit-kind"; kind.textContent = entry.label;
    const name = document.createElement("code"); name.className = "edit-name"; name.textContent = entry.description; name.title = entry.description;
    const undo = document.createElement("button"); undo.className = "icon ghost"; undo.textContent = "↶";
    undo.title = "되돌립니다."; undo.setAttribute("aria-label", `#${entry.number} 되돌리기`);
    undo.addEventListener("click", () => onUndo(entry.id));
    item.append(number, kind, name, undo);
    return item;
  }
})();
