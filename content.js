(() => {
  "use strict";

  const host = window.location.hostname;
  const isChatGptHost =
    host === "chat.openai.com" ||
    host === "chatgpt.com" ||
    host.endsWith(".chatgpt.com");
  const isGeminiHost = host === "gemini.google.com";
  const isAiStudioHost = host === "aistudio.google.com";
  const isKnownAiHost = isChatGptHost || isGeminiHost || isAiStudioHost;
  const CHATGPT_TURN_SELECTOR = "article[data-testid^='conversation-turn-']";
  const CHATGPT_ASSISTANT_CONTENT_SELECTOR = [
    "[data-message-content]",
    ".markdown",
    ".prose",
    "[class*='markdown']",
    "[data-message-id]"
  ].join(", ");
  const CHATGPT_OUTLINE_CONTENT_SELECTOR = [
    "main [data-message-author-role='assistant'] .markdown",
    "main [data-message-author-role='assistant'] .prose",
    "main [data-message-author-role='assistant'] [class*='markdown']",
    "main article[data-testid^='conversation-turn-'] .markdown",
    "main article[data-testid^='conversation-turn-'] .prose",
    "main article[data-testid^='conversation-turn-'] [class*='markdown']",
    "main .markdown",
    "main .prose",
    "main [class*='markdown']"
  ].join(", ");

  const ASSISTANT_SELECTORS = [
    "[data-message-author-role='assistant']",
    "article[data-testid^='conversation-turn-'] [data-message-author-role='assistant']",
    "[data-message-author-role='assistant'] [data-message-content]",
    "[data-message-author-role='assistant'] .markdown",
    "[data-message-author-role='assistant'] .prose",
    "[data-message-author-role='assistant'] [class*='markdown']",
    "[data-message-id][data-message-author-role='assistant']",
    "model-response",
    "model-response message-content.model-response-text",
    "model-response .markdown.markdown-main-panel",
    ".response-content message-content.model-response-text",
    ".response-content .markdown.markdown-main-panel",
    ".markdown-main-panel",
    ".model-response",
    "[data-test-id='model-response']",
    "[data-response-author='model']",
    "[data-message-role='model']"
  ];
  const USER_FONT_TARGET_SELECTORS = [
    "[data-message-author-role='user']",
    "article[data-testid^='conversation-turn-'] [data-message-author-role='user']",
    "[data-response-author='user']",
    "[data-message-role='user']",
    "user-query div.query-text",
    "user-query",
    "[data-user-text]"
  ];
  const ASSISTANT_FONT_TARGET_SELECTORS = [
    "model-response message-content.model-response-text",
    "model-response .markdown.markdown-main-panel",
    ".response-content message-content.model-response-text",
    ".response-content .markdown.markdown-main-panel",
    ".markdown-main-panel",
    ".response-container-with-gpi",
    ".response-content",
    ...ASSISTANT_SELECTORS
  ];
  const FONT_TARGET_SELECTORS = Array.from(
    new Set([...USER_FONT_TARGET_SELECTORS, ...ASSISTANT_FONT_TARGET_SELECTORS])
  );
  const GENERIC_OUTLINE_CONTENT_SELECTORS = [
    "main article",
    "article",
    "main",
    "[role='main']",
    ".markdown",
    ".prose",
    "[class*='markdown']"
  ];
  const SELECTABLE_FRAME_SELECTOR = [
    "[data-message-author-role]",
    "model-response",
    "message-content",
    ".markdown",
    ".prose",
    "[class*='markdown']",
    "article",
    "section",
    "main",
    "[role='main']"
  ].join(", ");
  const AI_STUDIO_CONTENT_XPATH =
    "/html/body/app-root/ms-app/div/div/div[3]/div/span/ms-prompt-renderer/ms-chunk-editor/section/div[2]";

  const IGNORE_ANCESTOR_SELECTOR =
    "pre, code, textarea, input, script, style, .katex, .MathJax, .mjx-container, math, .mdfx-math-inline, [contenteditable]";

  const PREV_BOUNDARY = /[0-9A-Za-z\u3131-\u318E\uAC00-\uD7A3)\]]/;
  const NEXT_BOUNDARY = /[0-9A-Za-z\u3131-\u318E\uAC00-\uD7A3(\[]/;
  const INLINE_MATH_HINT = /[\\_^{}=+\-*/<>]/;
  const INLINE_MATH_NUMERIC = /^[\d\s.,%+-]+$/;

  const LATEX_GREEK = Object.freeze({
    alpha: "\u03b1",
    beta: "\u03b2",
    gamma: "\u03b3",
    delta: "\u03b4",
    epsilon: "\u03b5",
    varepsilon: "\u03b5",
    zeta: "\u03b6",
    eta: "\u03b7",
    theta: "\u03b8",
    vartheta: "\u03b8",
    iota: "\u03b9",
    kappa: "\u03ba",
    lambda: "\u03bb",
    mu: "\u03bc",
    nu: "\u03bd",
    xi: "\u03be",
    pi: "\u03c0",
    rho: "\u03c1",
    varrho: "\u03c1",
    sigma: "\u03c3",
    tau: "\u03c4",
    upsilon: "\u03c5",
    phi: "\u03d5",
    varphi: "\u03c6",
    chi: "\u03c7",
    psi: "\u03c8",
    omega: "\u03c9",
    Gamma: "\u0393",
    Delta: "\u0394",
    Theta: "\u0398",
    Lambda: "\u039b",
    Xi: "\u039e",
    Pi: "\u03a0",
    Sigma: "\u03a3",
    Upsilon: "\u03a5",
    Phi: "\u03a6",
    Psi: "\u03a8",
    Omega: "\u03a9"
  });

  const LATEX_SYMBOLS = Object.freeze({
    cdot: "·",
    times: "\u00d7",
    pm: "±",
    mp: "∓",
    leq: "≤",
    geq: "≥",
    neq: "≠",
    approx: "≈",
    to: "→",
    rightarrow: "→",
    leftarrow: "←",
    Rightarrow: "⇒",
    Leftarrow: "⇐",
    infty: "∞",
    partial: "∂",
    nabla: "∇",
    degree: "°"
  });

  const LATEX_SPACES = Object.freeze({
    ",": " ",
    ";": " ",
    ":": " ",
    "!": "",
    quad: "  ",
    qquad: "    "
  });

  const LATEX_TEXT_COMMANDS = new Set([
    "text",
    "mathrm",
    "operatorname",
    "mathit",
    "mathbf",
    "textit"
  ]);
  const ENABLED_STORAGE_KEY = "mdfxEnabled";
  const KATEX_ENABLED_STORAGE_KEY = "mdfxKatexEnabled";
  const OUTLINE_ENABLED_STORAGE_KEY = "mdfxOutlineEnabled";
  const TEXT_FONT_STORAGE_KEY = "mdfxTextFont";
  const MATH_FONT_STORAGE_KEY = "mdfxMathFont";
  const FONT_SIZE_STORAGE_KEY = "mdfxFontSize";
  const OUTLINE_WIDTH_STORAGE_KEY = "mdfxOutlineWidth";
  const OUTLINE_FONT_SIZE_STORAGE_KEY = "mdfxOutlineFontSize";
  const ALLOWED_HOSTS_STORAGE_KEY = "mdfxAllowedHosts";
  const HOST_SELECTORS_STORAGE_KEY = "mdfxHostSelectors";
  const FONT_TARGET_CLASS = "mdfx-font-target";
  const FONT_ROOT_CLASS = "mdfx-fonts-enabled";
  const FONT_SIZE_ROOT_CLASS = "mdfx-font-size-enabled";
  const SELECTING_ROOT_CLASS = "mdfx-selecting-frame";
  const OUTLINE_SHIFT_TARGET_CLASS = "mdfx-outline-shift-target";
  const STREAM_SETTLE_DELAY_MS = 700;
  const BOOTSTRAP_RESCAN_DELAYS_MS = [800, 1800, 3200, 5000];
  const MAINTENANCE_RESCAN_INTERVAL_MS = 4000;
  const OUTLINE_PANEL_ID = "mdfx-answer-outline";
  const OUTLINE_HIGHLIGHT_CLASS = "mdfx-outline-target-highlight";
  const OUTLINE_UPDATE_DELAY_MS = 140;
  const OUTLINE_HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6";
  const OUTLINE_RAW_HEADING_SELECTOR = "p, li";
  const OUTLINE_DEFAULT_WIDTH = 280;
  const OUTLINE_MIN_WIDTH = 220;
  const OUTLINE_MAX_WIDTH = 520;
  const OUTLINE_DEFAULT_FONT_SIZE = 12;
  const OUTLINE_MIN_FONT_SIZE = 10;
  const OUTLINE_MAX_FONT_SIZE = 24;
  const OUTLINE_VIEWPORT_ANCHOR_FROM_BOTTOM_RATIO = 0.75;
  const OUTLINE_ANCHOR_TOLERANCE_PX = 12;
  const STREAMING_STATE_SELECTOR = [
    ".live",
    ".streaming",
    "[aria-busy='true']",
    "[data-live='true']",
    "[data-streaming='true']",
    "[data-pending='true']",
    "[data-status='streaming']",
    "[data-status='thinking']",
    "[data-status='pending']",
    "[data-phase='streaming']",
    "[data-phase='thinking']",
    "[data-phase='awaiting_first_token']",
    "[data-phase='using_tools']"
  ].join(", ");
  const STREAMING_SCOPE_SELECTOR = [
    "[data-message-author-role='assistant']",
    "article[data-testid^='conversation-turn-'] [data-message-author-role='assistant']",
    "model-response",
    ".model-response",
    "[data-test-id='model-response']",
    "[data-response-author='model']",
    "[data-message-role='model']",
    ".message.assistant",
    ".message.bot",
    ".chat-message.assistant",
    ".chat-message.bot",
    ".assistant-message",
    ".bot-message",
    ".response-message"
  ].join(", ");

  function isElementNode(node) {
    return Boolean(node && node.nodeType === Node.ELEMENT_NODE);
  }

  function isTextNode(node) {
    return Boolean(node && node.nodeType === Node.TEXT_NODE);
  }

  function shouldIgnore(node) {
    const element = isElementNode(node) ? node : node.parentElement;
    if (!element) {
      return true;
    }
    return Boolean(element.closest(IGNORE_ANCESTOR_SELECTOR));
  }

  function findClosestInside(element, boundary, selector) {
    const found = element.closest(selector);
    if (!found || !boundary.contains(found)) {
      return null;
    }
    return found;
  }

  function getChatGptArticleRole(article) {
    if (!isElementNode(article)) {
      return "";
    }

    const directRole = article.getAttribute("data-message-author-role");
    if (directRole === "assistant" || directRole === "user") {
      return directRole;
    }

    const roleNode = article.querySelector(
      "[data-message-author-role='assistant'], [data-message-author-role='user']"
    );
    if (roleNode) {
      return roleNode.getAttribute("data-message-author-role") || "";
    }

    const content = article.querySelector(".markdown, .prose, [class*='markdown']");
    return content ? "assistant" : "";
  }

  function getChatGptAssistantContentRoot(article, seed) {
    if (!isElementNode(article) || getChatGptArticleRole(article) !== "assistant") {
      return null;
    }

    const seedElement = isElementNode(seed) ? seed : seed?.parentElement;
    if (seedElement && article.contains(seedElement)) {
      const closestContent = findClosestInside(
        seedElement,
        article,
        CHATGPT_ASSISTANT_CONTENT_SELECTOR
      );
      if (closestContent) {
        return closestContent;
      }
    }

    const assistantRole = article.querySelector("[data-message-author-role='assistant']");
    if (assistantRole) {
      const nestedContent = assistantRole.querySelector(
        CHATGPT_ASSISTANT_CONTENT_SELECTOR
      );
      return nestedContent || assistantRole;
    }

    const content = article.querySelector(CHATGPT_ASSISTANT_CONTENT_SELECTOR);
    return content || article;
  }

  function findChatGptAssistantContainer(node) {
    if (!isChatGptHost) {
      return null;
    }

    const element = isElementNode(node) ? node : node.parentElement;
    if (!element) {
      return null;
    }

    const article = element.closest(CHATGPT_TURN_SELECTOR);
    if (!article || isOutlineNode(article)) {
      return null;
    }

    return getChatGptAssistantContentRoot(article, element);
  }

  function findAssistantContainer(node) {
    const element = isElementNode(node) ? node : node.parentElement;
    if (!element) {
      return null;
    }

    for (const selector of ASSISTANT_SELECTORS) {
      const found = element.closest(selector);
      if (found) {
        return found;
      }
    }

    return findChatGptAssistantContainer(element);
  }

  function findFontTarget(node) {
    const element = isElementNode(node) ? node : node.parentElement;
    if (!element) {
      return null;
    }

    for (const selector of FONT_TARGET_SELECTORS) {
      const found = element.closest(selector);
      if (found) {
        return found;
      }
    }

    return null;
  }

  function addCustomFontTarget(root, targets) {
    if (!document.body) {
      return;
    }

    const customRoot = getCustomHostRoot();
    if (!customRoot) {
      return;
    }

    if (isTextNode(root)) {
      if (root.parentElement && customRoot.contains(root.parentElement)) {
        targets.add(customRoot);
      }
      return;
    }

    if (!isElementNode(root)) {
      return;
    }

    if (
      root === document.body ||
      root === customRoot ||
      customRoot.contains(root) ||
      root.contains(customRoot)
    ) {
      targets.add(customRoot);
    }
  }

  function addCustomHostContainer(root, containers) {
    const customRoot = getCustomHostRoot();
    if (!customRoot) {
      return;
    }

    if (isTextNode(root)) {
      if (root.parentElement && customRoot.contains(root.parentElement)) {
        containers.add(customRoot);
      }
      return;
    }

    if (!isElementNode(root)) {
      return;
    }

    if (
      root === customRoot ||
      customRoot.contains(root) ||
      root.contains(customRoot)
    ) {
      containers.add(customRoot);
    }
  }

  function getAiStudioContentRoot() {
    if (!isAiStudioHost) {
      return null;
    }

    if (aiStudioContentRoot && aiStudioContentRoot.isConnected) {
      return aiStudioContentRoot;
    }

    const result = document.evaluate(
      AI_STUDIO_CONTENT_XPATH,
      document,
      null,
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null
    ).singleNodeValue;

    aiStudioContentRoot = isElementNode(result) ? result : null;
    return aiStudioContentRoot;
  }

  function addAiStudioContainer(root, containers) {
    const aiStudioRoot = getAiStudioContentRoot();
    if (!aiStudioRoot) {
      return;
    }

    if (isTextNode(root)) {
      if (root.parentElement && aiStudioRoot.contains(root.parentElement)) {
        containers.add(aiStudioRoot);
      }
      return;
    }

    if (!isElementNode(root)) {
      return;
    }

    if (
      root === aiStudioRoot ||
      aiStudioRoot.contains(root) ||
      root.contains(aiStudioRoot)
    ) {
      containers.add(aiStudioRoot);
    }
  }

  function addChatGptAssistantContainers(root, containers) {
    if (!isChatGptHost) {
      return;
    }

    if (isTextNode(root)) {
      const container = findChatGptAssistantContainer(root);
      if (container) {
        containers.add(container);
      }
      return;
    }

    if (!isElementNode(root)) {
      return;
    }

    const nearest = findChatGptAssistantContainer(root);
    if (nearest) {
      containers.add(nearest);
    }

    const addArticle = (article) => {
      const container = getChatGptAssistantContentRoot(article);
      if (container) {
        containers.add(container);
      }
    };

    if (root.matches(CHATGPT_TURN_SELECTOR)) {
      addArticle(root);
    }

    for (const article of root.querySelectorAll(CHATGPT_TURN_SELECTOR)) {
      addArticle(article);
    }
  }

  function buildBoldFragment(text) {
    const fragment = document.createDocumentFragment();
    let changed = false;
    let cursor = 0;

    while (cursor < text.length) {
      const open = text.indexOf("**", cursor);
      if (open === -1) {
        fragment.append(document.createTextNode(text.slice(cursor)));
        break;
      }

      const close = text.indexOf("**", open + 2);
      if (close === -1) {
        fragment.append(document.createTextNode(text.slice(cursor)));
        break;
      }

      const content = text.slice(open + 2, close);
      if (!content || /^\s+$/.test(content)) {
        fragment.append(document.createTextNode(text.slice(cursor, close + 2)));
        cursor = close + 2;
        continue;
      }

      if (open > cursor) {
        fragment.append(document.createTextNode(text.slice(cursor, open)));
      }

      const strong = document.createElement("strong");
      strong.textContent = content;
      fragment.append(strong);
      changed = true;
      cursor = close + 2;
    }

    return { fragment, changed };
  }

  function repairBold(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const targets = [];

    while (walker.nextNode()) {
      const textNode = walker.currentNode;
      const value = textNode.nodeValue;
      if (!value || !value.includes("**")) {
        continue;
      }
      if (shouldIgnore(textNode)) {
        continue;
      }
      targets.push(textNode);
    }

    for (const textNode of targets) {
      const value = textNode.nodeValue;
      const { fragment, changed } = buildBoldFragment(value);
      if (changed) {
        textNode.replaceWith(fragment);
      }
    }
  }

  function removeBoldMarker(textNode, offset) {
    const value = textNode.nodeValue || "";
    if (offset < 0 || offset + 2 > value.length) {
      return;
    }
    textNode.nodeValue = value.slice(0, offset) + value.slice(offset + 2);
  }

  function collectBoldTextChars(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const chars = [];

    while (walker.nextNode()) {
      const textNode = walker.currentNode;
      if (shouldIgnore(textNode)) {
        continue;
      }

      const parent = textNode.parentElement;
      if (parent && parent.closest("strong")) {
        continue;
      }

      const value = textNode.nodeValue || "";
      for (let index = 0; index < value.length; index += 1) {
        chars.push({
          node: textNode,
          offset: index,
          char: value[index]
        });
      }
    }

    return chars;
  }

  function isEscapedBoldMarker(chars, index) {
    let backslashCount = 0;
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
      if (chars[cursor]?.char !== "\\") {
        break;
      }
      backslashCount += 1;
    }
    return backslashCount % 2 === 1;
  }

  function createTextPositionAfter(charRef) {
    return {
      node: charRef.node,
      offset: charRef.offset + 1
    };
  }

  function findBoldPairAcrossNodes(container) {
    const chars = collectBoldTextChars(container);
    let open = null;

    for (let index = 0; index < chars.length - 1; index += 1) {
      if (chars[index].char !== "*" || chars[index + 1].char !== "*") {
        continue;
      }

      if (isEscapedBoldMarker(chars, index)) {
        continue;
      }

      const marker = {
        start: chars[index],
        end: createTextPositionAfter(chars[index + 1])
      };

      if (!open) {
        open = marker;
        index += 1;
        continue;
      }

      const range = document.createRange();
      range.setStart(open.end.node, open.end.offset);
      range.setEnd(marker.start.node, marker.start.offset);
      const content = range.toString();
      if (content.trim()) {
        return {
          open: {
            node: open.start.node,
            offset: open.start.offset,
            endNode: open.end.node,
            endOffset: open.end.offset
          },
          close: {
            node: marker.start.node,
            offset: marker.start.offset,
            endNode: marker.end.node,
            endOffset: marker.end.offset
          }
        };
      }

      open = marker;
      index += 1;
    }

    return null;
  }

  function applyBoldPair(pair) {
    const openNode = pair.open.node;
    const openOffset = pair.open.offset;
    const openEndNode = pair.open.endNode || openNode;
    const openEndOffset = pair.open.endOffset ?? openOffset + 2;
    const closeNode = pair.close.node;
    const closeOffset = pair.close.offset;
    const closeEndNode = pair.close.endNode || closeNode;
    const closeEndOffset = pair.close.endOffset ?? closeOffset + 2;

    if (
      !openNode.isConnected ||
      !openEndNode.isConnected ||
      !closeNode.isConnected ||
      !closeEndNode.isConnected
    ) {
      return false;
    }

    if (openNode === closeNode && openEndNode === openNode && closeEndNode === closeNode) {
      const value = openNode.nodeValue || "";
      const before = value.slice(0, openOffset);
      const inner = value.slice(openOffset + 2, closeOffset);
      const after = value.slice(closeOffset + 2);

      if (!inner.trim()) {
        return false;
      }

      const parent = openNode.parentNode;
      if (!parent) {
        return false;
      }

      const strong = document.createElement("strong");
      strong.textContent = inner;
      openNode.nodeValue = before;

      const reference = openNode.nextSibling;
      parent.insertBefore(strong, reference);
      if (after) {
        parent.insertBefore(document.createTextNode(after), reference);
      }

      if (!openNode.nodeValue) {
        openNode.remove();
      }
      return true;
    }

    const range = document.createRange();
    range.setStart(openEndNode, openEndOffset);
    range.setEnd(closeNode, closeOffset);

    if (!range.toString().trim()) {
      return false;
    }

    const closeMarkerRange = document.createRange();
    closeMarkerRange.setStart(closeNode, closeOffset);
    closeMarkerRange.setEnd(closeEndNode, closeEndOffset);
    closeMarkerRange.deleteContents();

    const strong = document.createElement("strong");
    strong.append(range.extractContents());
    range.insertNode(strong);

    const openMarkerRange = document.createRange();
    openMarkerRange.setStart(openNode, openOffset);
    openMarkerRange.setEnd(openEndNode, openEndOffset);
    openMarkerRange.deleteContents();

    for (const node of [openNode, openEndNode, closeNode, closeEndNode]) {
      if (node.isConnected && !(node.nodeValue || "")) {
        node.remove();
      }
    }

    return true;
  }

  function repairBoldAcrossNodes(container) {
    let guard = 0;
    while (guard < 200) {
      const pair = findBoldPairAcrossNodes(container);
      if (!pair) {
        break;
      }

      if (!applyBoldPair(pair)) {
        break;
      }

      guard += 1;
    }
  }

  function normalizeHostValue(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  function normalizeAllowedHosts(value) {
    if (!Array.isArray(value)) {
      return [];
    }

    return Array.from(new Set(value.map(normalizeHostValue).filter(Boolean))).sort();
  }

  function normalizeHostSelectors(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(value)
        .map(([key, selector]) => [
          normalizeHostValue(key),
          typeof selector === "string" ? selector.trim() : ""
        ])
        .filter(([key, selector]) => key && selector)
    );
  }

  function isRegisteredHost() {
    return allowedHostsSetting.includes(host);
  }

  function canRunOnCurrentPage() {
    return isKnownAiHost || isRegisteredHost();
  }

  function getCustomHostSelector() {
    return hostSelectorsSetting[host] || "";
  }

  function getCustomHostRoot() {
    const selector = getCustomHostSelector();
    if (!selector) {
      return null;
    }

    try {
      const element = document.querySelector(selector);
      return isElementNode(element) && !isOutlineNode(element) ? element : null;
    } catch (error) {
      return null;
    }
  }

  function normalizeFontSetting(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function normalizeFontSizeSetting(value) {
    const trimmed = typeof value === "string" ? value.trim() : String(value ?? "").trim();
    if (!trimmed) {
      return "";
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return "";
    }

    return String(Math.min(36, Math.max(10, Math.round(parsed))));
  }

  function formatFontSizeSetting(value) {
    const normalized = normalizeFontSizeSetting(value);
    return normalized ? `${normalized}px` : "";
  }

  function hasCustomFontSize() {
    return Boolean(normalizeFontSizeSetting(fontSizeSetting));
  }

  let extensionStyleInjected = false;

  function ensureExtensionStyle() {
    if (extensionStyleInjected) {
      return;
    }

    if (document.getElementById("mdfx-style")) {
      extensionStyleInjected = true;
      return;
    }

    const parent = document.head || document.documentElement;
    if (!parent) {
      return;
    }

    const style = document.createElement("style");
    style.id = "mdfx-style";
    style.textContent = `
      :root.${FONT_ROOT_CLASS} #${OUTLINE_PANEL_ID} .mdfx-outline-title,
      :root.${FONT_ROOT_CLASS} #${OUTLINE_PANEL_ID} .mdfx-outline-node-button,
      :root.${FONT_ROOT_CLASS} #${OUTLINE_PANEL_ID} .mdfx-outline-empty {
        font-family: var(--mdfx-text-font, inherit) !important;
      }
      :root.${FONT_ROOT_CLASS} .${FONT_TARGET_CLASS}:is(
        p,
        span,
        li,
        ul,
        ol,
        div,
        section,
        article,
        blockquote,
        strong,
        em,
        a,
        table,
        thead,
        tbody,
        tr,
        td,
        th,
        pre,
        code,
        h1,
        h2,
        h3,
        h4,
        h5,
        h6
      ):not(.katex):not(.katex *):not(.MathJax):not(.MathJax *):not(.mjx-container):not(.mjx-container *):not(math):not(math *):not(button):not(button *):not(select):not(select *):not(input):not(input *):not(textarea):not(textarea *):not([role="button"]):not([role="button"] *) {
        font-family: var(--mdfx-text-font, inherit) !important;
      }
      :root.${FONT_ROOT_CLASS} .${FONT_TARGET_CLASS} :is(
        p,
        span,
        li,
        ul,
        ol,
        div,
        section,
        article,
        blockquote,
        strong,
        em,
        a,
        table,
        thead,
        tbody,
        tr,
        td,
        th,
        pre,
        code,
        h1,
        h2,
        h3,
        h4,
        h5,
        h6
      ):not(.katex):not(.katex *):not(.MathJax):not(.MathJax *):not(.mjx-container):not(.mjx-container *):not(math):not(math *):not(button):not(button *):not(select):not(select *):not(input):not(input *):not(textarea):not(textarea *):not([role="button"]):not([role="button"] *) {
        font-family: var(--mdfx-text-font, inherit) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS}:is(
        p,
        span,
        li,
        ul,
        ol,
        div,
        section,
        article,
        blockquote,
        strong,
        em,
        a,
        table,
        thead,
        tbody,
        tr,
        td,
        th,
        pre,
        code
      ):not(.katex):not(.katex *):not(.MathJax):not(.MathJax *):not(.mjx-container):not(.mjx-container *):not(math):not(math *):not(button):not(button *):not(select):not(select *):not(input):not(input *):not(textarea):not(textarea *):not([role="button"]):not([role="button"] *) {
        font-size: var(--mdfx-font-size) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} :is(
        p,
        span,
        li,
        ul,
        ol,
        div,
        section,
        article,
        blockquote,
        strong,
        em,
        a,
        table,
        thead,
        tbody,
        tr,
        td,
        th,
        pre,
        code
      ):not(.katex):not(.katex *):not(.MathJax):not(.MathJax *):not(.mjx-container):not(.mjx-container *):not(math):not(math *):not(button):not(button *):not(select):not(select *):not(input):not(input *):not(textarea):not(textarea *):not([role="button"]):not([role="button"] *) {
        font-size: var(--mdfx-font-size) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} h1 {
        font-size: calc(var(--mdfx-font-size) * 2) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} h2 {
        font-size: calc(var(--mdfx-font-size) * 1.625) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} h3 {
        font-size: calc(var(--mdfx-font-size) * 1.375) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} h4 {
        font-size: calc(var(--mdfx-font-size) * 1.2) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} h5 {
        font-size: calc(var(--mdfx-font-size) * 1.1) !important;
      }
      :root.${FONT_SIZE_ROOT_CLASS} .${FONT_TARGET_CLASS} h6 {
        font-size: calc(var(--mdfx-font-size) * 1.05) !important;
      }
      :root.${FONT_ROOT_CLASS} .${FONT_TARGET_CLASS} .mdfx-math-fallback,
      :root.${FONT_ROOT_CLASS} .${FONT_TARGET_CLASS} .mdfx-math-fallback * {
        font-family: var(
          --mdfx-math-font,
          "Cambria Math",
          "STIX Two Math",
          "Times New Roman",
          serif
        ) !important;
      }
      .mdfx-math-inline {
        white-space: nowrap;
      }
      .mdfx-math-fallback {
        font-family: "Cambria Math", "STIX Two Math", "Times New Roman", serif;
        font-style: italic;
      }
      .mdfx-katex-inline {
        font-style: normal;
      }
      .mdfx-math-fallback .mdfx-text,
      .mdfx-math-fallback .mdfx-op,
      .mdfx-math-fallback .mdfx-frac {
        font-style: normal;
      }
      .mdfx-math-fallback .mdfx-msym {
        display: inline-block;
      }
      .mdfx-math-fallback .mdfx-sup,
      .mdfx-math-fallback .mdfx-sub {
        font-size: 0.72em !important;
        line-height: 1;
      }
      .mdfx-math-fallback .mdfx-sup {
        vertical-align: super;
      }
      .mdfx-math-fallback .mdfx-sub {
        vertical-align: sub;
      }
      .mdfx-math-fallback .mdfx-frac {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        line-height: 1.05;
        padding: 0 0.08em;
        vertical-align: middle;
      }
      .mdfx-math-fallback .mdfx-frac-num {
        padding: 0 0.08em;
      }
      .mdfx-math-fallback .mdfx-frac-den {
        border-top: 1px solid currentColor;
        margin-top: 0.08em;
        padding: 0.02em 0.08em 0 0.08em;
      }
      .${OUTLINE_SHIFT_TARGET_CLASS} {
        box-sizing: border-box !important;
        margin-left: var(--mdfx-outline-occupied-width, 0px) !important;
        max-width: calc(100% - var(--mdfx-outline-occupied-width, 0px)) !important;
      }
      #${OUTLINE_PANEL_ID} {
        box-sizing: border-box;
        width: var(--mdfx-outline-width, ${OUTLINE_DEFAULT_WIDTH}px);
        min-width: ${OUTLINE_MIN_WIDTH}px;
        max-width: ${OUTLINE_MAX_WIDTH}px;
        flex: 0 0 var(--mdfx-outline-width, ${OUTLINE_DEFAULT_WIDTH}px);
        height: 100dvh;
        max-height: 100dvh;
        display: flex;
        flex-direction: column;
        background: var(--main-surface-primary, #ffffff);
        color: var(--text-primary, #111827);
        border-left: 1px solid rgba(148, 163, 184, 0.24);
        border-right: 1px solid rgba(148, 163, 184, 0.28);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", sans-serif;
        font-size: var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px);
        overflow: hidden;
        z-index: 30;
      }
      html.dark #${OUTLINE_PANEL_ID},
      body.dark #${OUTLINE_PANEL_ID},
      .dark #${OUTLINE_PANEL_ID} {
        background: var(--main-surface-primary, #171717);
        color: var(--text-primary, #ececec);
        border-color: rgba(148, 163, 184, 0.18);
      }
      #${OUTLINE_PANEL_ID}.mdfx-outline-in-flow {
        position: sticky;
        top: 0;
        align-self: stretch;
      }
      #${OUTLINE_PANEL_ID}.mdfx-outline-fixed {
        position: fixed;
        top: 0;
        bottom: 0;
        left: var(--mdfx-outline-left, 0px);
      }
      #${OUTLINE_PANEL_ID}.mdfx-outline-fixed.mdfx-outline-generic {
        left: var(--mdfx-outline-left, 0px);
        right: auto;
        box-shadow: 8px 0 24px rgba(15, 23, 42, 0.12);
      }
      #${OUTLINE_PANEL_ID}.mdfx-outline-collapsed {
        width: 44px;
        min-width: 44px;
        max-width: 44px;
        flex-basis: 44px;
      }
      #${OUTLINE_PANEL_ID}.mdfx-outline-resizing {
        transition: none !important;
      }
      #${OUTLINE_PANEL_ID} * {
        box-sizing: border-box;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-head {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 8px;
        min-height: 48px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.22);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-title {
        margin: 0;
        min-width: 0;
        flex: 1;
        font-size: calc(var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px) + 1px);
        font-weight: 700;
        line-height: 1.3;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-toggle,
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-toggle {
        appearance: none;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-toggle {
        width: 28px;
        height: 28px;
        border-radius: 6px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-toggle::before,
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-toggle::before {
        content: "";
        width: 7px;
        height: 7px;
        border-right: 2px solid currentColor;
        border-bottom: 2px solid currentColor;
        transform: rotate(var(--mdfx-chevron-rotation, -45deg));
        transition: transform 0.16s ease;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-toggle[data-direction="left"]::before {
        --mdfx-chevron-rotation: 135deg;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-toggle[data-direction="right"]::before,
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-toggle[data-direction="right"]::before {
        --mdfx-chevron-rotation: -45deg;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-toggle[data-direction="down"]::before {
        --mdfx-chevron-rotation: 45deg;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-toggle:hover,
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-toggle:hover,
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-button:hover {
        background: rgba(148, 163, 184, 0.16);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-controls {
        padding: 8px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-select-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-step-controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        margin-top: 8px;
        min-width: 0;
        white-space: nowrap;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-depth-controls,
      #${OUTLINE_PANEL_ID} .mdfx-outline-font-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        min-width: 0;
        flex: 1 1 0;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-control-label {
        color: var(--text-secondary, #6b7280);
        font-size: calc(var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px) - 1px);
        line-height: 22px;
        flex: 0 0 auto;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-depth-button,
      #${OUTLINE_PANEL_ID} .mdfx-outline-font-button {
        appearance: none;
        border: 1px solid rgba(148, 163, 184, 0.36);
        background: transparent;
        color: inherit;
        cursor: pointer;
        width: 20px;
        height: 22px;
        border-radius: 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font: inherit;
        font-size: calc(var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px) + 1px);
        line-height: 1;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-depth-button:hover:not(:disabled),
      #${OUTLINE_PANEL_ID} .mdfx-outline-font-button:hover:not(:disabled) {
        background: rgba(148, 163, 184, 0.16);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-depth-button:disabled,
      #${OUTLINE_PANEL_ID} .mdfx-outline-font-button:disabled {
        cursor: default;
        opacity: 0.38;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-depth-value,
      #${OUTLINE_PANEL_ID} .mdfx-outline-font-value {
        min-width: 32px;
        text-align: center;
        color: var(--text-secondary, #6b7280);
        font-size: var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px);
        line-height: 22px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-select {
        width: 100%;
        min-width: 0;
        flex: 1 1 auto;
        border: 1px solid rgba(148, 163, 184, 0.42);
        border-radius: 6px;
        padding: 7px 28px 7px 8px;
        background: var(--main-surface-primary, #ffffff);
        color: inherit;
        font: inherit;
        font-size: var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px);
        outline: none;
      }
      html.dark #${OUTLINE_PANEL_ID} .mdfx-outline-select,
      body.dark #${OUTLINE_PANEL_ID} .mdfx-outline-select,
      .dark #${OUTLINE_PANEL_ID} .mdfx-outline-select {
        background: var(--main-surface-primary, #171717);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-select:focus {
        border-color: rgba(59, 130, 246, 0.86);
        box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.16);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-move-button {
        appearance: none;
        border: 1px solid rgba(148, 163, 184, 0.42);
        border-radius: 6px;
        background: transparent;
        color: inherit;
        cursor: pointer;
        flex: 0 0 auto;
        min-width: 44px;
        height: 32px;
        padding: 0 9px;
        font: inherit;
        font-size: var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px);
        font-weight: 650;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-move-button:hover:not(:disabled) {
        background: rgba(148, 163, 184, 0.16);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-move-button:disabled {
        cursor: default;
        opacity: 0.42;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-body {
        min-height: 0;
        flex: 1;
        overflow: auto;
        padding: 8px 6px 12px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-empty {
        margin: 10px 8px;
        color: var(--text-secondary, #6b7280);
        font-size: var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px);
        line-height: 1.45;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-list {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-list .mdfx-outline-list {
        margin-left: 14px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-row {
        display: flex;
        align-items: flex-start;
        gap: 2px;
        min-height: 28px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-toggle {
        width: 22px;
        height: 26px;
        border-radius: 5px;
        font-size: calc(var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px) - 1px);
        margin-top: 1px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-spacer {
        width: 22px;
        height: 26px;
        flex: 0 0 22px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-top: 1px;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-leaf .mdfx-outline-node-spacer::before {
        content: "";
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: rgba(148, 163, 184, 0.72);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-has-children > .mdfx-outline-node-row .mdfx-outline-node-button {
        font-weight: 600;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-button {
        appearance: none;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        min-width: 0;
        flex: 1;
        border-radius: 6px;
        padding: 5px 6px;
        text-align: left;
        font: inherit;
        font-size: var(--mdfx-outline-font-size, ${OUTLINE_DEFAULT_FONT_SIZE}px);
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-node-button[aria-current="location"] {
        background: rgba(59, 130, 246, 0.14);
        box-shadow: inset 3px 0 0 rgba(59, 130, 246, 0.82);
        color: var(--text-primary, #111827);
        font-weight: 650;
      }
      html.dark #${OUTLINE_PANEL_ID} .mdfx-outline-node-button[aria-current="location"],
      body.dark #${OUTLINE_PANEL_ID} .mdfx-outline-node-button[aria-current="location"],
      .dark #${OUTLINE_PANEL_ID} .mdfx-outline-node-button[aria-current="location"] {
        background: rgba(96, 165, 250, 0.18);
        color: var(--text-primary, #ececec);
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-resize-handle {
        position: absolute;
        top: 0;
        right: -3px;
        width: 7px;
        height: 100%;
        cursor: col-resize;
        z-index: 3;
        touch-action: none;
      }
      #${OUTLINE_PANEL_ID} .mdfx-outline-resize-handle:hover,
      #${OUTLINE_PANEL_ID}.mdfx-outline-resizing .mdfx-outline-resize-handle {
        background: rgba(59, 130, 246, 0.18);
      }
      #${OUTLINE_PANEL_ID}.mdfx-outline-collapsed .mdfx-outline-title,
      #${OUTLINE_PANEL_ID}.mdfx-outline-collapsed .mdfx-outline-controls,
      #${OUTLINE_PANEL_ID}.mdfx-outline-collapsed .mdfx-outline-body,
      #${OUTLINE_PANEL_ID}.mdfx-outline-collapsed .mdfx-outline-resize-handle {
        display: none;
      }
      html.mdfx-outline-resizing,
      html.mdfx-outline-resizing * {
        cursor: col-resize !important;
        user-select: none !important;
      }
      .${OUTLINE_HIGHLIGHT_CLASS} {
        border-radius: 6px;
        outline: 2px solid rgba(59, 130, 246, 0.72);
        outline-offset: 4px;
        transition: outline-color 0.2s ease;
      }
      html.${SELECTING_ROOT_CLASS},
      html.${SELECTING_ROOT_CLASS} * {
        cursor: crosshair !important;
      }
      .mdfx-frame-selection-box {
        position: fixed;
        z-index: 2147483647;
        pointer-events: none;
        border: 2px solid rgba(18, 196, 139, 0.95);
        background: rgba(18, 196, 139, 0.1);
        box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.18);
      }
      .mdfx-frame-selection-label {
        position: fixed;
        z-index: 2147483647;
        pointer-events: none;
        padding: 6px 8px;
        border-radius: 6px;
        background: rgba(15, 23, 42, 0.95);
        color: #f8fafc;
        font: 12px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        box-shadow: 0 8px 22px rgba(15, 23, 42, 0.24);
      }
      @media (max-width: 920px) {
        #${OUTLINE_PANEL_ID} {
          display: none;
        }
      }
    `;
    parent.append(style);
    extensionStyleInjected = true;
  }

  function setRootFontVariable(name, value) {
    const rootStyle = document.documentElement?.style;
    if (!rootStyle) {
      return;
    }

    if (value) {
      rootStyle.setProperty(name, value);
      return;
    }

    rootStyle.removeProperty(name);
  }

  function applyFontSettings(textFont, mathFont, fontSize) {
    ensureExtensionStyle();
    setRootFontVariable("--mdfx-text-font", normalizeFontSetting(textFont));
    setRootFontVariable("--mdfx-math-font", normalizeFontSetting(mathFont));
    setRootFontVariable("--mdfx-font-size", formatFontSizeSetting(fontSize));
    syncFontState();
  }

  function syncFontState() {
    document.documentElement?.classList.toggle(FONT_ROOT_CLASS, isEnabled);
    document.documentElement?.classList.toggle(
      FONT_SIZE_ROOT_CLASS,
      isEnabled && hasCustomFontSize()
    );
  }

  function registerContainer(container) {
    if (!isElementNode(container)) {
      return;
    }

    ensureExtensionStyle();
    container.classList.add(FONT_TARGET_CLASS);
  }

  function isContainerStreaming(container) {
    if (!isElementNode(container)) {
      return false;
    }

    const scope = container.closest(STREAMING_SCOPE_SELECTOR) || container;
    if (scope.matches(STREAMING_STATE_SELECTOR)) {
      return true;
    }

    return Boolean(scope.querySelector(STREAMING_STATE_SELECTOR));
  }

  function shouldProcessImmediately(container) {
    if (!isElementNode(container)) {
      return false;
    }

    return container.matches(
      [
        "[data-message-content]",
        ".markdown",
        ".prose",
        ".whitespace-pre-wrap",
        ".message-content",
        "message-content",
        ".response-content",
        ".markdown-main-panel",
        CHATGPT_TURN_SELECTOR
      ].join(", ")
    );
  }

  function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeOutlineWidth(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return OUTLINE_DEFAULT_WIDTH;
    }

    return Math.round(clampNumber(parsed, OUTLINE_MIN_WIDTH, OUTLINE_MAX_WIDTH));
  }

  function normalizeOutlineFontSize(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return OUTLINE_DEFAULT_FONT_SIZE;
    }

    return Math.round(
      clampNumber(parsed, OUTLINE_MIN_FONT_SIZE, OUTLINE_MAX_FONT_SIZE)
    );
  }

  function applyOutlineWidth(width) {
    outlineWidthSetting = normalizeOutlineWidth(width);
    document.documentElement?.style.setProperty(
      "--mdfx-outline-width",
      `${outlineWidthSetting}px`
    );
    syncGenericOutlineLayout();
  }

  function applyOutlineFontSize(size) {
    outlineFontSizeSetting = normalizeOutlineFontSize(size);
    document.documentElement?.style.setProperty(
      "--mdfx-outline-font-size",
      `${outlineFontSizeSetting}px`
    );
    syncOutlineFontControls();
  }

  function saveOutlineWidth(width) {
    const normalized = normalizeOutlineWidth(width);
    applyOutlineWidth(normalized);
    chrome.storage.local.set({ [OUTLINE_WIDTH_STORAGE_KEY]: normalized });
  }

  function saveOutlineFontSize(size) {
    const normalized = normalizeOutlineFontSize(size);
    applyOutlineFontSize(normalized);
    chrome.storage.local.set({ [OUTLINE_FONT_SIZE_STORAGE_KEY]: normalized });
  }

  function startOutlineResize(event) {
    if (
      event.button !== 0 ||
      !outlinePanel ||
      outlinePanel.classList.contains("mdfx-outline-collapsed")
    ) {
      return;
    }

    event.preventDefault();
    outlinePanel.classList.add("mdfx-outline-resizing");
    document.documentElement?.classList.add("mdfx-outline-resizing");

    const resize = (moveEvent) => {
      const rect = outlinePanel.getBoundingClientRect();
      applyOutlineWidth(moveEvent.clientX - rect.left);
    };

    let stopped = false;
    const stopResize = () => {
      if (stopped) {
        return;
      }

      stopped = true;
      outlinePanel?.classList.remove("mdfx-outline-resizing");
      document.documentElement?.classList.remove("mdfx-outline-resizing");
      window.removeEventListener("pointermove", resize);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
      saveOutlineWidth(outlineWidthSetting);
    };

    window.addEventListener("pointermove", resize);
    window.addEventListener("pointerup", stopResize, { once: true });
    window.addEventListener("pointercancel", stopResize, { once: true });
  }

  function isOutlineNode(node) {
    if (!outlinePanel || !node) {
      return false;
    }

    if (node === outlinePanel) {
      return true;
    }

    if (isElementNode(node)) {
      return outlinePanel.contains(node);
    }

    if (isTextNode(node)) {
      return Boolean(node.parentElement && outlinePanel.contains(node.parentElement));
    }

    return false;
  }

  function isOutlineMutation(mutation) {
    if (isOutlineNode(mutation.target)) {
      return true;
    }

    for (const node of mutation.addedNodes) {
      if (isOutlineNode(node)) {
        return true;
      }
    }

    for (const node of mutation.removedNodes) {
      if (node === outlinePanel) {
        return true;
      }
    }

    return false;
  }

  function normalizePreviewText(value, maxLength) {
    const normalized = String(value || "").replace(/\s+/g, " ").trim();
    if (normalized.length <= maxLength) {
      return normalized;
    }

    return `${normalized.slice(0, Math.max(0, maxLength - 3))}...`;
  }

  function ensureOutlineHeadingId(element) {
    let id = outlineHeadingIds.get(element);
    if (!id) {
      id = `heading-${outlineHeadingIdCounter}`;
      outlineHeadingIdCounter += 1;
      outlineHeadingIds.set(element, id);
    }

    return id;
  }

  function headingLevelFromElement(element, fallbackLevel) {
    const match = element.tagName.match(/^H([1-6])$/i);
    if (match) {
      return Number(match[1]);
    }

    return fallbackLevel;
  }

  function collectOutlineHeadings(content) {
    const headings = [];

    for (const element of content.querySelectorAll(OUTLINE_HEADING_SELECTOR)) {
      if (isOutlineNode(element) || shouldIgnore(element)) {
        continue;
      }

      const title = normalizePreviewText(element.textContent, 96);
      if (!title) {
        continue;
      }

      headings.push({
        id: ensureOutlineHeadingId(element),
        level: headingLevelFromElement(element, 2),
        title,
        element
      });
    }

    if (headings.length > 0) {
      return headings;
    }

    for (const element of content.querySelectorAll(OUTLINE_RAW_HEADING_SELECTOR)) {
      if (isOutlineNode(element) || shouldIgnore(element)) {
        continue;
      }

      const raw = String(element.textContent || "").trim();
      const match = raw.match(/^(#{1,6})\s+(.+?)(?:\s+#+)?$/);
      if (!match) {
        continue;
      }

      const title = normalizePreviewText(match[2], 96);
      if (!title) {
        continue;
      }

      headings.push({
        id: ensureOutlineHeadingId(element),
        level: match[1].length,
        title,
        element
      });
    }

    if (headings.length > 0) {
      return headings;
    }

    const strongCandidates = Array.from(
      content.querySelectorAll("p > strong:first-child, li > strong:first-child")
    );
    for (const element of strongCandidates) {
      if (isOutlineNode(element) || shouldIgnore(element)) {
        continue;
      }

      const parent = element.parentElement;
      if (!parent || !isVisibleOutlineElement(parent)) {
        continue;
      }

      const title = normalizePreviewText(
        String(element.textContent || "").replace(/[:：]\s*$/g, ""),
        96
      );
      if (!title || title.length < 2 || title.length > 96) {
        continue;
      }

      const parentText = String(parent.textContent || "").trim();
      if (!parentText.startsWith(String(element.textContent || "").trim())) {
        continue;
      }

      headings.push({
        id: ensureOutlineHeadingId(parent),
        level: parent.tagName === "LI" ? 3 : 2,
        title,
        element: parent
      });
    }

    return headings;
  }

  function getMessageStableKey(root, parts, index) {
    const content = parts?.[0] || root;
    const idElement =
      content.closest("[data-message-id]") ||
      root.querySelector("[data-message-id]") ||
      root;
    const messageId = idElement.getAttribute?.("data-message-id");
    if (messageId) {
      return `message:${messageId}`;
    }

    const testId = root.getAttribute?.("data-testid");
    if (testId) {
      return `turn:${testId}`;
    }

    return `index:${index}`;
  }

  function getAssistantOutlineContents(assistant) {
    const candidates = Array.from(
      assistant.querySelectorAll(".markdown, .prose, [class*='markdown']")
    )
      .filter((element) => isVisibleOutlineElement(element) && hasOutlineText(element))
      .filter((element, index, elements) => {
        return !elements.some(
          (other, otherIndex) =>
            otherIndex !== index && other.contains(element)
        );
      });

    if (candidates.length > 0) {
      return candidates;
    }

    if (isVisibleOutlineElement(assistant) && hasOutlineText(assistant)) {
      return [assistant];
    }

    return [];
  }

  function hasVisibleLayoutBox(element, depth = 0) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return true;
    }

    if (depth >= 4) {
      return false;
    }

    return Array.from(element.children).some((child) =>
      isElementNode(child) && hasVisibleLayoutBox(child, depth + 1)
    );
  }

  function isVisibleOutlineElement(element) {
    if (!isElementNode(element) || !element.isConnected || isOutlineNode(element)) {
      return false;
    }

    if (element.closest("[hidden], [aria-hidden='true']")) {
      return false;
    }

    const style = window.getComputedStyle(element);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse"
    ) {
      return false;
    }

    return hasVisibleLayoutBox(element);
  }

  function hasOutlineText(element) {
    return Boolean(normalizePreviewText(element.textContent, 1));
  }

  function getTopLevelRoleNodes(root = document, role) {
    const selector = role
      ? `[data-message-author-role='${role}']`
      : "[data-message-author-role]";

    const nodes = [];
    if (isElementNode(root) && root.matches(selector)) {
      nodes.push(root);
    }
    nodes.push(...Array.from(root.querySelectorAll(selector)));

    return nodes
      .filter((node) => {
        const nodeRole = node.getAttribute("data-message-author-role");
        return nodeRole === "assistant" || nodeRole === "user";
      })
      .filter((node) => {
        const parentRole = node.parentElement?.closest("[data-message-author-role]");
        return !parentRole || !root.contains(parentRole);
      })
      .filter((node) => isVisibleOutlineElement(node) && hasOutlineText(node));
  }

  function getTopLevelAssistantNodes(root = document) {
    return getTopLevelRoleNodes(root, "assistant");
  }

  function inferChatGptArticleRoleItem(article) {
    const role = getChatGptArticleRole(article);
    if (!role) {
      return null;
    }

    if (role === "assistant") {
      const node = getChatGptAssistantContentRoot(article);
      if (node && isVisibleOutlineElement(node) && hasOutlineText(node)) {
        return { node, role };
      }
      return null;
    }

    const userNode =
      article.querySelector("[data-message-author-role='user']") ||
      article.querySelector("user-query, [data-user-text], .whitespace-pre-wrap") ||
      article;
    if (isVisibleOutlineElement(userNode) && hasOutlineText(userNode)) {
      return { node: userNode, role };
    }

    return null;
  }

  function getChatGptRoleItems() {
    const articleItems = [];
    const articles = sortByDocumentOrder(
      Array.from(document.querySelectorAll("article[data-testid^='conversation-turn-']"))
        .map((root) => ({ root }))
    );

    for (const article of articles) {
      if (!isVisibleOutlineElement(article.root)) {
        continue;
      }

      const roleNodes = getTopLevelRoleNodes(article.root);
      if (roleNodes.length === 0) {
        const inferred = inferChatGptArticleRoleItem(article.root);
        if (inferred) {
          articleItems.push({
            root: article.root,
            orderElement: inferred.node,
            node: inferred.node,
            role: inferred.role
          });
        }
        continue;
      }

      for (const node of roleNodes) {
        articleItems.push({
          root: article.root,
          orderElement: node,
          node,
          role: node.getAttribute("data-message-author-role")
        });
      }
    }

    if (articleItems.length > 0) {
      return sortByDocumentOrder(articleItems);
    }

    return sortByDocumentOrder(
      getTopLevelRoleNodes(document).map((node) => ({
        root: node.closest("[data-message-id]") || node,
        orderElement: node,
        node,
        role: node.getAttribute("data-message-author-role")
      }))
    );
  }

  function isChatGptUserOutlineCandidate(element) {
    const roleNode = element.closest("[data-message-author-role]");
    const role = roleNode?.getAttribute("data-message-author-role") || "";
    if (role === "user") {
      return true;
    }

    const article = element.closest(CHATGPT_TURN_SELECTOR);
    return Boolean(article && getChatGptArticleRole(article) === "user");
  }

  function collectChatGptOutlineContentCandidates() {
    const root = document.querySelector("main") || document;
    const elements = new Set();
    const addElement = (element) => {
      if (
        !isElementNode(element) ||
        isOutlineNode(element) ||
        shouldIgnore(element) ||
        element.closest("form, textarea, input, [contenteditable='true']") ||
        isChatGptUserOutlineCandidate(element) ||
        !isVisibleOutlineElement(element) ||
        !hasOutlineText(element)
      ) {
        return;
      }

      elements.add(element);
    };

    if (isElementNode(root) && root.matches(CHATGPT_OUTLINE_CONTENT_SELECTOR)) {
      addElement(root);
    }

    for (const element of root.querySelectorAll(CHATGPT_OUTLINE_CONTENT_SELECTOR)) {
      addElement(element);
    }

    return sortByDocumentOrder(
      Array.from(elements)
        .filter((element, index, all) => {
          return !all.some(
            (other, otherIndex) =>
              otherIndex !== index &&
              other.contains(element) &&
              other.closest(CHATGPT_TURN_SELECTOR) ===
                element.closest(CHATGPT_TURN_SELECTOR)
          );
        })
        .map((rootElement) => ({ root: rootElement }))
    ).map((item) => item.root);
  }

  function addChatGptFallbackMessages(rawMessages) {
    for (const candidate of collectChatGptOutlineContentCandidates()) {
      const parts = getAssistantOutlineContents(candidate);
      if (parts.length === 0 || hasOverlappingOutlinePart(parts, rawMessages)) {
        continue;
      }

      rawMessages.push({
        root:
          candidate.closest(CHATGPT_TURN_SELECTOR) ||
          candidate.closest("[data-message-id]") ||
          candidate,
        user: null,
        parts,
        kind: "answer"
      });
    }
  }

  function addAssistantPartsToGroup(group, assistant) {
    if (!group || !assistant) {
      return;
    }

    for (const content of getAssistantOutlineContents(assistant)) {
      if (group.parts.some((part) => part === content || part.contains(content))) {
        continue;
      }

      group.parts.push(content);
    }
  }

  function sortByDocumentOrder(items) {
    items.sort((a, b) => {
      const aElement = a.orderElement || a.root;
      const bElement = b.orderElement || b.root;
      if (aElement === bElement) {
        return 0;
      }

      const position = aElement.compareDocumentPosition(bElement);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
        return -1;
      }
      if (position & Node.DOCUMENT_POSITION_PRECEDING) {
        return 1;
      }
      return 0;
    });

    return items;
  }

  function buildOutlineMessages(rawMessages) {
    return sortByDocumentOrder(rawMessages).map((message, index) => {
      const headings = message.parts.flatMap((part) => collectOutlineHeadings(part));
      const preview =
        headings[0]?.title ||
        normalizePreviewText(
          message.parts.map((part) => part.textContent || "").join(" "),
          42
        );

      return {
        ...message,
        headings,
        index,
        key: getMessageStableKey(message.root, message.parts, index),
        preview
      };
    });
  }

  function getChatGptAssistantMessages() {
    const groups = [];
    let currentGroup = null;

    for (const item of getChatGptRoleItems()) {
      if (item.role === "user") {
        currentGroup = {
          root: item.root,
          user: item.node,
          parts: []
        };
        groups.push(currentGroup);
        continue;
      }

      if (item.role !== "assistant") {
        continue;
      }

      if (!currentGroup) {
        currentGroup = {
          root: item.root,
          user: null,
          parts: []
        };
        groups.push(currentGroup);
      }

      addAssistantPartsToGroup(currentGroup, item.node);
    }

    let rawMessages = groups
      .filter((group) => group.parts.length > 0)
      .map((group) => ({
        root: group.root,
        user: group.user,
        parts: group.parts,
        kind: "answer"
      }));

    if (rawMessages.length === 0 && groups.length === 0) {
      rawMessages = [];
      for (const assistant of getTopLevelAssistantNodes()) {
        const parts = getAssistantOutlineContents(assistant);
        if (parts.length === 0) {
          continue;
        }

        rawMessages.push({
          root: assistant.closest("[data-message-id]") || assistant,
          user: null,
          parts,
          kind: "answer"
        });
      }
    }

    addChatGptFallbackMessages(rawMessages);

    return buildOutlineMessages(rawMessages);
  }

  function collectUniqueElementsBySelectors(selectors, root = document) {
    const elements = new Set();
    const addElement = (element) => {
      if (isElementNode(element) && !isOutlineNode(element)) {
        elements.add(element);
      }
    };

    if (isElementNode(root)) {
      for (const selector of selectors) {
        if (root.matches(selector)) {
          addElement(root);
        }
      }
    }

    const queryRoot = root?.querySelectorAll ? root : document;
    for (const selector of selectors) {
      for (const element of queryRoot.querySelectorAll(selector)) {
        addElement(element);
      }
    }

    return sortByDocumentOrder(
      Array.from(elements).map((element) => ({ root: element }))
    ).map((item) => item.root);
  }

  function hasOverlappingOutlinePart(parts, messages) {
    return parts.some((part) =>
      messages.some((message) =>
        message.parts.some(
          (existing) =>
            existing === part ||
            existing.contains(part) ||
            part.contains(existing)
        )
      )
    );
  }

  function getGenericAssistantMessages() {
    const rawMessages = [];
    const assistants = collectUniqueElementsBySelectors(
      ASSISTANT_SELECTORS,
      getCustomHostRoot() || document
    );

    for (const assistant of assistants) {
      if (!isVisibleOutlineElement(assistant) || !hasOutlineText(assistant)) {
        continue;
      }

      const parts = getAssistantOutlineContents(assistant);
      if (parts.length === 0 || hasOverlappingOutlinePart(parts, rawMessages)) {
        continue;
      }

      rawMessages.push({
        root: assistant.closest("[data-message-id]") || assistant,
        user: null,
        parts,
        kind: "answer"
      });
    }

    return buildOutlineMessages(rawMessages);
  }

  function getGenericDocumentOutlineMessages() {
    const rawMessages = [];
    const customRoot = getCustomHostRoot();
    const roots = (customRoot
      ? [customRoot]
      : collectUniqueElementsBySelectors(GENERIC_OUTLINE_CONTENT_SELECTORS))
      .filter((root) => isVisibleOutlineElement(root) && hasOutlineText(root));

    for (const root of roots) {
      const parts = getAssistantOutlineContents(root);
      if (parts.length === 0 || hasOverlappingOutlinePart(parts, rawMessages)) {
        continue;
      }

      rawMessages.push({
        root,
        user: null,
        parts,
        kind: "page"
      });
    }

    if (rawMessages.length === 0 && document.body) {
      const headings = collectOutlineHeadings(document.body);
      if (headings.length > 0) {
        rawMessages.push({
          root: document.body,
          user: null,
          parts: [document.body],
          kind: "page"
        });
      }
    }

    return buildOutlineMessages(rawMessages)
      .filter((message) => message.headings.length > 0);
  }

  function getOutlineMessages() {
    if (isChatGptHost) {
      const chatGptMessages = getChatGptAssistantMessages();
      if (chatGptMessages.length > 0) {
        return chatGptMessages;
      }
    }

    const assistantMessages = getGenericAssistantMessages();
    if (assistantMessages.length > 0) {
      return assistantMessages;
    }

    return getGenericDocumentOutlineMessages();
  }

  function shouldShowOutline(messages) {
    if (isChatGptHost) {
      return messages.length > 0 || Boolean(document.querySelector("main"));
    }

    if (isKnownAiHost) {
      return messages.length > 0;
    }

    return messages.some((message) => message.headings.length > 0);
  }

  function isLikelyChatGptSidebar(element) {
    if (!isElementNode(element) || isOutlineNode(element)) {
      return false;
    }

    const descriptor = [
      element.tagName,
      element.getAttribute("aria-label"),
      element.getAttribute("data-testid"),
      element.getAttribute("class")
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (
      element.matches("aside, nav") ||
      descriptor.includes("sidebar") ||
      descriptor.includes("conversation") ||
      descriptor.includes("history")
    ) {
      return true;
    }

    return Boolean(element.querySelector("a[href^='/c/'], a[href*='chatgpt.com/c/']"));
  }

  function findChatGptOutlineInsertion() {
    const main = document.querySelector("main");
    if (!main || isOutlineNode(main)) {
      return null;
    }

    let candidate = main;
    while (candidate && candidate.parentElement && candidate.parentElement !== document.body) {
      const parent = candidate.parentElement;
      if (isOutlineNode(parent)) {
        break;
      }

      const children = Array.from(parent.children);
      const index = children.indexOf(candidate);
      if (index > 0) {
        const parentStyle = window.getComputedStyle(parent);
        const isRowFlex =
          parentStyle.display.includes("flex") &&
          parentStyle.flexDirection.startsWith("row");
        const hasSidebarBefore = children
          .slice(0, index)
          .some((child) => child !== outlinePanel && isLikelyChatGptSidebar(child));

        if (isRowFlex || hasSidebarBefore) {
          return { parent, before: candidate };
        }
      }

      candidate = parent;
    }

    return null;
  }

  function findVisibleChatGptSidebar() {
    const candidates = Array.from(
      document.querySelectorAll("aside, nav, [data-testid], [class]")
    );

    return candidates.find((element) => {
      if (!isLikelyChatGptSidebar(element)) {
        return false;
      }

      const rect = element.getBoundingClientRect();
      return (
        rect.width >= 120 &&
        rect.width <= 440 &&
        rect.height >= 260 &&
        rect.left <= 80 &&
        rect.right > 0
      );
    });
  }

  function getGenericOutlineShiftTarget() {
    const customRoot = getCustomHostRoot();
    if (customRoot && isVisibleOutlineElement(customRoot)) {
      return customRoot;
    }

    const candidates = collectUniqueElementsBySelectors([
      "main",
      "[role='main']",
      "article"
    ]);

    return candidates.find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width >= 280 && rect.height >= 220;
    }) || document.body;
  }

  function getOutlineOccupiedWidth() {
    if (!outlinePanel) {
      return 0;
    }

    return outlinePanel.classList.contains("mdfx-outline-collapsed")
      ? 44
      : outlineWidthSetting;
  }

  function clearGenericOutlineLayout() {
    if (outlineShiftTarget) {
      outlineShiftTarget.classList.remove(OUTLINE_SHIFT_TARGET_CLASS);
      outlineShiftTarget = null;
    }

    document.documentElement?.style.removeProperty("--mdfx-outline-occupied-width");
  }

  function syncGenericOutlineLayout() {
    if (!outlinePanel || isChatGptHost) {
      clearGenericOutlineLayout();
      return;
    }

    const target = getGenericOutlineShiftTarget();
    if (!target || isOutlineNode(target)) {
      clearGenericOutlineLayout();
      return;
    }

    if (outlineShiftTarget && outlineShiftTarget !== target) {
      outlineShiftTarget.classList.remove(OUTLINE_SHIFT_TARGET_CLASS);
    }

    target.classList.remove(OUTLINE_SHIFT_TARGET_CLASS);
    const rect = target.getBoundingClientRect();
    outlineShiftTarget = target;
    const left = clampNumber(
      Math.round(rect.left),
      0,
      Math.max(0, window.innerWidth - getOutlineOccupiedWidth() - 160)
    );
    document.documentElement?.style.setProperty("--mdfx-outline-left", `${left}px`);
    document.documentElement?.style.setProperty(
      "--mdfx-outline-occupied-width",
      `${getOutlineOccupiedWidth()}px`
    );
    outlineShiftTarget.classList.add(OUTLINE_SHIFT_TARGET_CLASS);
  }

  function syncOutlineFixedOffset() {
    const sidebar = findVisibleChatGptSidebar();
    const rect = sidebar?.getBoundingClientRect();
    const left = rect && rect.left <= 12 ? Math.max(0, Math.round(rect.right)) : 0;
    document.documentElement?.style.setProperty("--mdfx-outline-left", `${left}px`);
  }

  function placeChatGptOutlinePanel() {
    if (!outlinePanel || !document.body) {
      return;
    }

    outlinePanel.classList.toggle("mdfx-outline-generic", !isChatGptHost);

    if (isChatGptHost) {
      const insertion = findChatGptOutlineInsertion();
      if (insertion) {
        if (
          outlinePanel.parentElement !== insertion.parent ||
          outlinePanel.nextSibling !== insertion.before
        ) {
          insertion.parent.insertBefore(outlinePanel, insertion.before);
        }

        outlinePanel.classList.add("mdfx-outline-in-flow");
        outlinePanel.classList.remove("mdfx-outline-fixed", "mdfx-outline-generic");
        document.documentElement?.style.removeProperty("--mdfx-outline-left");
        clearGenericOutlineLayout();
        return;
      }
    }

    if (outlinePanel.parentElement !== document.body) {
      document.body.prepend(outlinePanel);
    }

    outlinePanel.classList.add("mdfx-outline-fixed");
    outlinePanel.classList.remove("mdfx-outline-in-flow");
    if (isChatGptHost) {
      syncOutlineFixedOffset();
      clearGenericOutlineLayout();
    } else {
      syncGenericOutlineLayout();
    }
  }

  function syncOutlineToggleButton() {
    if (!outlinePanel || !outlineToggle) {
      return;
    }

    const collapsed = outlinePanel.classList.contains("mdfx-outline-collapsed");
    outlineToggle.textContent = "";
    outlineToggle.dataset.direction = collapsed ? "right" : "left";
    outlineToggle.setAttribute("aria-label", collapsed ? "개요 펼치기" : "개요 접기");
    outlineToggle.setAttribute("aria-expanded", String(!collapsed));
    syncGenericOutlineLayout();
  }

  function ensureChatGptOutline() {
    if (!document.body) {
      return null;
    }

    ensureExtensionStyle();

    if (!outlinePanel) {
      outlinePanel = document.createElement("aside");
      outlinePanel.id = OUTLINE_PANEL_ID;
      outlinePanel.setAttribute("aria-label", "답변 및 본문 개요");

      const head = document.createElement("div");
      head.className = "mdfx-outline-head";

      outlineToggle = document.createElement("button");
      outlineToggle.type = "button";
      outlineToggle.className = "mdfx-outline-toggle";
      outlineToggle.addEventListener("click", () => {
        outlinePanel.classList.toggle("mdfx-outline-collapsed");
        syncOutlineToggleButton();
      });

      outlineTitle = document.createElement("p");
      outlineTitle.className = "mdfx-outline-title";
      outlineTitle.textContent = "답변 개요";

      head.append(outlineToggle, outlineTitle);

      const controls = document.createElement("div");
      controls.className = "mdfx-outline-controls";

      const selectRow = document.createElement("div");
      selectRow.className = "mdfx-outline-select-row";

      outlineSelect = document.createElement("select");
      outlineSelect.className = "mdfx-outline-select";
      outlineSelect.setAttribute("aria-label", "답변 선택");
      outlineSelect.addEventListener("change", () => {
        outlineSelectedKey = outlineSelect.value;
        outlineManualSelectionUntil = Date.now() + 5000;
        renderSelectedOutlineTree();
      });

      outlineMoveButton = document.createElement("button");
      outlineMoveButton.type = "button";
      outlineMoveButton.className = "mdfx-outline-move-button";
      outlineMoveButton.textContent = "이동";
      outlineMoveButton.setAttribute("aria-label", "선택한 대화 상단으로 이동");
      outlineMoveButton.addEventListener("click", () => {
        scrollToSelectedOutlineMessage();
      });

      selectRow.append(outlineSelect, outlineMoveButton);
      controls.append(selectRow);

      const stepControls = document.createElement("div");
      stepControls.className = "mdfx-outline-step-controls";

      const fontControls = document.createElement("div");
      fontControls.className = "mdfx-outline-font-controls";
      fontControls.setAttribute("aria-label", "개요 글자 크기");

      const fontLabel = document.createElement("span");
      fontLabel.className = "mdfx-outline-control-label";
      fontLabel.textContent = "글자";

      outlineFontDecrease = document.createElement("button");
      outlineFontDecrease.type = "button";
      outlineFontDecrease.className = "mdfx-outline-font-button";
      outlineFontDecrease.textContent = "-";
      outlineFontDecrease.setAttribute("aria-label", "개요 글자 크기 줄이기");
      outlineFontDecrease.addEventListener("click", () => {
        changeOutlineFontSize(-1);
      });

      outlineFontValue = document.createElement("span");
      outlineFontValue.className = "mdfx-outline-font-value";
      outlineFontValue.textContent = `${outlineFontSizeSetting}px`;

      outlineFontIncrease = document.createElement("button");
      outlineFontIncrease.type = "button";
      outlineFontIncrease.className = "mdfx-outline-font-button";
      outlineFontIncrease.textContent = "+";
      outlineFontIncrease.setAttribute("aria-label", "개요 글자 크기 키우기");
      outlineFontIncrease.addEventListener("click", () => {
        changeOutlineFontSize(1);
      });

      fontControls.append(
        fontLabel,
        outlineFontDecrease,
        outlineFontValue,
        outlineFontIncrease
      );
      stepControls.append(fontControls);

      const depthControls = document.createElement("div");
      depthControls.className = "mdfx-outline-depth-controls";
      depthControls.setAttribute("aria-label", "개요 표시 깊이");

      const depthLabel = document.createElement("span");
      depthLabel.className = "mdfx-outline-control-label";
      depthLabel.textContent = "깊이";

      outlineDepthDecrease = document.createElement("button");
      outlineDepthDecrease.type = "button";
      outlineDepthDecrease.className = "mdfx-outline-depth-button";
      outlineDepthDecrease.textContent = "-";
      outlineDepthDecrease.setAttribute("aria-label", "한 단계 접기");
      outlineDepthDecrease.addEventListener("click", () => {
        changeOutlineDepth(-1);
      });

      outlineDepthValue = document.createElement("span");
      outlineDepthValue.className = "mdfx-outline-depth-value";
      outlineDepthValue.textContent = "0 / 0";

      outlineDepthIncrease = document.createElement("button");
      outlineDepthIncrease.type = "button";
      outlineDepthIncrease.className = "mdfx-outline-depth-button";
      outlineDepthIncrease.textContent = "+";
      outlineDepthIncrease.setAttribute("aria-label", "한 단계 펼치기");
      outlineDepthIncrease.addEventListener("click", () => {
        changeOutlineDepth(1);
      });

      depthControls.append(
        depthLabel,
        outlineDepthDecrease,
        outlineDepthValue,
        outlineDepthIncrease
      );
      stepControls.append(depthControls);
      controls.append(stepControls);

      outlineTree = document.createElement("div");
      outlineTree.className = "mdfx-outline-body";
      outlineTree.setAttribute("role", "tree");

      outlineResizeHandle = document.createElement("div");
      outlineResizeHandle.className = "mdfx-outline-resize-handle";
      outlineResizeHandle.setAttribute("role", "separator");
      outlineResizeHandle.setAttribute("aria-orientation", "vertical");
      outlineResizeHandle.setAttribute("aria-label", "개요 폭 조절");
      outlineResizeHandle.addEventListener("pointerdown", startOutlineResize);

      outlinePanel.append(head, controls, outlineTree, outlineResizeHandle);
      syncOutlineToggleButton();
      syncOutlineFontControls();
    }

    applyOutlineWidth(outlineWidthSetting);
    applyOutlineFontSize(outlineFontSizeSetting);
    placeChatGptOutlinePanel();
    attachOutlineScrollSpy();
    return outlinePanel;
  }

  function removeChatGptOutline() {
    if (outlineUpdateTimer) {
      window.clearTimeout(outlineUpdateTimer);
      outlineUpdateTimer = 0;
    }

    outlinePanel?.remove();
    outlineMessages = [];
    outlineSignature = "";
    outlineHeadingParentIds.clear();
    clearCurrentOutlineHeading();
    detachOutlineScrollSpy();
    clearGenericOutlineLayout();
    document.documentElement?.style.removeProperty("--mdfx-outline-left");
  }

  function buildOutlineTree(headings) {
    const root = { level: 0, children: [] };
    const stack = [root];

    for (const heading of headings) {
      const node = { heading, level: heading.level, children: [] };

      while (stack.length > 1 && stack[stack.length - 1].level >= heading.level) {
        stack.pop();
      }

      const parent = stack[stack.length - 1];
      if (parent.heading) {
        outlineHeadingParentIds.set(heading.id, parent.heading.id);
      } else {
        outlineHeadingParentIds.delete(heading.id);
      }

      parent.children.push(node);
      stack.push(node);
    }

    return root.children;
  }

  function getOutlineTreeDepth(nodes, depth = 1) {
    let maxDepth = 0;

    for (const node of nodes) {
      maxDepth = Math.max(maxDepth, depth);
      if (node.children.length > 0) {
        maxDepth = Math.max(maxDepth, getOutlineTreeDepth(node.children, depth + 1));
      }
    }

    return maxDepth;
  }

  function clampOutlineDepth(maxDepth) {
    const normalizedMax = Math.max(0, maxDepth);
    if (normalizedMax === 0) {
      outlineDepthLimit = 1;
      return 0;
    }

    outlineDepthLimit = clampNumber(outlineDepthLimit, 1, normalizedMax);
    return normalizedMax;
  }

  function updateOutlineDepthControls(maxDepth) {
    const normalizedMax = clampOutlineDepth(maxDepth);
    if (!outlineDepthValue || !outlineDepthDecrease || !outlineDepthIncrease) {
      return;
    }

    if (normalizedMax === 0) {
      outlineDepthValue.textContent = "0 / 0";
      outlineDepthDecrease.disabled = true;
      outlineDepthIncrease.disabled = true;
      return;
    }

    outlineDepthValue.textContent = `${outlineDepthLimit} / ${normalizedMax}`;
    outlineDepthDecrease.disabled = outlineDepthLimit <= 1;
    outlineDepthIncrease.disabled = outlineDepthLimit >= normalizedMax;
  }

  function changeOutlineDepth(delta) {
    const nextDepth = clampNumber(outlineDepthLimit + delta, 1, outlineDepthMax || 1);
    if (nextDepth === outlineDepthLimit) {
      return;
    }

    outlineDepthLimit = nextDepth;
    outlineCollapsedIds.clear();
    outlineExpandedIds.clear();
    renderSelectedOutlineTree();
  }

  function syncOutlineFontControls() {
    if (!outlineFontValue || !outlineFontDecrease || !outlineFontIncrease) {
      return;
    }

    outlineFontValue.textContent = `${outlineFontSizeSetting}px`;
    outlineFontDecrease.disabled = outlineFontSizeSetting <= OUTLINE_MIN_FONT_SIZE;
    outlineFontIncrease.disabled = outlineFontSizeSetting >= OUTLINE_MAX_FONT_SIZE;
  }

  function changeOutlineFontSize(delta) {
    const nextSize = normalizeOutlineFontSize(outlineFontSizeSetting + delta);
    if (nextSize === outlineFontSizeSetting) {
      return;
    }

    saveOutlineFontSize(nextSize);
  }

  function createOutlineEmpty(message) {
    const empty = document.createElement("p");
    empty.className = "mdfx-outline-empty";
    empty.textContent = message;
    return empty;
  }

  function findOutlineHeadingById(id) {
    for (const message of outlineMessages) {
      const heading = message.headings.find((item) => item.id === id);
      if (heading) {
        return heading;
      }
    }

    return null;
  }

  function getSelectedOutlineMessage() {
    return outlineMessages.find((message) => message.key === outlineSelectedKey) || null;
  }

  function getOutlineMessageTopElement(message) {
    if (!message) {
      return null;
    }

    if (message.user?.isConnected) {
      return message.user;
    }

    if (message.root?.isConnected) {
      return message.root;
    }

    return message.parts.find((part) => part?.isConnected) || null;
  }

  function scrollToSelectedOutlineMessage() {
    const message = getSelectedOutlineMessage();
    const target = getOutlineMessageTopElement(message);
    if (!target) {
      scheduleChatGptOutlineUpdate();
      return;
    }

    scrollElementToOutlineAnchor(target);

    outlineManualSelectionUntil = 0;
    scheduleCurrentOutlineHeadingUpdate(true);
  }

  function getOutlineViewportAnchorTop() {
    return clampNumber(
      window.innerHeight * (1 - OUTLINE_VIEWPORT_ANCHOR_FROM_BOTTOM_RATIO),
      80,
      Math.max(80, window.innerHeight - 120)
    );
  }

  function findOutlineScrollContainer(element) {
    let current = element?.parentElement || null;

    while (
      current &&
      current !== document.body &&
      current !== document.documentElement
    ) {
      if (isScrollableOutlineContext(current)) {
        return current;
      }
      current = current.parentElement;
    }

    return document.scrollingElement || document.documentElement;
  }

  function scrollElementToOutlineAnchor(element) {
    if (!element || !element.isConnected) {
      return;
    }

    const delta = element.getBoundingClientRect().top - getOutlineViewportAnchorTop();
    const container = findOutlineScrollContainer(element);
    if (container === document.scrollingElement || container === document.documentElement) {
      window.scrollBy({ top: delta, behavior: "smooth" });
      return;
    }

    container.scrollBy({ top: delta, behavior: "smooth" });
  }

  function getCurrentOutlinePosition(messages) {
    const positions = [];

    for (const message of messages) {
      for (const heading of message.headings) {
        const element = heading.element;
        if (!element || !element.isConnected || !isVisibleOutlineElement(element)) {
          continue;
        }

        positions.push({
          message,
          heading,
          rect: element.getBoundingClientRect()
        });
      }
    }

    if (positions.length === 0) {
      return null;
    }

    positions.sort((a, b) => {
      if (a.heading.element === b.heading.element) {
        return 0;
      }

      const order = a.heading.element.compareDocumentPosition(b.heading.element);
      if (order & Node.DOCUMENT_POSITION_FOLLOWING) {
        return -1;
      }
      if (order & Node.DOCUMENT_POSITION_PRECEDING) {
        return 1;
      }
      return 0;
    });

    const anchorTop = getOutlineViewportAnchorTop();
    const activeThreshold = anchorTop + OUTLINE_ANCHOR_TOLERANCE_PX;
    let active = null;
    let next = null;

    for (const position of positions) {
      if (position.rect.top <= activeThreshold) {
        active = position;
        continue;
      }

      if (!next) {
        next = position;
      }
      break;
    }

    return active || next || positions[positions.length - 1];
  }

  function findVisibleOutlineButton(headingId) {
    let currentId = headingId;

    while (currentId) {
      const buttons = outlineTree?.querySelectorAll("[data-outline-heading-id]") || [];
      for (const button of buttons) {
        if (
          button.dataset.outlineHeadingId === currentId &&
          isVisibleOutlineControl(button)
        ) {
          return button;
        }
      }

      currentId = outlineHeadingParentIds.get(currentId) || "";
    }

    return null;
  }

  function isVisibleOutlineControl(element) {
    if (!isElementNode(element) || !element.isConnected) {
      return false;
    }

    let current = element;
    while (current && current !== outlinePanel) {
      if (current.hidden) {
        return false;
      }

      const style = window.getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      current = current.parentElement;
    }

    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function clearCurrentOutlineHeading() {
    if (!outlineTree) {
      return;
    }

    for (const button of outlineTree.querySelectorAll("[aria-current='location']")) {
      button.removeAttribute("aria-current");
    }
    outlineActiveHeadingId = "";
  }

  function setCurrentOutlineHeading(headingId) {
    if (!outlineTree) {
      return;
    }

    const changed = outlineActiveHeadingId !== headingId;
    const button = findVisibleOutlineButton(headingId);
    for (const current of outlineTree.querySelectorAll("[aria-current='location']")) {
      if (current !== button) {
        current.removeAttribute("aria-current");
      }
    }

    if (!button) {
      outlineActiveHeadingId = "";
      return;
    }

    button.setAttribute("aria-current", "location");
    outlineActiveHeadingId = headingId;

    if (!changed) {
      return;
    }

    const buttonRect = button.getBoundingClientRect();
    const treeRect = outlineTree.getBoundingClientRect();
    if (buttonRect.top < treeRect.top || buttonRect.bottom > treeRect.bottom) {
      button.scrollIntoView({ block: "nearest" });
    }
  }

  function updateCurrentOutlineHeading(syncSelectedAnswer) {
    if (!isEnabled || !outlineTree || outlineMessages.length === 0) {
      clearCurrentOutlineHeading();
      return;
    }

    const messages = syncSelectedAnswer
      ? outlineMessages
      : [getSelectedOutlineMessage()].filter(Boolean);
    const currentPosition = getCurrentOutlinePosition(messages);
    if (!currentPosition) {
      clearCurrentOutlineHeading();
      return;
    }

    if (
      syncSelectedAnswer &&
      currentPosition.message.key &&
      currentPosition.message.key !== outlineSelectedKey
    ) {
      outlineSelectedKey = currentPosition.message.key;
      if (outlineSelect) {
        outlineSelect.value = outlineSelectedKey;
      }
      renderSelectedOutlineTree();
      return;
    }

    setCurrentOutlineHeading(currentPosition.heading.id);
  }

  function scheduleCurrentOutlineHeadingUpdate(syncSelectedAnswer) {
    if (!isEnabled) {
      return;
    }

    outlineScrollSyncSelectedAnswer =
      outlineScrollSyncSelectedAnswer || Boolean(syncSelectedAnswer);

    if (outlineScrollSpyFrame) {
      return;
    }

    outlineScrollSpyFrame = window.requestAnimationFrame(() => {
      const shouldSyncSelectedAnswer = outlineScrollSyncSelectedAnswer;
      outlineScrollSpyFrame = 0;
      outlineScrollSyncSelectedAnswer = false;
      updateCurrentOutlineHeading(shouldSyncSelectedAnswer);
    });
  }

  function isScrollableOutlineContext(element) {
    if (!isElementNode(element) || isOutlineNode(element)) {
      return false;
    }

    const style = window.getComputedStyle(element);
    const overflow = `${style.overflow} ${style.overflowY} ${style.overflowX}`;
    if (!/(auto|scroll|overlay)/.test(overflow)) {
      return false;
    }

    return (
      element.scrollHeight > element.clientHeight + 2 ||
      element.scrollWidth > element.clientWidth + 2
    );
  }

  function collectOutlineScrollTargets() {
    const targets = new Set();

    for (const message of outlineMessages) {
      for (const heading of message.headings) {
        let current = heading.element?.parentElement || null;
        while (
          current &&
          current !== document.body &&
          current !== document.documentElement
        ) {
          if (isScrollableOutlineContext(current)) {
            targets.add(current);
          }
          current = current.parentElement;
        }
      }
    }

    return targets;
  }

  function syncOutlineScrollTargets() {
    if (!outlineScrollSpyAttached) {
      return;
    }

    const nextTargets = collectOutlineScrollTargets();
    for (const target of outlineScrollTargets) {
      if (!nextTargets.has(target)) {
        target.removeEventListener("scroll", handleOutlineScrollEvent);
        outlineScrollTargets.delete(target);
      }
    }

    for (const target of nextTargets) {
      if (outlineScrollTargets.has(target)) {
        continue;
      }

      target.addEventListener("scroll", handleOutlineScrollEvent, { passive: true });
      outlineScrollTargets.add(target);
    }
  }

  function handleOutlineScrollEvent(event) {
    if (event?.target && isOutlineNode(event.target)) {
      return;
    }

    if (event?.type === "resize") {
      placeChatGptOutlinePanel();
    }

    outlineManualSelectionUntil = 0;
    scheduleCurrentOutlineHeadingUpdate(true);
  }

  function attachOutlineScrollSpy() {
    if (outlineScrollSpyAttached) {
      return;
    }

    window.addEventListener("scroll", handleOutlineScrollEvent, true);
    window.addEventListener("resize", handleOutlineScrollEvent);
    outlineScrollSpyAttached = true;
    syncOutlineScrollTargets();
    startOutlineScrollPolling();
  }

  function detachOutlineScrollSpy() {
    if (!outlineScrollSpyAttached) {
      return;
    }

    window.removeEventListener("scroll", handleOutlineScrollEvent, true);
    window.removeEventListener("resize", handleOutlineScrollEvent);
    for (const target of outlineScrollTargets) {
      target.removeEventListener("scroll", handleOutlineScrollEvent);
    }
    outlineScrollTargets.clear();
    if (outlineScrollSpyFrame) {
      window.cancelAnimationFrame(outlineScrollSpyFrame);
      outlineScrollSpyFrame = 0;
    }
    outlineScrollSyncSelectedAnswer = false;
    outlineScrollSpyAttached = false;
    outlineActiveHeadingId = "";
    stopOutlineScrollPolling();
  }

  function startOutlineScrollPolling() {
    if (outlineScrollPollTimer) {
      return;
    }

    outlineScrollPollTimer = window.setInterval(() => {
      if (!isEnabled || !outlinePanel?.isConnected) {
        return;
      }

      syncOutlineScrollTargets();
      scheduleCurrentOutlineHeadingUpdate(Date.now() > outlineManualSelectionUntil);
    }, 400);
  }

  function stopOutlineScrollPolling() {
    if (!outlineScrollPollTimer) {
      return;
    }

    window.clearInterval(outlineScrollPollTimer);
    outlineScrollPollTimer = 0;
  }

  function scrollToOutlineHeading(id) {
    const heading = findOutlineHeadingById(id);
    const element = heading?.element;
    if (!element || !element.isConnected) {
      scheduleChatGptOutlineUpdate();
      return;
    }

    scrollElementToOutlineAnchor(element);

    element.classList.add(OUTLINE_HIGHLIGHT_CLASS);
    window.setTimeout(() => {
      element.classList.remove(OUTLINE_HIGHLIGHT_CLASS);
    }, 1600);
  }

  function createOutlineNode(node, depth) {
    const hasChildren = node.children.length > 0;
    const expandedBeyondDepth = outlineExpandedIds.has(node.heading.id);
    const collapsedByDepth = hasChildren && depth >= outlineDepthLimit && !expandedBeyondDepth;
    const collapsed = hasChildren && (
      outlineCollapsedIds.has(node.heading.id) || collapsedByDepth
    );
    const canShowChildren = hasChildren && !collapsed;
    const item = document.createElement("li");
    item.className = hasChildren
      ? "mdfx-outline-node mdfx-outline-node-has-children"
      : "mdfx-outline-node mdfx-outline-node-leaf";
    item.setAttribute("role", "treeitem");
    if (hasChildren) {
      item.setAttribute("aria-expanded", String(canShowChildren));
    }

    const row = document.createElement("div");
    row.className = "mdfx-outline-node-row";

    if (hasChildren) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "mdfx-outline-node-toggle";
      toggle.textContent = "";
      toggle.dataset.direction = collapsed ? "right" : "down";
      toggle.setAttribute("aria-label", collapsed ? "하위 항목 펼치기" : "하위 항목 접기");
      toggle.addEventListener("click", () => {
        if (collapsed) {
          outlineCollapsedIds.delete(node.heading.id);
          outlineExpandedIds.add(node.heading.id);
        } else {
          outlineCollapsedIds.add(node.heading.id);
          outlineExpandedIds.delete(node.heading.id);
        }
        renderSelectedOutlineTree();
      });
      row.append(toggle);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "mdfx-outline-node-spacer";
      spacer.setAttribute("aria-hidden", "true");
      row.append(spacer);
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "mdfx-outline-node-button";
    button.dataset.outlineHeadingId = node.heading.id;
    button.textContent = node.heading.title;
    button.title = node.heading.title;
    button.addEventListener("click", () => {
      scrollToOutlineHeading(node.heading.id);
    });
    row.append(button);
    item.append(row);

    if (canShowChildren) {
      const childList = document.createElement("ul");
      childList.className = "mdfx-outline-list";
      childList.setAttribute("role", "group");
      childList.hidden = collapsed;

      for (const child of node.children) {
        childList.append(createOutlineNode(child, depth + 1));
      }

      item.append(childList);
    }

    return item;
  }

  function renderSelectedOutlineTree() {
    if (!outlineTree) {
      return;
    }

    outlineTree.replaceChildren();

    const selectedMessage = outlineMessages.find(
      (message) => message.key === outlineSelectedKey
    );

    if (!selectedMessage) {
      outlineTitle.textContent = "개요";
      outlineDepthMax = 0;
      outlineHeadingParentIds.clear();
      updateOutlineDepthControls(outlineDepthMax);
      clearCurrentOutlineHeading();
      outlineTree.append(createOutlineEmpty("표시할 답변이 없습니다."));
      return;
    }

    const label = selectedMessage.kind === "page" ? "본문" : "답변";
    outlineTitle.textContent =
      outlineMessages.length > 1
        ? `${label} ${selectedMessage.index + 1} 개요`
        : `${label} 개요`;

    if (selectedMessage.headings.length === 0) {
      outlineDepthMax = 0;
      outlineHeadingParentIds.clear();
      updateOutlineDepthControls(outlineDepthMax);
      clearCurrentOutlineHeading();
      outlineTree.append(
        createOutlineEmpty("이 항목에서 마크다운 헤더를 찾지 못했습니다.")
      );
      return;
    }

    outlineHeadingParentIds.clear();
    const tree = buildOutlineTree(selectedMessage.headings);
    outlineDepthMax = getOutlineTreeDepth(tree);
    updateOutlineDepthControls(outlineDepthMax);

    const list = document.createElement("ul");
    list.className = "mdfx-outline-list";
    list.setAttribute("role", "group");

    for (const node of tree) {
      list.append(createOutlineNode(node, 1));
    }

    outlineTree.append(list);
    scheduleCurrentOutlineHeadingUpdate(false);
  }

  function renderChatGptOutline() {
    if (!isEnabled || !outlineEnabledSetting) {
      removeChatGptOutline();
      return;
    }

    const messages = getOutlineMessages();
    if (!shouldShowOutline(messages)) {
      removeChatGptOutline();
      return;
    }

    const panel = ensureChatGptOutline();
    if (!panel || !outlineSelect) {
      return;
    }

    const signature = messages
      .map((message) =>
        [
          message.key,
          message.preview,
          message.headings.map((heading) => `${heading.id}:${heading.level}:${heading.title}`).join("|")
        ].join(":")
      )
      .join("||");

    if (signature === outlineSignature && outlineSelect.value === outlineSelectedKey) {
      placeChatGptOutlinePanel();
      syncOutlineScrollTargets();
      scheduleCurrentOutlineHeadingUpdate(false);
      return;
    }

    outlineMessages = messages;
    outlineSignature = signature;

    if (!outlineMessages.some((message) => message.key === outlineSelectedKey)) {
      const latestWithHeadings = [...outlineMessages]
        .reverse()
        .find((message) => message.headings.length > 0);
      outlineSelectedKey =
        latestWithHeadings?.key || outlineMessages[outlineMessages.length - 1]?.key || "";
    }

    outlineSelect.replaceChildren();
    outlineSelect.disabled = outlineMessages.length === 0;
    if (outlineMoveButton) {
      outlineMoveButton.disabled = outlineMessages.length === 0;
    }

    if (outlineMessages.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "항목 없음";
      outlineSelect.append(option);
    } else {
      for (const message of outlineMessages) {
        const option = document.createElement("option");
        option.value = message.key;
        const label = message.kind === "page" ? "본문" : "답변";
        option.textContent = `${label} ${message.index + 1} - ${message.preview || "헤더 없음"}`;
        outlineSelect.append(option);
      }
    }

    outlineSelect.value = outlineSelectedKey;
    renderSelectedOutlineTree();
    syncOutlineScrollTargets();
  }

  function scheduleChatGptOutlineUpdate() {
    if (!isEnabled || !outlineEnabledSetting) {
      removeChatGptOutline();
      return;
    }

    window.clearTimeout(outlineUpdateTimer);
    outlineUpdateTimer = window.setTimeout(() => {
      outlineUpdateTimer = 0;
      renderChatGptOutline();
    }, OUTLINE_UPDATE_DELAY_MS);
  }

  function escapeCssIdent(value) {
    if (window.CSS?.escape) {
      return window.CSS.escape(value);
    }

    return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function escapeCssString(value) {
    return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }

  function isUniqueSelector(selector) {
    try {
      return document.querySelectorAll(selector).length === 1;
    } catch (error) {
      return false;
    }
  }

  function getElementSelectorSegment(element) {
    const tagName = element.tagName.toLowerCase();
    const stableAttributes = [
      "data-testid",
      "data-test-id",
      "data-message-author-role",
      "role",
      "aria-label"
    ];

    for (const attribute of stableAttributes) {
      const value = element.getAttribute(attribute);
      if (value && value.length <= 80) {
        const selector = `${tagName}[${attribute}="${escapeCssString(value)}"]`;
        if (element.parentElement?.querySelectorAll(selector).length === 1) {
          return selector;
        }
      }
    }

    if (!element.parentElement) {
      return tagName;
    }

    const sameTagSiblings = Array.from(element.parentElement.children)
      .filter((child) => child.tagName === element.tagName);
    if (sameTagSiblings.length <= 1) {
      return tagName;
    }

    return `${tagName}:nth-of-type(${sameTagSiblings.indexOf(element) + 1})`;
  }

  function buildElementSelector(element) {
    if (!isElementNode(element)) {
      return "";
    }

    if (element.id) {
      const selector = `#${escapeCssIdent(element.id)}`;
      if (isUniqueSelector(selector)) {
        return selector;
      }
    }

    const segments = [];
    let current = element;
    while (
      current &&
      current !== document.body &&
      current !== document.documentElement
    ) {
      segments.unshift(getElementSelectorSegment(current));
      const selector = segments.join(" > ");
      if (isUniqueSelector(selector)) {
        return selector;
      }
      current = current.parentElement;
    }

    return segments.length > 0 ? `body > ${segments.join(" > ")}` : "body";
  }

  function getSelectableElement(target) {
    const element = isElementNode(target) ? target : target?.parentElement;
    if (!element || isOutlineNode(element)) {
      return null;
    }

    if (
      element.closest(
        ".mdfx-frame-selection-box, .mdfx-frame-selection-label, script, style"
      )
    ) {
      return null;
    }

    const frame = element.closest(SELECTABLE_FRAME_SELECTOR);
    return frame && !isOutlineNode(frame) ? frame : element;
  }

  function updateFrameSelectionOverlay(element) {
    if (!frameSelectionState || !element) {
      return;
    }

    const rect = element.getBoundingClientRect();
    frameSelectionState.box.style.left = `${Math.max(0, rect.left)}px`;
    frameSelectionState.box.style.top = `${Math.max(0, rect.top)}px`;
    frameSelectionState.box.style.width = `${Math.max(0, rect.width)}px`;
    frameSelectionState.box.style.height = `${Math.max(0, rect.height)}px`;

    const labelTop = Math.max(8, rect.top - 34);
    const labelLeft = Math.max(8, Math.min(rect.left, window.innerWidth - 180));
    frameSelectionState.label.style.left = `${labelLeft}px`;
    frameSelectionState.label.style.top = `${labelTop}px`;
    frameSelectionState.label.textContent = "적용할 질문/답변 영역을 클릭";
  }

  function stopFrameSelection() {
    if (!frameSelectionState) {
      return;
    }

    document.removeEventListener("mousemove", frameSelectionState.handleMove, true);
    document.removeEventListener("click", frameSelectionState.handleClick, true);
    document.removeEventListener("keydown", frameSelectionState.handleKeyDown, true);
    frameSelectionState.box.remove();
    frameSelectionState.label.remove();
    frameSelectionState = null;
    document.documentElement?.classList.remove(SELECTING_ROOT_CLASS);
  }

  function saveSelectedFrame(element) {
    const selector = buildElementSelector(element);
    if (!selector || !host) {
      return;
    }

    chrome.storage.local.get(
      {
        [ALLOWED_HOSTS_STORAGE_KEY]: [],
        [HOST_SELECTORS_STORAGE_KEY]: {}
      },
      (result) => {
        const hosts = normalizeAllowedHosts([
          ...normalizeAllowedHosts(result[ALLOWED_HOSTS_STORAGE_KEY]),
          host
        ]);
        const selectors = {
          ...normalizeHostSelectors(result[HOST_SELECTORS_STORAGE_KEY]),
          [host]: selector
        };

        chrome.storage.local.set({
          [ALLOWED_HOSTS_STORAGE_KEY]: hosts,
          [HOST_SELECTORS_STORAGE_KEY]: selectors
        });
      }
    );
  }

  function startFrameSelection() {
    if (!document.body) {
      return false;
    }

    stopFrameSelection();
    ensureExtensionStyle();

    const box = document.createElement("div");
    box.className = "mdfx-frame-selection-box";
    const label = document.createElement("div");
    label.className = "mdfx-frame-selection-label";
    label.textContent = "적용할 질문/답변 영역을 클릭";
    document.body.append(box, label);
    document.documentElement?.classList.add(SELECTING_ROOT_CLASS);

    const handleMove = (event) => {
      const element = getSelectableElement(event.target);
      if (element) {
        updateFrameSelectionOverlay(element);
      }
    };

    const handleClick = (event) => {
      const element = getSelectableElement(event.target);
      if (!element) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      saveSelectedFrame(element);
      stopFrameSelection();
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        stopFrameSelection();
      }
    };

    frameSelectionState = {
      box,
      label,
      handleMove,
      handleClick,
      handleKeyDown
    };

    document.addEventListener("mousemove", handleMove, true);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeyDown, true);
    updateFrameSelectionOverlay(document.body);
    return true;
  }

  function applyManualRuntimeSettings(settings) {
    if (!settings || typeof settings !== "object") {
      return;
    }

    globalEnabledSetting = settings.enabled !== false;
    katexEnabledSetting = settings.katexEnabled !== false;
    outlineEnabledSetting = settings.outlineEnabled !== false;
    textFontSetting = normalizeFontSetting(settings.textFont);
    mathFontSetting = normalizeFontSetting(settings.mathFont);
    fontSizeSetting = normalizeFontSizeSetting(settings.fontSize);
    applyFontSettings(textFontSetting, mathFontSetting, fontSizeSetting);
    syncRuntimeEnabled();
  }

  function getManualApplyRoot() {
    return (
      getCustomHostRoot() ||
      document.querySelector("main") ||
      document.querySelector("[role='main']") ||
      document.querySelector("article") ||
      document.body
    );
  }

  function clearQueuedContainerProcessing(containers) {
    for (const container of containers) {
      const timerId = containerTimers.get(container);
      if (timerId) {
        window.clearTimeout(timerId);
        containerTimers.delete(container);
      }
    }
  }

  function runManualFollowupApply() {
    if (!isEnabled || !document.body) {
      return;
    }

    schedule(document.body);
    if (outlineEnabledSetting) {
      outlineSignature = "";
      scheduleChatGptOutlineUpdate();
    }
  }

  function scheduleManualFollowupApplies() {
    for (const delay of [160, 520, 1400]) {
      window.setTimeout(runManualFollowupApply, delay);
    }
  }

  function forceApplyExtensionNow() {
    if (!document.body) {
      return { ok: false, reason: "document-not-ready" };
    }

    syncRuntimeEnabled();
    if (!isEnabled) {
      return {
        ok: false,
        reason: canRunOnCurrentPage() ? "disabled" : "not-enabled-for-host"
      };
    }

    ensureObserver();
    applyFontSettings(textFontSetting, mathFontSetting, fontSizeSetting);

    const manualRoot = getManualApplyRoot();
    const fontTargets = collectFontTargets(document.body);
    if (manualRoot && fontTargets.size === 0) {
      fontTargets.add(manualRoot);
    }

    for (const target of fontTargets) {
      registerContainer(target);
    }

    const containers = collectContainers(document.body);
    if (manualRoot && containers.size === 0) {
      containers.add(manualRoot);
    }

    clearQueuedContainerProcessing(containers);
    for (const container of containers) {
      processContainer(container);
    }

    rerenderInlineMath(document);
    outlineSignature = "";
    outlineManualSelectionUntil = 0;

    if (outlineEnabledSetting) {
      renderChatGptOutline();
      scheduleCurrentOutlineHeadingUpdate(true);
    } else {
      removeChatGptOutline();
    }

    scheduleManualFollowupApplies();

    return {
      ok: true,
      fontTargets: fontTargets.size,
      containers: containers.size,
      outlineEnabled: outlineEnabledSetting,
      outlineMessages: outlineMessages.length,
      outlineHeadings: outlineMessages.reduce(
        (sum, message) => sum + message.headings.length,
        0
      )
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "mdfxStartFrameSelection") {
      sendResponse({ ok: startFrameSelection() });
      return false;
    }

    if (message?.type === "mdfxManualApply") {
      applyManualRuntimeSettings(message.settings);
      sendResponse(forceApplyExtensionNow());
      return false;
    }

    return false;
  });

  function looksLikeInlineMath(expression) {
    const trimmed = expression.trim();
    if (!trimmed) {
      return false;
    }

    if (trimmed.length > 160 || INLINE_MATH_NUMERIC.test(trimmed)) {
      return false;
    }

    if (INLINE_MATH_HINT.test(trimmed)) {
      return true;
    }

    if (/^[A-Za-z][A-Za-z0-9]{0,12}$/.test(trimmed)) {
      return true;
    }

    return false;
  }

  function readLatexCommand(source, index) {
    let cursor = index + 1;
    if (cursor >= source.length) {
      return null;
    }

    if (!/[A-Za-z]/.test(source[cursor])) {
      return { name: source[cursor], next: cursor + 1 };
    }

    const start = cursor;
    while (cursor < source.length && /[A-Za-z]/.test(source[cursor])) {
      cursor += 1;
    }

    return { name: source.slice(start, cursor), next: cursor };
  }

  function parseMathExpression(source, startIndex, stopChar) {
    const fragment = document.createDocumentFragment();
    let cursor = startIndex;

    while (cursor < source.length) {
      const ch = source[cursor];
      if (stopChar && ch === stopChar) {
        return { ok: true, node: fragment, next: cursor };
      }

      if (ch === "}") {
        return { ok: false };
      }

      if (/\s/.test(ch)) {
        fragment.append(document.createTextNode(" "));
        cursor += 1;
        continue;
      }

      const atom = parseMathAtom(source, cursor);
      if (!atom || !atom.ok) {
        return { ok: false };
      }

      cursor = atom.next;
      let baseNode = atom.node;
      let supNode = null;
      let subNode = null;

      while (cursor < source.length && (source[cursor] === "^" || source[cursor] === "_")) {
        const mark = source[cursor];
        cursor += 1;
        const script = parseMathScript(source, cursor);
        if (!script || !script.ok) {
          return { ok: false };
        }
        cursor = script.next;

        if (mark === "^") {
          if (supNode) {
            return { ok: false };
          }
          supNode = script.node;
        } else {
          if (subNode) {
            return { ok: false };
          }
          subNode = script.node;
        }
      }

      if (!supNode && !subNode) {
        fragment.append(baseNode);
        continue;
      }

      const symbol = document.createElement("span");
      symbol.className = "mdfx-msym";
      symbol.append(baseNode);

      if (supNode) {
        const sup = document.createElement("sup");
        sup.className = "mdfx-sup";
        sup.append(supNode);
        symbol.append(sup);
      }

      if (subNode) {
        const sub = document.createElement("sub");
        sub.className = "mdfx-sub";
        sub.append(subNode);
        symbol.append(sub);
      }

      fragment.append(symbol);
    }

    if (stopChar) {
      return { ok: false };
    }

    return { ok: true, node: fragment, next: cursor };
  }

  function parseGroupedMath(source, index) {
    if (source[index] !== "{") {
      return null;
    }

    const group = parseMathExpression(source, index + 1, "}");
    if (!group || !group.ok || source[group.next] !== "}") {
      return null;
    }

    return { ok: true, node: group.node, next: group.next + 1 };
  }

  function parseMathScript(source, index) {
    if (index >= source.length) {
      return { ok: false };
    }

    if (source[index] === "{") {
      const grouped = parseGroupedMath(source, index);
      if (!grouped || !grouped.ok) {
        return { ok: false };
      }
      return grouped;
    }

    return parseMathAtom(source, index);
  }

  function parseMathAtom(source, index) {
    if (index >= source.length) {
      return { ok: false };
    }

    const ch = source[index];

    if (ch === "{") {
      const grouped = parseGroupedMath(source, index);
      if (!grouped || !grouped.ok) {
        return { ok: false };
      }
      return grouped;
    }

    if (ch === "\\") {
      const command = readLatexCommand(source, index);
      if (!command) {
        return { ok: false };
      }

      const commandName = command.name;
      if (Object.prototype.hasOwnProperty.call(LATEX_GREEK, commandName)) {
        const greek = document.createElement("span");
        greek.textContent = LATEX_GREEK[commandName];
        return { ok: true, node: greek, next: command.next };
      }

      if (Object.prototype.hasOwnProperty.call(LATEX_SYMBOLS, commandName)) {
        const symbol = document.createElement("span");
        symbol.className = "mdfx-op";
        symbol.textContent = LATEX_SYMBOLS[commandName];
        return { ok: true, node: symbol, next: command.next };
      }

      if (Object.prototype.hasOwnProperty.call(LATEX_SPACES, commandName)) {
        return {
          ok: true,
          node: document.createTextNode(LATEX_SPACES[commandName]),
          next: command.next
        };
      }

      if (commandName === "left" || commandName === "right") {
        return { ok: true, node: document.createTextNode(""), next: command.next };
      }

      if (/^[{}_\\^$%#&]$/.test(commandName)) {
        return {
          ok: true,
          node: document.createTextNode(commandName),
          next: command.next
        };
      }

      if (commandName === "frac") {
        const numerator = parseGroupedMath(source, command.next);
        if (!numerator || !numerator.ok) {
          return { ok: false };
        }

        const denominator = parseGroupedMath(source, numerator.next);
        if (!denominator || !denominator.ok) {
          return { ok: false };
        }

        const frac = document.createElement("span");
        frac.className = "mdfx-frac";

        const num = document.createElement("span");
        num.className = "mdfx-frac-num";
        num.append(numerator.node);

        const den = document.createElement("span");
        den.className = "mdfx-frac-den";
        den.append(denominator.node);

        frac.append(num, den);
        return { ok: true, node: frac, next: denominator.next };
      }

      if (LATEX_TEXT_COMMANDS.has(commandName)) {
        const grouped = parseGroupedMath(source, command.next);
        if (!grouped || !grouped.ok) {
          return { ok: false };
        }

        const textNode = document.createElement("span");
        textNode.className = "mdfx-text";
        textNode.append(grouped.node);
        return { ok: true, node: textNode, next: grouped.next };
      }

      return { ok: false };
    }

    if (ch === "}") {
      return { ok: false };
    }

    return { ok: true, node: document.createTextNode(ch), next: index + 1 };
  }

  function renderInlineMath(expression) {
    if (katexEnabledSetting && globalThis.katex?.renderToString) {
      try {
        const wrapper = document.createElement("span");
        wrapper.className = "mdfx-math-inline mdfx-katex-inline";
        wrapper.dataset.mdfxExpression = expression;
        wrapper.innerHTML = globalThis.katex.renderToString(expression, {
          displayMode: false,
          output: "htmlAndMathml",
          throwOnError: true,
          strict: "ignore",
          trust: false
        });
        return wrapper;
      } catch {
        // Fall through to the lightweight parser below.
      }
    }

    const parsed = parseMathExpression(expression, 0);
    if (!parsed || !parsed.ok || parsed.next !== expression.length) {
      return null;
    }

    const wrapper = document.createElement("span");
    wrapper.className = "mdfx-math-inline mdfx-math-fallback";
    wrapper.dataset.mdfxExpression = expression;
    wrapper.append(parsed.node);
    return wrapper;
  }

  function findInlineMathRanges(text) {
    const ranges = [];
    let cursor = 0;

    while (cursor < text.length) {
      const open = text.indexOf("$", cursor);
      if (open === -1) {
        break;
      }

      if (open > 0 && text[open - 1] === "\\") {
        cursor = open + 1;
        continue;
      }

      if (open + 1 < text.length && text[open + 1] === "$") {
        cursor = open + 2;
        continue;
      }

      let close = open + 1;
      let foundClose = -1;

      while (close < text.length) {
        if (text[close] === "\n") {
          break;
        }

        if (text[close] === "$" && text[close - 1] !== "\\") {
          foundClose = close;
          break;
        }

        close += 1;
      }

      if (foundClose === -1) {
        cursor = open + 1;
        continue;
      }

      const expression = text.slice(open + 1, foundClose);
      if (looksLikeInlineMath(expression)) {
        ranges.push({
          start: open,
          end: foundClose + 1,
          expression
        });
      }

      cursor = foundClose + 1;
    }

    return ranges;
  }

  function buildInlineMathFragment(text) {
    const ranges = findInlineMathRanges(text);
    const fragment = document.createDocumentFragment();
    let changed = false;
    let cursor = 0;

    for (const range of ranges) {
      if (range.start > cursor) {
        fragment.append(document.createTextNode(text.slice(cursor, range.start)));
      }

      const mathNode = renderInlineMath(range.expression);
      if (!mathNode) {
        fragment.append(document.createTextNode(text.slice(range.start, range.end)));
      } else {
        fragment.append(mathNode);
        changed = true;
      }

      cursor = range.end;
    }

    if (cursor < text.length) {
      fragment.append(document.createTextNode(text.slice(cursor)));
    }

    return { fragment, changed };
  }

  function repairInlineMath(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const targets = [];
    let anyChanged = false;

    while (walker.nextNode()) {
      const textNode = walker.currentNode;
      const value = textNode.nodeValue;
      if (!value || !value.includes("$")) {
        continue;
      }
      if (shouldIgnore(textNode)) {
        continue;
      }
      targets.push(textNode);
    }

    for (const textNode of targets) {
      const value = textNode.nodeValue;
      const { fragment, changed } = buildInlineMathFragment(value);
      if (changed) {
        textNode.replaceWith(fragment);
        anyChanged = true;
      }
    }

    if (anyChanged) {
      ensureExtensionStyle();
    }
  }

  function rerenderInlineMath(root = document) {
    const scope = root?.querySelectorAll ? root : document;
    const mathNodes = Array.from(
      scope.querySelectorAll(".mdfx-math-inline[data-mdfx-expression]")
    );

    if (isElementNode(root) && root.matches(".mdfx-math-inline[data-mdfx-expression]")) {
      mathNodes.unshift(root);
    }

    for (const mathNode of mathNodes) {
      const expression = mathNode.dataset.mdfxExpression;
      if (!expression) {
        continue;
      }

      const replacement = renderInlineMath(expression);
      if (replacement) {
        mathNode.replaceWith(replacement);
      }
    }
  }

  function edgeChar(node, direction) {
    let current = node;

    while (current) {
      current =
        direction === "previous" ? current.previousSibling : current.nextSibling;
      if (!current) {
        return "";
      }

      if (isTextNode(current)) {
        const value = current.nodeValue || "";
        const cleaned =
          direction === "previous"
            ? value.replace(/\s+$/g, "")
            : value.replace(/^\s+/g, "");

        if (!cleaned) {
          continue;
        }
        return direction === "previous"
          ? cleaned[cleaned.length - 1]
          : cleaned[0];
      }

      if (isElementNode(current)) {
        if (current.matches(IGNORE_ANCESTOR_SELECTOR)) {
          continue;
        }

        const text = current.textContent || "";
        const cleaned =
          direction === "previous"
            ? text.replace(/\s+$/g, "")
            : text.replace(/^\s+/g, "");

        if (!cleaned) {
          continue;
        }

        return direction === "previous"
          ? cleaned[cleaned.length - 1]
          : cleaned[0];
      }
    }

    return "";
  }

  function looksLikeRangeDeletion(delNode) {
    if (shouldIgnore(delNode) || delNode.childElementCount > 0) {
      return false;
    }

    const text = (delNode.textContent || "").trim();
    if (!text) {
      return false;
    }

    const prev = edgeChar(delNode, "previous");
    const next = edgeChar(delNode, "next");

    if (!prev || !next) {
      return false;
    }

    if (!PREV_BOUNDARY.test(prev) || !NEXT_BOUNDARY.test(next)) {
      return false;
    }

    return text.length <= 80;
  }

  function repairSingleTildeStrikethrough(container) {
    const delNodes = container.querySelectorAll("del");
    for (const delNode of delNodes) {
      if (!looksLikeRangeDeletion(delNode)) {
        continue;
      }

      const replacement = document.createTextNode(`~${delNode.textContent || ""}~`);
      delNode.replaceWith(replacement);
    }
  }

  function processContainer(container) {
    if (!isEnabled) {
      return;
    }

    registerContainer(container);
    container.normalize();
    repairSingleTildeStrikethrough(container);
    repairInlineMath(container);
    repairBold(container);
    repairBoldAcrossNodes(container);
  }

  function collectContainers(root) {
    const containers = new Set();

    if (isTextNode(root)) {
      const container = findAssistantContainer(root);
      if (container) {
        containers.add(container);
      }
      addChatGptAssistantContainers(root, containers);
      addAiStudioContainer(root, containers);
      addCustomHostContainer(root, containers);
      return containers;
    }

    if (!isElementNode(root)) {
      return containers;
    }

    const nearest = findAssistantContainer(root);
    if (nearest) {
      containers.add(nearest);
    }

    addChatGptAssistantContainers(root, containers);

    for (const selector of ASSISTANT_SELECTORS) {
      if (root.matches(selector)) {
        containers.add(root);
      }
      const found = root.querySelectorAll(selector);
      for (const node of found) {
        containers.add(node);
      }
    }

    addAiStudioContainer(root, containers);
    addCustomHostContainer(root, containers);

    return containers;
  }

  function collectFontTargets(root) {
    const targets = new Set();

    if (isTextNode(root)) {
      const container = findFontTarget(root);
      if (container) {
        targets.add(container);
      }
      addChatGptAssistantContainers(root, targets);
      addAiStudioContainer(root, targets);
      addCustomFontTarget(root, targets);
      return targets;
    }

    if (!isElementNode(root)) {
      return targets;
    }

    const nearest = findFontTarget(root);
    if (nearest) {
      targets.add(nearest);
    }

    addChatGptAssistantContainers(root, targets);

    for (const selector of FONT_TARGET_SELECTORS) {
      if (root.matches(selector)) {
        targets.add(root);
      }
      const found = root.querySelectorAll(selector);
      for (const node of found) {
        targets.add(node);
      }
    }

    addAiStudioContainer(root, targets);
    addCustomFontTarget(root, targets);

    return targets;
  }

  const pending = new Set();
  const containerTimers = new Map();
  const bootstrapRescanTimers = new Set();
  let queued = false;
  let globalEnabledSetting = true;
  let isEnabled = true;
  let observer = null;
  let aiStudioContentRoot = null;
  let loadRescanRegistered = false;
  let lifecycleHooksRegistered = false;
  let maintenanceRescanIntervalId = 0;
  let textFontSetting = "";
  let mathFontSetting = "";
  let fontSizeSetting = "";
  let katexEnabledSetting = true;
  let outlineEnabledSetting = true;
  let allowedHostsSetting = [];
  let hostSelectorsSetting = {};
  let frameSelectionState = null;
  let outlinePanel = null;
  let outlineTitle = null;
  let outlineToggle = null;
  let outlineSelect = null;
  let outlineMoveButton = null;
  let outlineTree = null;
  let outlineDepthDecrease = null;
  let outlineDepthIncrease = null;
  let outlineDepthValue = null;
  let outlineFontDecrease = null;
  let outlineFontIncrease = null;
  let outlineFontValue = null;
  let outlineResizeHandle = null;
  let outlineShiftTarget = null;
  let outlineUpdateTimer = 0;
  let outlineScrollSpyFrame = 0;
  let outlineScrollPollTimer = 0;
  let outlineScrollSpyAttached = false;
  let outlineScrollSyncSelectedAnswer = false;
  let outlineActiveHeadingId = "";
  let outlineManualSelectionUntil = 0;
  let outlineSelectedKey = "";
  let outlineSignature = "";
  let outlineHeadingIdCounter = 1;
  let outlineDepthLimit = 1;
  let outlineDepthMax = 0;
  let outlineWidthSetting = OUTLINE_DEFAULT_WIDTH;
  let outlineFontSizeSetting = OUTLINE_DEFAULT_FONT_SIZE;
  let outlineMessages = [];
  const outlineHeadingIds = new WeakMap();
  const outlineHeadingParentIds = new Map();
  const outlineCollapsedIds = new Set();
  const outlineExpandedIds = new Set();
  const outlineScrollTargets = new Set();

  function clearBootstrapRescans() {
    for (const timerId of bootstrapRescanTimers) {
      window.clearTimeout(timerId);
    }
    bootstrapRescanTimers.clear();
  }

  function requestDocumentRescan() {
    if (!isEnabled || !document.body) {
      return;
    }

    schedule(document.body);
    scheduleChatGptOutlineUpdate();
  }

  function scheduleBootstrapRescans() {
    if (!isEnabled || !document.body) {
      return;
    }

    clearBootstrapRescans();
    for (const delay of BOOTSTRAP_RESCAN_DELAYS_MS) {
      const timerId = window.setTimeout(() => {
        bootstrapRescanTimers.delete(timerId);
        requestDocumentRescan();
      }, delay);
      bootstrapRescanTimers.add(timerId);
    }
  }

  function startMaintenanceRescans() {
    if (maintenanceRescanIntervalId || !isEnabled || !document.body) {
      return;
    }

    maintenanceRescanIntervalId = window.setInterval(() => {
      if (!isEnabled || !document.body || document.visibilityState === "hidden") {
        return;
      }

      requestDocumentRescan();
    }, MAINTENANCE_RESCAN_INTERVAL_MS);
  }

  function stopMaintenanceRescans() {
    if (!maintenanceRescanIntervalId) {
      return;
    }

    window.clearInterval(maintenanceRescanIntervalId);
    maintenanceRescanIntervalId = 0;
  }

  function registerLifecycleHooks() {
    if (lifecycleHooksRegistered) {
      return;
    }

    const rescanAndWarm = () => {
      requestDocumentRescan();
      scheduleBootstrapRescans();
    };

    window.addEventListener("pageshow", rescanAndWarm);
    window.addEventListener("popstate", rescanAndWarm);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        rescanAndWarm();
      }
    });

    const { pushState, replaceState } = history;
    history.pushState = function (...args) {
      const result = pushState.apply(this, args);
      rescanAndWarm();
      return result;
    };
    history.replaceState = function (...args) {
      const result = replaceState.apply(this, args);
      rescanAndWarm();
      return result;
    };

    lifecycleHooksRegistered = true;
  }

  function queueContainerProcessing(container) {
    if (!isElementNode(container)) {
      return;
    }

    registerContainer(container);

    if (!isContainerStreaming(container) && shouldProcessImmediately(container)) {
      const existingTimer = containerTimers.get(container);
      if (existingTimer) {
        window.clearTimeout(existingTimer);
        containerTimers.delete(container);
      }
      processContainer(container);
      return;
    }

    const existingTimer = containerTimers.get(container);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }

    const timerId = window.setTimeout(() => {
      containerTimers.delete(container);
      if (!isEnabled || !container.isConnected) {
        return;
      }

      if (isContainerStreaming(container)) {
        queueContainerProcessing(container);
        return;
      }

      processContainer(container);
    }, STREAM_SETTLE_DELAY_MS);

    containerTimers.set(container, timerId);
  }

  function schedule(root) {
    if (!isEnabled || !root) {
      return;
    }

    pending.add(root);
    if (queued) {
      return;
    }

    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!isEnabled) {
        pending.clear();
        return;
      }

      const snapshot = Array.from(pending);
      pending.clear();

      for (const rootNode of snapshot) {
        const fontTargets = collectFontTargets(rootNode);
        for (const target of fontTargets) {
          registerContainer(target);
        }

        const containers = collectContainers(rootNode);
        for (const container of containers) {
          queueContainerProcessing(container);
        }
      }
    });
  }

  function ensureObserver() {
    const root = document.body;
    if (!root) {
      return;
    }

    if (observer) {
      scheduleChatGptOutlineUpdate();
      return;
    }

    schedule(root);
    scheduleChatGptOutlineUpdate();
    scheduleBootstrapRescans();
    startMaintenanceRescans();
    registerLifecycleHooks();

    if (!loadRescanRegistered) {
      window.addEventListener(
        "load",
        () => {
          if (!isEnabled || !document.body) {
            return;
          }

          requestDocumentRescan();
          scheduleBootstrapRescans();
        },
        { once: true }
      );
      loadRescanRegistered = true;
    }

    observer = new MutationObserver((mutations) => {
      if (!isEnabled) {
        return;
      }

      let shouldUpdateOutline = false;
      for (const mutation of mutations) {
        if (isOutlineMutation(mutation)) {
          continue;
        }

        shouldUpdateOutline = true;

        if (mutation.type === "characterData") {
          if (mutation.target.parentElement) {
            schedule(mutation.target.parentElement);
          }
          continue;
        }

        if (mutation.type === "attributes") {
          if (isElementNode(mutation.target)) {
            schedule(mutation.target);
          }
          continue;
        }

        for (const node of mutation.addedNodes) {
          if (isElementNode(node) || isTextNode(node)) {
            schedule(node);
          }
        }
      }

      if (shouldUpdateOutline) {
        scheduleChatGptOutlineUpdate();
      }
    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        "class",
        "aria-busy",
        "data-message-author-role",
        "data-message-content",
        "data-message-id",
        "data-turn",
        "data-live",
        "data-streaming",
        "data-pending",
        "data-status",
        "data-phase"
      ]
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }

    clearBootstrapRescans();
    stopMaintenanceRescans();

    for (const timerId of containerTimers.values()) {
      window.clearTimeout(timerId);
    }

    containerTimers.clear();
    pending.clear();
    queued = false;
    removeChatGptOutline();
  }

  function syncRuntimeEnabled() {
    const normalized = globalEnabledSetting && canRunOnCurrentPage();
    if (isEnabled === normalized) {
      syncFontState();
      if (isEnabled && !observer) {
        ensureObserver();
        schedule(document.body);
      }
      return;
    }

    isEnabled = normalized;
    syncFontState();
    if (isEnabled) {
      ensureObserver();
      schedule(document.body);
      return;
    }

    stopObserver();
  }

  function setEnabled(nextEnabled) {
    globalEnabledSetting = nextEnabled !== false;
    syncRuntimeEnabled();
  }

  function init() {
    chrome.storage.local.get(
      {
        [ENABLED_STORAGE_KEY]: true,
        [KATEX_ENABLED_STORAGE_KEY]: true,
        [OUTLINE_ENABLED_STORAGE_KEY]: true,
        [TEXT_FONT_STORAGE_KEY]: "",
        [MATH_FONT_STORAGE_KEY]: "",
        [FONT_SIZE_STORAGE_KEY]: "",
        [OUTLINE_WIDTH_STORAGE_KEY]: OUTLINE_DEFAULT_WIDTH,
        [OUTLINE_FONT_SIZE_STORAGE_KEY]: OUTLINE_DEFAULT_FONT_SIZE,
        [ALLOWED_HOSTS_STORAGE_KEY]: [],
        [HOST_SELECTORS_STORAGE_KEY]: {}
      },
      (result) => {
        globalEnabledSetting = result[ENABLED_STORAGE_KEY] !== false;
        katexEnabledSetting = result[KATEX_ENABLED_STORAGE_KEY] !== false;
        outlineEnabledSetting = result[OUTLINE_ENABLED_STORAGE_KEY] !== false;
        allowedHostsSetting = normalizeAllowedHosts(result[ALLOWED_HOSTS_STORAGE_KEY]);
        hostSelectorsSetting = normalizeHostSelectors(result[HOST_SELECTORS_STORAGE_KEY]);
        isEnabled = globalEnabledSetting && canRunOnCurrentPage();
        textFontSetting = normalizeFontSetting(result[TEXT_FONT_STORAGE_KEY]);
        mathFontSetting = normalizeFontSetting(result[MATH_FONT_STORAGE_KEY]);
        fontSizeSetting = normalizeFontSizeSetting(result[FONT_SIZE_STORAGE_KEY]);
        outlineWidthSetting = normalizeOutlineWidth(result[OUTLINE_WIDTH_STORAGE_KEY]);
        outlineFontSizeSetting = normalizeOutlineFontSize(
          result[OUTLINE_FONT_SIZE_STORAGE_KEY]
        );
        applyOutlineWidth(outlineWidthSetting);
        applyOutlineFontSize(outlineFontSizeSetting);
        applyFontSettings(textFontSetting, mathFontSetting, fontSizeSetting);
        syncFontState();
        if (isEnabled) {
          ensureObserver();
        } else {
          stopObserver();
        }
      }
    );

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") {
        return;
      }

      let fontChanged = false;

      if (changes[KATEX_ENABLED_STORAGE_KEY]) {
        katexEnabledSetting =
          changes[KATEX_ENABLED_STORAGE_KEY].newValue !== false;
        rerenderInlineMath(document);
        if (isEnabled && document.body) {
          schedule(document.body);
        }
      }

      if (changes[OUTLINE_ENABLED_STORAGE_KEY]) {
        outlineEnabledSetting =
          changes[OUTLINE_ENABLED_STORAGE_KEY].newValue !== false;
        if (outlineEnabledSetting) {
          scheduleChatGptOutlineUpdate();
        } else {
          removeChatGptOutline();
        }
      }

      if (changes[TEXT_FONT_STORAGE_KEY]) {
        textFontSetting = normalizeFontSetting(
          changes[TEXT_FONT_STORAGE_KEY].newValue
        );
        fontChanged = true;
      }

      if (changes[MATH_FONT_STORAGE_KEY]) {
        mathFontSetting = normalizeFontSetting(
          changes[MATH_FONT_STORAGE_KEY].newValue
        );
        fontChanged = true;
      }

      if (changes[FONT_SIZE_STORAGE_KEY]) {
        fontSizeSetting = normalizeFontSizeSetting(
          changes[FONT_SIZE_STORAGE_KEY].newValue
        );
        fontChanged = true;
      }

      if (fontChanged) {
        applyFontSettings(textFontSetting, mathFontSetting, fontSizeSetting);
      }

      if (changes[OUTLINE_WIDTH_STORAGE_KEY]) {
        applyOutlineWidth(changes[OUTLINE_WIDTH_STORAGE_KEY].newValue);
      }

      if (changes[OUTLINE_FONT_SIZE_STORAGE_KEY]) {
        applyOutlineFontSize(changes[OUTLINE_FONT_SIZE_STORAGE_KEY].newValue);
      }

      if (changes[ALLOWED_HOSTS_STORAGE_KEY]) {
        allowedHostsSetting = normalizeAllowedHosts(
          changes[ALLOWED_HOSTS_STORAGE_KEY].newValue
        );
        syncRuntimeEnabled();
      }

      if (changes[HOST_SELECTORS_STORAGE_KEY]) {
        hostSelectorsSetting = normalizeHostSelectors(
          changes[HOST_SELECTORS_STORAGE_KEY].newValue
        );
        if (isEnabled) {
          schedule(document.body);
          scheduleChatGptOutlineUpdate();
        }
      }

      const changed = changes[ENABLED_STORAGE_KEY];
      if (!changed) {
        return;
      }

      setEnabled(changed.newValue !== false);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
