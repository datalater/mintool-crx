// 화면에서 요소를 고르는 공통 선택 엔진입니다. (DOM 편집 모드의 두 탭이 함께 씀)
// - 마우스 hover로 대상 선택, F2로 대상 고정
// - 키보드로 트리 전체 순회: ↑ 부모, ↓ 자식(다녀온 자식 우선, 없으면 첫 자식), ←/→ 이전/다음 형제
//   형제 줄 끝에서는 조상의 다음/이전 형제로 넘어가 막히지 않습니다.
//   키보드·버튼으로 옮기면 대상이 자동 고정되어, 마우스가 살짝 움직여도 바뀌지 않습니다.
// - shield: 페이지 위를 덮어 클릭을 가로채는 요소, host: 모드 UI 전체(hit-test에서 잠시 숨김)
// - outline: 현재 대상 위치에 그리는 테두리
// 동작(추가, 제거 등)과 패널 UI는 각 모드가 맡습니다.
function createTargetPicker({ shield, host, outline, selectable, isBlocked = () => false, onChange = () => {}, onFreezeChange = () => {}, onPosition = () => {} }) {
  const events = new AbortController();
  const ARROW_MOVES = {
    ArrowUp: () => selectParent(),
    ArrowDown: () => selectChild(),
    ArrowLeft: () => selectSibling(-1),
    ArrowRight: () => selectSibling(1),
  };
  let target = null;
  let innerTargets = [];
  let frozen = false;
  let pointer = null;
  let pendingFrame = null;

  listen(shield, "pointermove", (event) => {
    if (isBlocked() || frozen) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (pendingFrame === null) pendingFrame = requestAnimationFrame(pickAtPointer);
  });
  listen(window, "scroll", position, { capture: true, passive: true });
  listen(window, "resize", position);

  return {
    get target() { return target; },
    get frozen() { return frozen; },
    canSelectParent: () => !!target && selectable(target.parentElement),
    canSelectChild: () => !!findChild(),
    canSelectSibling: (direction) => !!findSibling(direction),
    select, setTarget, flushPointer, pickAt, elementAt, selectParent, selectChild, selectSibling, setFrozen, toggleFreeze, clear, position, handleKey, destroy,
  };

  function listen(element, type, handler, extra = {}) {
    element.addEventListener(type, handler, { ...extra, signal: events.signal });
  }

  function pickAtPointer() {
    pendingFrame = null;
    if (!pointer || isBlocked()) return;
    // shield가 iframe 클릭을 가로채므로, 모드 UI만 hit-test에서 잠시 빼면 됩니다.
    const element = elementAt(pointer.x, pointer.y);
    if (element !== target) { innerTargets = []; select(element); }
  }

  /** 좌표 아래의 페이지 요소를 돌려줍니다. 대상은 바꾸지 않습니다. */
  function elementAt(x, y) {
    // shield가 iframe 클릭을 가로채므로, 모드 UI만 hit-test에서 잠시 빼면 됩니다.
    host.style.display = "none";
    try {
      let element = document.elementFromPoint(x, y);
      while (element && !(element instanceof HTMLElement || element instanceof SVGElement)) element = element.parentElement;
      // 아이콘 안쪽 path를 가리켜도 바깥 <svg>를 고릅니다. 안쪽은 ↓로 들어갑니다.
      if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) return element.closest("svg") || element;
      return element;
    } finally {
      host.style.removeProperty("display");
    }
  }

  /** 대기 중인 hover 선택을 즉시 반영합니다. (클릭 직전 호출) */
  function flushPointer() {
    if (pendingFrame === null) return;
    cancelAnimationFrame(pendingFrame);
    pickAtPointer();
  }

  /** 클릭한 위치의 요소를 고정 여부와 상관없이 즉시 선택합니다. */
  function pickAt(x, y) {
    if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
    pointer = { x, y };
    pickAtPointer();
  }

  function select(element) {
    target = selectable(element) ? element : null;
    onChange(target);
    position();
  }

  /** onChange 없이 대상만 바꿉니다. (목록에서 위치 보기 등) */
  function setTarget(element) {
    target = element || null;
    innerTargets = [];
    position();
  }

  function selectParent() {
    if (!target || !selectable(target.parentElement)) return;
    innerTargets.push(target);
    navigateTo(target.parentElement);
  }

  function selectChild() {
    const child = findChild();
    if (!child) return;
    if (child === innerTargets[innerTargets.length - 1]) innerTargets.pop();
    navigateTo(child);
  }

  function navigateTo(element) {
    select(element);
    if (!frozen) setFrozen(true);
  }

  /** ↑로 올라왔던 자식이 있으면 그쪽으로, 없으면 고를 수 있는 첫 자식으로 내려갑니다. */
  function findChild() {
    if (!target) return null;
    const visited = innerTargets[innerTargets.length - 1];
    if (visited?.isConnected && visited.parentElement === target) return visited;
    return [...target.children].find(selectable) || null;
  }

  /** direction: -1 이전 형제, 1 다음 형제. 고를 수 없는 형제(script 등)는 건너뜁니다. */
  function selectSibling(direction) {
    const sibling = findSibling(direction);
    if (!sibling) return;
    innerTargets = [];
    navigateTo(sibling);
  }

  /** 형제가 없으면 조상으로 올라가며 그 조상의 형제를 찾습니다. (문서 끝에서만 멈춤) */
  function findSibling(direction) {
    for (let node = target; node && node !== document.documentElement; node = node.parentElement) {
      const sibling = findSiblingOf(node, direction);
      if (sibling) return sibling;
    }
    return null;
  }

  function findSiblingOf(node, direction) {
    const step = direction < 0 ? "previousElementSibling" : "nextElementSibling";
    let sibling = node[step];
    while (sibling && !selectable(sibling)) sibling = sibling[step];
    return sibling || null;
  }

  function setFrozen(value) {
    frozen = value;
    onFreezeChange(frozen);
  }

  function toggleFreeze() {
    setFrozen(!frozen);
  }

  function clear() {
    target = null;
    innerTargets = [];
    position();
  }

  function position() {
    outline.hidden = !target?.isConnected;
    if (!outline.hidden) {
      const rect = target.getBoundingClientRect();
      outline.hidden = !rect.width || !rect.height;
      Object.assign(outline.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    }
    onPosition(outline.hidden ? null : target);
  }

  /** F2(고정)와 화살표(트리 순회)를 처리하면 true를 반환합니다. 입력 컨트롤 안에서는 화살표를 무시합니다. */
  function handleKey(event, { inControl = false } = {}) {
    if (event.key === "F2") { stop(event); toggleFreeze(); return true; }
    const move = ARROW_MOVES[event.key];
    if (inControl || !move || event.metaKey || event.ctrlKey || event.altKey) return false;
    stop(event);
    move();
    return true;
  }

  function stop(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function destroy() {
    events.abort();
    if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
  }
}

/** 이벤트가 select/input/textarea 안에서 일어났는지 확인합니다. (shadow root 포함) */
function isEventInFormControl(event, root) {
  return [root?.activeElement, ...event.composedPath()].some((node) =>
    node instanceof HTMLSelectElement || node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement);
}
