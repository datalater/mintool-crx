// "모두 초기화" 메뉴: 탭 안의 모든 프레임에서 MinTool로 켠 것을 끕니다. (service worker)
// 우클릭 시 각 프레임이 보고한 요약을 탭/프레임별로 모아 메뉴 이름에 표시합니다.
// DOM 가리기와 숨기기 모드 저장 규칙은 사용자가 유지하려는 설정이라 대상이 아닙니다.
var MINTOOL_RESET_CONFIG = Object.freeze({
  menuId: "reset-all",
  baseTitle: "모두 초기화",
  maxTitleItems: 4,
  // 북마클릿 끄기에 registry가 필요하므로 초기화 직전에 주입합니다.
  injectFiles: [
    "utils/content-isolated/popup.global.js",
    "services/bookmarklets/toggle-state.global.js",
    "services/bookmarklets/view-grid.global.js",
    "services/bookmarklets/registry.global.js",
  ],
});

/** tabId -> Map(frameId -> 요약 문자열 배열) */
const resetSummaryByTab = new Map();

function createResetMenu(parentId) {
  chrome.contextMenus.create({
    id: MINTOOL_RESET_CONFIG.menuId,
    parentId,
    title: formatResetMenuTitle([]),
    contexts: ["all"],
    enabled: false,
  });
}

function formatResetMenuTitle(items) {
  const { baseTitle, maxTitleItems } = MINTOOL_RESET_CONFIG;
  if (items.length === 0) return `${baseTitle} (없음)`;
  const shown = items.slice(0, maxTitleItems).join(", ");
  const rest = items.length - maxTitleItems;
  return rest > 0 ? `${baseTitle} (${shown} 외 ${rest}개)` : `${baseTitle} (${shown})`;
}

function getTabResetItems(tabId) {
  const frames = resetSummaryByTab.get(tabId);
  if (!frames) return [];
  return [...new Set([...frames.values()].flat())];
}

function updateResetMenu(tabId) {
  const items = getTabResetItems(tabId);
  chrome.contextMenus
    .update(MINTOOL_RESET_CONFIG.menuId, {
      title: formatResetMenuTitle(items),
      enabled: items.length > 0,
    })
    .catch(() => {});
}

function recordResetSummary(sender, summary) {
  const tabId = sender.tab?.id;
  if (!Number.isInteger(tabId)) return;
  if (!resetSummaryByTab.has(tabId)) resetSummaryByTab.set(tabId, new Map());
  resetSummaryByTab.get(tabId).set(sender.frameId || 0, summary || []);
  updateResetMenu(tabId);
}

async function resetAllInTab(tabId) {
  const target = { tabId, allFrames: true };

  try {
    await chrome.scripting.executeScript({ target, files: MINTOOL_RESET_CONFIG.injectFiles });
    await chrome.scripting.executeScript({
      target,
      func: () => {
        if (typeof resetMintoolResettables === "function") resetMintoolResettables();
      },
    });
  } catch (error) {
    console.warn("[background] reset all failed", error);
  }

  resetSummaryByTab.delete(tabId);
  updateResetMenu(tabId);
}

chrome.tabs.onRemoved.addListener((tabId) => {
  resetSummaryByTab.delete(tabId);
});

chrome.webNavigation.onCommitted.addListener(({ tabId, frameId }) => {
  if (frameId === 0) {
    resetSummaryByTab.delete(tabId);
    return;
  }
  resetSummaryByTab.get(tabId)?.delete(frameId);
});
