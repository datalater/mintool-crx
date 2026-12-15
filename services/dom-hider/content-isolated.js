// DOM 항상 숨기기: 저장된 규칙을 페이지에 적용하고, DOM 편집 모드 패널의 "DOM 항상 숨기기" 탭에
// 편집 시작/종료 훅을 제공합니다. 패널 자체는 services/dom-editor/content-isolated.js가 엽니다.
(() => {
  const api = mintoolDomHider;
  const config = api.config;
  const persisted = api.createHideSheet("saved");
  const markers = api.createMarkers();
  let editing = false;
  let draftActive = false;
  let revision = 0;

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    // 팝업의 "열기"는 DOM 편집 모드 패널을 숨기기 탭으로 엽니다.
    if (message.action === config.startAction) {
      mintoolDomEditor.open({ tab: "hide" }).then(() => respond({ ok: true }), (error) => respond({ ok: false, error: error.message }));
      return true;
    }
    if (message.action === config.navigationAction) {
      closeEditor();
      refresh().catch(report);
    }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if ((area === "local" && changes[config.storageKey]) || (area === "sync" && changes.features)) refresh().catch(report);
  });
  window.addEventListener("popstate", () => { closeEditor(); refresh().catch(report); });
  refresh().catch(report);

  /** 숨기기 탭을 열 때 호출합니다. 저장 규칙을 돌려주고, 탭이 닫힐 때까지 표시 점을 멈춥니다. */
  api.beginEditing = async () => {
    const [stored, { features = {} }] = await Promise.all([
      chrome.storage.local.get(config.storageKey), chrome.storage.sync.get("features"),
    ]);
    if (features[config.featureKey] === false) throw new Error("설정에서 DOM 항상 숨기기를 켜주세요.");
    editing = true;
    markers.suspend(true);
    const rules = Array.isArray(stored[config.storageKey]) ? stored[config.storageKey] : [];
    return { rules, storageSnapshot: stored };
  };

  api.endEditing = () => {
    editing = false;
    api.setDraftActive(false);
    markers.suspend(false);
  };

  /** 숨기기 탭이 보이는 동안에는 저장된 CSS 대신 초안 미리보기만 보여줍니다. */
  api.setDraftActive = (value) => {
    draftActive = value;
    persisted.element.disabled = editing && draftActive;
  };

  api.refresh = refresh;

  function closeEditor() {
    if (editing) mintoolDomEditor.close?.();
  }

  async function refresh() {
    const version = ++revision;
    const [stored, { features = {} }] = await Promise.all([
      chrome.storage.local.get(config.storageKey), chrome.storage.sync.get("features"),
    ]);
    if (version !== revision) return;
    mintoolDomEditor.updateHideStorage?.(stored);
    if (features[config.featureKey] === false) {
      closeEditor(); persisted.set([]); markers.setRules([]); return;
    }
    const rules = Array.isArray(stored[config.storageKey]) ? stored[config.storageKey] : [];
    const active = api.rulesForUrl(rules, location.href);
    persisted.set(active.map((rule) => rule.selector));
    markers.setRules(active);
    persisted.element.disabled = editing && draftActive;
  }

  function report(error) {
    console.warn("[MinTool] 숨김 규칙을 적용하지 못했습니다", error);
  }
})();
