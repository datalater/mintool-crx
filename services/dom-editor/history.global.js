// DOM 편집 모드의 작업 기록입니다. 제거·숨김을 적용하고, 항목별 또는 전체를 되돌립니다.
// 새로고침하면 사라지는 일시 작업만 다룹니다.
(() => {
  const api = mintoolDomEditor;

  api.describeElement = (element) => {
    let text = element.localName;
    if (element.id) text += `#${element.id}`;
    const classes = [...element.classList].filter((name) => !name.startsWith("mintool-")).slice(0, 3);
    if (classes.length) text += `.${classes.join(".")}`;
    const max = api.config.maxDescriptionLength;
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };

  const ACTIONS = {
    remove: {
      label: "제거",
      apply(element) {
        const snapshot = { parent: element.parentNode, nextSibling: element.nextSibling };
        element.remove();
        return snapshot;
      },
      undo(element, { parent, nextSibling }) {
        if (!parent) return;
        // 뒤 형제도 제거된 상태면 끝에 붙입니다.
        parent.insertBefore(element, nextSibling?.parentNode === parent ? nextSibling : null);
      },
    },
    hide: {
      label: "숨김",
      apply(element) {
        const snapshot = {
          hadStyle: element.hasAttribute("style"),
          value: element.style.getPropertyValue("display"),
          priority: element.style.getPropertyPriority("display"),
        };
        element.style.setProperty("display", "none", "important");
        return snapshot;
      },
      undo(element, { hadStyle, value, priority }) {
        if (value) element.style.setProperty("display", value, priority);
        else element.style.removeProperty("display");
        if (!hadStyle && !element.getAttribute("style")) element.removeAttribute("style");
      },
    },
  };

  api.createHistory = () => {
    let entries = [];
    let nextNumber = 1;

    return {
      get entries() { return entries; },
      apply, undo, undoAll, count, isHidden,
    };

    function apply(action, element) {
      const description = api.describeElement(element);
      const snapshot = ACTIONS[action].apply(element);
      const entry = { id: nextNumber, number: nextNumber++, action, label: ACTIONS[action].label, element, description, snapshot };
      entries.push(entry);
      return entry;
    }

    function undo(id) {
      const entry = entries.find((item) => item.id === id);
      if (!entry) return;
      ACTIONS[entry.action].undo(entry.element, entry.snapshot);
      entries = entries.filter((item) => item !== entry);
    }

    function undoAll() {
      [...entries].reverse().forEach((entry) => undo(entry.id));
    }

    function count(action) {
      return entries.filter((entry) => entry.action === action).length;
    }

    function isHidden(element) {
      return entries.some((entry) => entry.action === "hide" && entry.element === element);
    }
  };
})();
