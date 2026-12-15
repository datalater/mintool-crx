// "모두 초기화" 메뉴 대상 기능을 프레임별로 등록하는 레지스트리입니다.
// 각 기능은 { getSummary, reset }을 등록합니다.
// - getSummary(): 켜져 있으면 메뉴에 보일 짧은 이름(예: "outline", "제거 2개"), 아니면 null
// - reset(): 기능을 끄고 원래 상태로 되돌림
// 여러 manifest 항목에서 이 파일을 읽을 수 있으므로 기존 등록을 유지합니다.
var MINTOOL_RESETTABLES = globalThis.MINTOOL_RESETTABLES || [];

function registerMintoolResettable(resettable) {
  MINTOOL_RESETTABLES.push(resettable);
}

function collectMintoolResetSummary() {
  return MINTOOL_RESETTABLES.map(getResettableSummarySafely).filter(Boolean);
}

function getResettableSummarySafely(resettable) {
  try {
    return resettable.getSummary();
  } catch (error) {
    return null;
  }
}

function resetMintoolResettables() {
  MINTOOL_RESETTABLES.forEach((resettable) => {
    try {
      resettable.reset();
    } catch (error) {
      console.warn("[MinTool] reset failed", error);
    }
  });
}
