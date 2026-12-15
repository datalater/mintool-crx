// DOM 편집 탭의 "복사": 고른 요소를 다른 곳(CodePen 등)에 붙여 넣어도 같은 모양이 나오게 복사합니다.
// - 일반 요소: <style> + HTML. 각 요소에 mt-N 클래스를 붙이고, 계산된 스타일 중
//   브라우저 기본값과 부모에게서 그대로 물려받는 값은 빼고 적습니다. ::before/::after도 포함합니다.
// - <svg>: 단독 SVG 파일로 쓸 수 있게 xmlns, currentColor 등 실제 색, 참조하는 <symbol>을 넣습니다.
// 한계: :hover 같은 상태 스타일, 웹폰트(@font-face), 미디어쿼리는 옮기지 못합니다.
(() => {
  const api = mintoolDomEditor;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CLASS_PREFIX = "mt-";
  const MAX_ELEMENTS = 1500;
  // 부모에게서 물려받는 속성입니다. 부모와 값이 같으면 적지 않습니다.
  const INHERITED = new Set([
    "color", "cursor", "direction", "visibility", "white-space", "word-break", "word-spacing", "overflow-wrap",
    "letter-spacing", "line-height", "quotes", "tab-size", "text-align", "text-align-last", "text-indent",
    "text-transform", "text-shadow", "text-rendering", "text-wrap", "hyphens", "writing-mode", "caret-color",
    "list-style-type", "list-style-position", "list-style-image", "border-collapse", "border-spacing", "empty-cells",
    "font-family", "font-size", "font-style", "font-weight", "font-variant", "font-stretch", "font-feature-settings",
    "font-kerning", "font-optical-sizing", "font-variation-settings", "font-synthesis", "font-size-adjust",
    "-webkit-font-smoothing", "-webkit-text-fill-color", "-webkit-text-stroke-color", "-webkit-text-stroke-width",
    "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
    "stroke-opacity", "stroke-dasharray", "stroke-dashoffset", "stroke-miterlimit", "paint-order",
    "pointer-events", "orphans", "widows", "image-rendering", "user-select", "-webkit-user-select",
  ]);
  // 같은 내용을 물리 속성으로 이미 적는 논리 속성, 크기 따라 매번 달라지는 값, SVG 도형 속성(attribute로 남음)은 뺍니다.
  const SKIPPED = /^(block-size|inline-size|(min|max)-(block|inline)-size|transform-origin|perspective-origin|-webkit-locale|d|x|y|cx|cy|r|rx|ry)$|^(margin|padding|border|inset)-(block|inline)|^border-(start|end)-|^--/;
  const REPLACED = new Set(["img", "svg", "video", "canvas", "iframe", "input", "textarea", "select", "embed", "object"]);
  // SVG 단독 복사에서 실제 값으로 적는 칠 속성과 그 기본값입니다. (기본값이면 생략)
  const SVG_PAINT_DEFAULTS = {
    color: "rgb(0, 0, 0)", fill: "rgb(0, 0, 0)", stroke: "none", "stroke-width": "1px", opacity: "1",
    "fill-opacity": "1", "stroke-opacity": "1", "stroke-linecap": "butt", "stroke-linejoin": "miter",
  };
  // currentColor로 계산되는 색 속성입니다. 글자색과 같으면 적지 않아도 같은 색이 됩니다.
  const CURRENT_COLOR_DERIVED = /-color$|^-webkit-text-(fill|stroke)-color$/;
  // 네 변이 같으면 줄여 쓰는 속성입니다. [줄임 속성, 네 변 속성]
  const SHORTHANDS = [
    ["margin", ["margin-top", "margin-right", "margin-bottom", "margin-left"]],
    ["padding", ["padding-top", "padding-right", "padding-bottom", "padding-left"]],
    ["border-width", ["border-top-width", "border-right-width", "border-bottom-width", "border-left-width"]],
    ["border-style", ["border-top-style", "border-right-style", "border-bottom-style", "border-left-style"]],
    ["border-color", ["border-top-color", "border-right-color", "border-bottom-color", "border-left-color"]],
    ["border-radius", ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"]],
    ["gap", ["row-gap", "column-gap"]],
  ];

  /** 복사할 대상을 정합니다. SVG 안쪽 부품이면 바깥 <svg> 전체를 복사합니다. */
  api.resolveCopyTarget = (element) =>
    element instanceof SVGElement && !(element instanceof SVGSVGElement) ? element.closest("svg") || element : element;

  api.copyElement = async (element) => {
    const target = api.resolveCopyTarget(element);
    const isSvg = target instanceof SVGSVGElement;
    const text = isSvg ? serializeSvg(target) : serializeWithStyles(target);
    await writeClipboard(text);
    return { kind: isSvg ? "SVG" : "HTML+스타일", size: text.length, target };
  };

  function serializeWithStyles(root) {
    const sources = [root, ...root.querySelectorAll("*")];
    if (sources.length > MAX_ELEMENTS) throw new Error(`요소가 너무 많습니다 (${sources.length}개). 더 작은 범위를 고르세요.`);
    const clone = root.cloneNode(true);
    const copies = [clone, ...clone.querySelectorAll("*")];
    const defaults = createDefaultStyles();
    const rules = [];
    try {
      sources.forEach((source, index) => {
        const className = `${CLASS_PREFIX}${index}`;
        rules.push(...buildRules(source, className, index === 0, defaults));
        cleanCopy(copies[index], source, className);
      });
    } finally {
      defaults.remove();
    }
    clone.querySelectorAll("script, noscript, template").forEach((node) => node.remove());
    [clone, ...clone.querySelectorAll("svg")].filter((node) => node instanceof SVGSVGElement).forEach(inlineUseReferences);
    return `<style>\n${rules.join("\n")}\n</style>\n${clone.outerHTML}\n`;
  }

  function buildRules(element, className, isRoot, defaults) {
    const style = getComputedStyle(element);
    const parentStyle = isRoot || !element.parentElement ? null : getComputedStyle(element.parentElement);
    const rules = [];
    const declarations = diffStyle(style, defaults.get(element), parentStyle, (property, value) =>
      ["width", "height"].includes(property) && isAutoSize(element, property, value));
    if (declarations.size) rules.push(formatRule(`.${className}`, declarations));
    for (const pseudo of ["::before", "::after"]) {
      const pseudoStyle = getComputedStyle(element, pseudo);
      if (["none", "normal", ""].includes(pseudoStyle.content)) continue;
      // 글자를 넣는 가상 요소의 크기는 글자에 맞춰진 값이라 적지 않습니다. 빈 content("")인 장식 상자만 크기를 적습니다.
      const textContent = pseudoStyle.content !== '""';
      rules.push(formatRule(`.${className}${pseudo}`, diffStyle(pseudoStyle, defaults.get(element, pseudo), style, (property) =>
        textContent && ["width", "height"].includes(property))));
    }
    return rules;
  }

  /** 기본값·물려받은 값·글자색에서 나온 값을 뺀 선언을 Map(속성 → 값)으로 돌려줍니다. */
  function diffStyle(style, defaultStyle, parentStyle, shouldSkip) {
    const declarations = new Map();
    const color = style.getPropertyValue("color");
    for (const property of style) {
      if (SKIPPED.test(property)) continue;
      const value = style.getPropertyValue(property);
      if (value === defaultStyle.getPropertyValue(property)) continue;
      if (parentStyle && INHERITED.has(property) && value === parentStyle.getPropertyValue(property)) continue;
      if (property !== "color" && property !== "background-color" && CURRENT_COLOR_DERIVED.test(property) && value === color) continue;
      if (property.startsWith("min-") && value === "auto") continue;
      if (shouldSkip(property, value)) continue;
      declarations.set(property, value);
    }
    return compressShorthands(declarations);
  }

  function compressShorthands(declarations) {
    for (const [shorthand, longhands] of SHORTHANDS) {
      const values = longhands.map((property) => declarations.get(property));
      if (values.some((value) => value === undefined) || new Set(values).size !== 1) continue;
      longhands.forEach((property) => declarations.delete(property));
      declarations.set(shorthand, values[0]);
    }
    return declarations;
  }

  /** 크기를 auto로 바꿔도 같으면 내용에 맞춰진 크기라서 적지 않습니다. (반응형 유지) */
  function isAutoSize(element, property, value) {
    if (REPLACED.has(element.localName)) return false;
    const inlineStyle = element.getAttribute("style");
    element.style.setProperty(property, "auto", "important");
    const autoValue = getComputedStyle(element).getPropertyValue(property);
    if (inlineStyle === null) element.removeAttribute("style");
    else element.setAttribute("style", inlineStyle);
    return autoValue === value;
  }

  function formatRule(selector, declarations) {
    const lines = [...declarations].sort(([a], [b]) => a.localeCompare(b)).map(([property, value]) => `  ${property}: ${value};`);
    return `${selector} {\n${lines.join("\n")}\n}`;
  }

  /** 복사본에서 페이지 전용 속성을 지우고 주소를 절대경로로 바꿉니다. */
  function cleanCopy(copy, source, className) {
    [...copy.attributes].forEach(({ name }) => {
      if (name === "style" || name.startsWith("on") || name.startsWith("data-mintool")) copy.removeAttribute(name);
    });
    copy.classList.add(className);
    if (source instanceof HTMLImageElement) {
      copy.setAttribute("src", source.currentSrc || source.src);
      copy.removeAttribute("srcset");
      copy.removeAttribute("sizes");
    }
    if (source instanceof HTMLAnchorElement && source.hasAttribute("href")) copy.setAttribute("href", source.href);
    if (source instanceof HTMLInputElement) copy.setAttribute("value", source.value);
  }

  /** 아무 스타일도 없는 빈 문서에서 태그별 기본 계산 스타일을 구합니다. */
  function createDefaultStyles() {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:800px;height:600px;visibility:hidden;border:0";
    document.documentElement.append(frame);
    const doc = frame.contentDocument;
    const svgRoot = doc.createElementNS(SVG_NS, "svg");
    doc.body.append(svgRoot);
    const cache = new Map();
    return {
      get(element, pseudo = "") {
        const key = `${element.namespaceURI}|${element.localName}|${pseudo}`;
        if (!cache.has(key)) cache.set(key, frame.contentWindow.getComputedStyle(createProbe(element), pseudo || null));
        return cache.get(key);
      },
      remove() { frame.remove(); },
    };

    function createProbe(element) {
      if (element.namespaceURI !== SVG_NS) return doc.body.appendChild(doc.createElement(element.localName));
      const probe = doc.createElementNS(SVG_NS, element.localName);
      return (element.localName === "svg" ? doc.body : svgRoot).appendChild(probe);
    }
  }

  function serializeSvg(svg) {
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", SVG_NS);
    if (clone.innerHTML.includes("xlink:")) clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
    applySvgPaint(svg, clone);
    addSvgSize(svg, clone);
    inlineUseReferences(clone);
    clone.querySelectorAll("script").forEach((node) => node.remove());
    return `${new XMLSerializer().serializeToString(clone)}\n`;
  }

  /** currentColor와 페이지 CSS로 칠한 색을 실제 값으로 적습니다. 부모와 같으면 생략합니다. */
  function applySvgPaint(svg, clone) {
    const sources = [svg, ...svg.querySelectorAll("*")];
    const copies = [clone, ...clone.querySelectorAll("*")];
    sources.forEach((source, index) => {
      const style = getComputedStyle(source);
      const parentStyle = index === 0 ? null : getComputedStyle(source.parentElement);
      Object.entries(SVG_PAINT_DEFAULTS).forEach(([property, initial]) => {
        const value = style.getPropertyValue(property);
        if (!value || value.startsWith("url(")) return;
        if (value === (parentStyle ? parentStyle.getPropertyValue(property) : initial)) return;
        copies[index].setAttribute(property, value);
      });
    });
  }

  function addSvgSize(svg, clone) {
    const rect = svg.getBoundingClientRect();
    if (!clone.hasAttribute("width") && rect.width) clone.setAttribute("width", String(Math.round(rect.width)));
    if (!clone.hasAttribute("height") && rect.height) clone.setAttribute("height", String(Math.round(rect.height)));
  }

  /** <use href="#id">가 가리키는 페이지 안의 symbol 등을 <defs>로 넣어 단독 파일에서도 보이게 합니다. */
  function inlineUseReferences(clone) {
    const ids = new Set([...clone.querySelectorAll("use")]
      .map((use) => use.getAttribute("href") || use.getAttribute("xlink:href") || "")
      .filter((href) => href.startsWith("#")).map((href) => href.slice(1)));
    const missing = [...ids].filter((id) => !clone.querySelector(`#${CSS.escape(id)}`));
    const referenced = missing.map((id) => document.getElementById(id)).filter(Boolean);
    if (!referenced.length) return;
    const defs = document.createElementNS(SVG_NS, "defs");
    referenced.forEach((node) => defs.append(node.cloneNode(true)));
    clone.prepend(defs);
  }

  async function writeClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      // 사이트 권한 정책으로 막히면 예전 방식으로 복사합니다.
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;left:-10000px;top:0";
    document.documentElement.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("클립보드에 쓰지 못했습니다.");
  }
})();
