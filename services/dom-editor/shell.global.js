// DOM 편집 모드의 공통 패널 껍데기입니다.
// 요소 선택 영역(shield), 대상 테두리(outline), 제목 자리의 탭 선택(select), 접기/닫기를 갖고
// 각 탭(DOM 항상 숨기기, DOM 편집)은 #views 안에 자기 화면을 붙입니다.
(() => {
  const api = mintoolDomEditor;

  const BASE_CSS = `
    :host { --accent:#345edb;--line:#e7eaf0;--ink:#263247;--muted:#667085;--small:11px; }
    * { box-sizing:border-box; } [hidden] { display:none!important; }
    .shield { position:fixed;inset:0;pointer-events:auto;cursor:crosshair;outline:none; }
    .outline { position:fixed;pointer-events:none;border:1px solid var(--accent);color:#fff;
      font:600 11px/18px system-ui;text-shadow:0 0 3px var(--accent),0 0 3px var(--accent); }
    :host([data-tab=edit]) .outline { border-width:2px;background:color-mix(in srgb, var(--accent) 8%, transparent); }
    .panel { position:fixed;right:12px;top:12px;width:min(${api.config.panelWidth}px,calc(100vw - 16px));
      max-height:calc(100vh - 16px);display:flex;flex-direction:column;pointer-events:auto;
      background:#fff;color:var(--ink);border:1px solid #d9dee8;border-radius:8px;
      box-shadow:0 4px 20px #17233b18;font:12px/1.4 system-ui,sans-serif;overflow:hidden; }
    .header { display:flex;align-items:center;gap:6px;padding:7px 9px;flex:none;user-select:none; }
    p { margin:5px 0; }
    button,input,select { font:inherit;color:inherit; } button { cursor:pointer; }
    button,select,input[type=text] { border:1px solid #dce1e9;background:#fff;border-radius:4px;min-height:26px; }
    button { padding:3px 8px; } button:hover:not(:disabled) { background:#f0f3f8; }
    button:disabled,select:disabled { opacity:.4;cursor:default; }
    button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible { outline:2px solid var(--accent);outline-offset:1px; }
    #tab { flex:1;min-width:0;font-weight:600;font-size:13px;border-color:transparent;background:transparent;padding:2px 4px;cursor:pointer; }
    #tab:hover { background:#f0f3f8; }
    .icon { padding:0;width:26px;min-width:26px;display:inline-grid;place-items:center; }
    .ghost { border-color:transparent;background:transparent;color:var(--muted); }
    button.primary { color:white;background:var(--accent);border-color:var(--accent); }
    button.primary:hover:not(:disabled) { filter:brightness(.9);background:var(--accent); }
    button[aria-pressed=true] { color:var(--accent);background:color-mix(in srgb, var(--accent) 10%, white); }
    .views { display:flex;flex-direction:column;min-height:0;flex:1; }
    .view { display:flex;flex-direction:column;min-height:0;flex:1; }
    .body { overflow:auto;min-height:0;padding:0 10px 8px; }
    .section-label { display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:var(--small);margin-bottom:4px; }
    .toolbar { display:flex;align-items:center;gap:3px;margin-top:4px; } .spacer { flex:1; }
    .footer { flex:none;border-top:1px solid var(--line);padding:7px 10px;background:#fff; }
    .footer-actions { display:flex;gap:5px;align-items:center; }
    .status { font-size:var(--small);color:var(--muted);margin-bottom:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis; }
    .status:empty { display:none; }
    .status[data-error=true] { color:#b42318;white-space:normal;overflow-wrap:anywhere; }
    .outline-badge:empty { display:none; }
    .target-label { position:absolute;left:-1px;bottom:100%;margin-bottom:3px;padding:1px 6px;white-space:nowrap;
      background:#fff;border:1px solid #d9dee8;border-radius:3px;box-shadow:0 1px 4px #17233b26;text-shadow:none;
      font:11px/16px ui-monospace,SFMono-Regular,Menlo,monospace; }
    .target-label:empty { display:none; }
    .target-label[data-below=true] { bottom:auto;top:100%;margin:3px 0 0; }
    .el-tag { color:#881280; } .el-id { color:#b35900; } .el-class { color:#1a1aa6; } .el-size { color:#667085;margin-left:6px; }
    .utilities { display:flex;gap:12px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:6px;margin-top:6px; }
    details { min-width:0;font-size:var(--small);color:var(--muted); }
    details[open] { width:100%; } summary { cursor:pointer;min-height:24px;line-height:24px; }
    .help-list { margin:2px 0 6px;padding-left:16px; } .help-list li { margin:2px 0; }
    .keys { margin:4px 0;color:var(--ink); }
    code[data-empty=true] { font-family:inherit;color:var(--muted); }
    .collapsed-meta { font-size:10px;color:var(--muted); }
    .sr-only { position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%); }
  `;

  api.isOwnUi = (node) => node instanceof Element && !!node.closest(`[${mintoolDomHider.config.uiAttribute}]`);

  /** DevTools처럼 tag(보라) #id(주황) .class(파랑)를 색으로 나눈 이름을 만듭니다. */
  api.renderElementLabel = (element, { withSize = false } = {}) => {
    const fragment = document.createDocumentFragment();
    const add = (className, text) => {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = text;
      fragment.append(span);
    };
    add("el-tag", element.localName);
    if (element.id) add("el-id", `#${element.id}`);
    [...element.classList].filter((name) => !name.startsWith("mintool-")).slice(0, 3).forEach((name) => add("el-class", `.${name}`));
    if (withSize) {
      const rect = element.getBoundingClientRect();
      add("el-size", `${Math.round(rect.width)} × ${Math.round(rect.height)}`);
    }
    return fragment;
  };

  api.createShell = ({ tabs, onTabChange, onClose }) => {
    const config = api.config;
    const host = document.createElement("div");
    host.id = config.hostId;
    // DOM 항상 숨기기와 같은 속성을 붙여 이 UI를 선택 대상과 숨김 규칙에서 뺍니다.
    host.setAttribute(mintoolDomHider.config.uiAttribute, "dom-mode");
    host.style.cssText = `all:initial;position:fixed;inset:0;z-index:${config.panelZIndex};pointer-events:none`;
    // 저장된 규칙에는 다른 사이트 정보도 있으므로 페이지 스크립트가 읽지 못하게 닫힌 shadow root를 씁니다.
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `
      <style>${BASE_CSS}</style>
      <div class="shield" tabindex="0" aria-label="요소 선택 영역"></div>
      <div class="outline" hidden><span class="outline-badge"></span><span class="target-label"></span></div>
      <section class="panel" role="dialog" aria-label="${config.menuTitle}">
        <header class="header" title="드래그하여 이동">
          <span aria-hidden="true">⠿</span>
          <select id="tab" data-no-drag aria-label="${config.menuTitle} 종류"></select>
          <span id="collapsed-meta" class="collapsed-meta" hidden></span>
          <button id="collapse" class="icon ghost" data-no-drag aria-expanded="true" aria-label="패널 접기" title="패널 접기">−</button>
          <button id="shell-close" class="icon ghost" data-no-drag aria-label="닫기" title="닫기 (Esc)">×</button>
        </header>
        <div id="views" class="views"></div>
      </section>`;
    document.documentElement.append(host);
    const get = (id) => root.getElementById(id);
    let dragging = false;
    const drag = makeDraggable(root.querySelector(".panel"), {
      handle: root.querySelector(".header"), keepInViewport: true, margin: config.viewportMargin,
      onDragChange(value) { dragging = value; },
    });

    get("tab").replaceChildren(...tabs.map(createTabOption));
    get("tab").addEventListener("change", () => { onTabChange(get("tab").value); focusPage(); });
    get("shell-close").addEventListener("click", onClose);
    get("collapse").addEventListener("click", toggleCollapse);
    // 패널 조작이 페이지 클릭 핸들러로 새지 않게 막습니다.
    for (const type of ["pointerdown", "pointerup", "click", "dblclick", "auxclick", "contextmenu"]) {
      host.addEventListener(type, (event) => event.stopPropagation());
    }

    /** 셀렉트박스를 고른 뒤 화살표가 셀렉트박스 값 대신 DOM 순회로 가도록 포커스를 페이지로 돌립니다. */
    function focusPage() {
      root.querySelector(".shield").focus({ preventScroll: true });
    }

    return {
      host, root, get, focusPage, isDragging: () => dragging,
      shield: root.querySelector(".shield"), outline: root.querySelector(".outline"), views: get("views"),
      setTab(tabId) {
        const tab = tabs.find((item) => item.id === tabId);
        get("tab").value = tabId;
        host.dataset.tab = tabId;
        host.style.setProperty("--accent", tab.accent);
        root.querySelectorAll(".view").forEach((view) => { view.hidden = view.dataset.view !== tabId; });
      },
      setTabSwitchEnabled(enabled) { get("tab").disabled = !enabled; },
      /** 대상 테두리 왼쪽 위 번호(#1 등). 숨기기 탭이 후보 번호를 보여줄 때 씁니다. */
      setOutlineBadge(text) { root.querySelector(".outline-badge").textContent = text; },
      /** 대상 테두리 위에 색을 입힌 요소 이름과 크기를 띄웁니다. */
      showTargetLabel(element) {
        const label = root.querySelector(".target-label");
        if (!element) { label.replaceChildren(); return; }
        label.replaceChildren(api.renderElementLabel(element, { withSize: true }));
        label.dataset.below = String(element.getBoundingClientRect().top < 24);
      },
      setMeta(text) { get("collapsed-meta").textContent = text; },
      remove() { drag?.destroy(); host.remove(); },
    };

    function createTabOption(tab) {
      const option = document.createElement("option");
      option.value = tab.id;
      option.textContent = tab.available ? tab.label : `${tab.label} (설정에서 꺼짐)`;
      option.disabled = !tab.available;
      return option;
    }

    function toggleCollapse() {
      const collapsed = !get("views").hidden;
      get("views").hidden = collapsed;
      get("collapsed-meta").hidden = !collapsed;
      get("collapse").textContent = collapsed ? "+" : "−";
      get("collapse").title = collapsed ? "패널 펼치기" : "패널 접기";
      get("collapse").setAttribute("aria-label", get("collapse").title);
      get("collapse").setAttribute("aria-expanded", String(!collapsed));
      drag?.clamp();
    }
  };
})();
