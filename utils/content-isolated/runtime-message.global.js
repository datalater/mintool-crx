// 확장 프로그램을 다시 불러오면 이미 열린 탭의 content script는 연결이 끊겨
// chrome.runtime.sendMessage가 "Extension context invalidated"를 동기적으로 던집니다.
// 응답이 필요 없는 알림성 메시지는 이 함수로 보내 에러 없이 무시합니다.
function sendRuntimeMessageSafely(message) {
  if (!chrome.runtime?.id) return;

  try {
    chrome.runtime.sendMessage(message).catch(() => {});
  } catch (error) {
    // context invalidated: 페이지를 새로고침하면 새 content script가 붙습니다.
  }
}
