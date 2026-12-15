// Convention: features default to ENABLED unless `defaultEnabled: false`.
// Default ON: enabled when unset / `!== false`. Opt-in: enabled only when `=== true`.

const FEATURE_DEFS = [
  { key: 'adBlock', label: 'Ad Block', description: '광고 차단', group: 'global' },
  { key: 'domEraser', label: 'DOM 제거/숨기기', description: '우클릭 메뉴로 DOM 요소 제거 또는 숨기기', group: 'global' },
  { key: 'domHideRules', label: 'DOM 숨김 규칙', description: '미리보기로 선택한 영역을 공간 유지 방식으로 숨기고 재적용', group: 'global' },
  { key: 'domCoverer', label: 'DOM 가리기', description: '우클릭한 요소를 같은 위치/크기의 오버레이로 덮어서 가리기', group: 'global' },
  { key: 'domStyleEditor', label: 'DOM 스타일 편집', description: '우클릭 메뉴로 요소 스타일 편집', group: 'global' },
  { key: 'virtualFullscreen', label: '창 내부 전체화면', description: '전체 화면을 창 내부로 제한하기', group: 'global' },
  { key: 'pageUnblock', label: '우클릭·복사 차단 해제', description: '우클릭 메뉴로 현재 페이지의 우클릭·선택·드래그·복사 차단 해제 (Shift+우클릭은 항상 동작)', group: 'global' },
  { key: 'designMode', label: '디자인 모드', description: '우클릭 메뉴로 document.designMode on/off 토글', group: 'global' },
  {
    key: 'corsBypass',
    label: 'CORS Bypass',
    description: '응답에 Access-Control-Allow-Origin: * 추가 (개발용). DevTools MinTool 패널에서도 토글 가능',
    group: 'global',
    defaultEnabled: false,
  },
  { key: 'githubAutoRefresh', label: '자동 새로고침', description: 'PR/알림 페이지 자동 새로고침', group: 'github' },
  { key: 'githubNotificationFilters', label: '알림 필터', description: '알림 페이지에 커스텀 필터 추가', group: 'github' },
  { key: 'githubCommentShortcut', label: '댓글 단축키', description: 'Issue/PR 댓글 편집 단축키', group: 'github' },
  { key: 'githubShortcut', label: 'PR 파일트리 단축키', description: 'PR 파일트리 토글 단축키', group: 'github' },
  { key: 'githubPrCommitAutoEmbed', label: 'PR 커밋 자동 임베드', description: 'PR에 커밋 링크 자동 삽입', group: 'github' },
  { key: 'tossinvest', label: 'TossInvest 가격 범위', description: '주식 페이지에 가격 범위 표시', group: 'site' },
  { key: 'jira', label: 'Jira 복사 컨트롤', description: 'Jira 티켓 복사 버튼 추가', group: 'site' },
];

const FEATURE_GROUPS = [
  { key: 'global', label: '전역' },
  { key: 'github', label: 'GitHub' },
  { key: 'site', label: '사이트별' },
];

const _featureSettingsPromise = chrome.storage.sync.get('features')
  .then(r => r.features || {});

function isFeatureDefaultEnabled(key) {
  const def = FEATURE_DEFS.find((feature) => feature.key === key);
  return def?.defaultEnabled !== false;
}

function resolveFeatureEnabled(features, key) {
  if (isFeatureDefaultEnabled(key)) return features[key] !== false;
  return features[key] === true;
}

async function isFeatureEnabled(key) {
  const features = await _featureSettingsPromise;
  return resolveFeatureEnabled(features, key);
}
