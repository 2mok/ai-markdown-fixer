(() => {
  "use strict";

  const STORAGE_KEYS = Object.freeze({
    enabled: "mdfxEnabled",
    katexEnabled: "mdfxKatexEnabled",
    outlineEnabled: "mdfxOutlineEnabled",
    textFont: "mdfxTextFont",
    mathFont: "mdfxMathFont",
    fontSize: "mdfxFontSize",
    allowedHosts: "mdfxAllowedHosts",
    hostSelectors: "mdfxHostSelectors"
  });

  const toggle = document.getElementById("enabledToggle");
  const katexToggle = document.getElementById("katexToggle");
  const outlineToggle = document.getElementById("outlineToggle");
  const stateText = document.getElementById("stateText");
  const hintText = document.getElementById("hintText");
  const domainStateText = document.getElementById("domainStateText");
  const currentHostText = document.getElementById("currentHostText");
  const domainToggleButton = document.getElementById("domainToggleButton");
  const manualApplyButton = document.getElementById("manualApplyButton");
  const manualApplyStatus = document.getElementById("manualApplyStatus");
  const frameSelectButton = document.getElementById("frameSelectButton");
  const textFontInput = document.getElementById("textFontInput");
  const mathFontInput = document.getElementById("mathFontInput");
  const fontSizeInput = document.getElementById("fontSizeInput");

  let saveTimer = 0;
  let pendingPatch = {};
  let currentTabId = 0;
  let currentHost = "";
  let currentPageSupported = false;
  let allowedHosts = [];
  let hostSelectors = {};

  function normalizeFontValue(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function normalizeFontSizeValue(value) {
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

  function isBuiltInHost(host) {
    return (
      host === "chat.openai.com" ||
      host === "chatgpt.com" ||
      host.endsWith(".chatgpt.com") ||
      host === "gemini.google.com" ||
      host === "aistudio.google.com"
    );
  }

  function parseSupportedHost(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "";
      }
      return normalizeHostValue(parsed.hostname);
    } catch (error) {
      return "";
    }
  }

  function isRegisteredCurrentHost() {
    return currentHost && allowedHosts.includes(currentHost);
  }

  function queueSave(partial) {
    pendingPatch = { ...pendingPatch, ...partial };
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const nextPatch = pendingPatch;
      pendingPatch = {};
      chrome.storage.local.set(nextPatch);
    }, 180);
  }

  function flushPendingSave(callback) {
    window.clearTimeout(saveTimer);
    saveTimer = 0;

    const nextPatch = pendingPatch;
    pendingPatch = {};
    if (Object.keys(nextPatch).length === 0) {
      callback();
      return;
    }

    chrome.storage.local.set(nextPatch, callback);
  }

  function getCurrentSettings() {
    return {
      enabled: toggle.checked,
      katexEnabled: katexToggle.checked,
      outlineEnabled: outlineToggle.checked,
      textFont: normalizeFontValue(textFontInput.value),
      mathFont: normalizeFontValue(mathFontInput.value),
      fontSize: normalizeFontSizeValue(fontSizeInput.value)
    };
  }

  function setManualApplyStatus(message, isError = false) {
    manualApplyStatus.textContent = message;
    manualApplyStatus.classList.toggle("state-on", Boolean(message) && !isError);
    manualApplyStatus.classList.toggle("state-off", Boolean(message) && isError);
  }

  function renderDomainControls() {
    const builtIn = isBuiltInHost(currentHost);
    const registered = isRegisteredCurrentHost();
    const hasCustomFrame = Boolean(hostSelectors[currentHost]);

    domainStateText.classList.toggle("state-on", currentPageSupported && (builtIn || registered));
    domainStateText.classList.toggle("state-off", currentPageSupported && !builtIn && !registered);

    if (!currentPageSupported) {
      domainStateText.textContent = "지원 안 됨";
      currentHostText.textContent = "http/https 페이지에서만 도메인 등록을 사용할 수 있습니다.";
      domainToggleButton.disabled = true;
      manualApplyButton.disabled = true;
      frameSelectButton.disabled = true;
      return;
    }

    if (builtIn) {
      domainStateText.textContent = "기본 적용";
      currentHostText.textContent = `${currentHost} - 기본 대상 도메인입니다.`;
      domainToggleButton.textContent = "기본 적용 대상";
      domainToggleButton.disabled = true;
    } else if (registered) {
      domainStateText.textContent = "등록됨";
      currentHostText.textContent = `${currentHost} - 이 도메인에서 기능이 작동합니다.`;
      domainToggleButton.textContent = "이 페이지 적용 해제";
      domainToggleButton.disabled = false;
    } else {
      domainStateText.textContent = "미등록";
      currentHostText.textContent = `${currentHost} - 등록하면 이 도메인에서 기능이 작동합니다.`;
      domainToggleButton.textContent = "이 페이지에서 적용";
      domainToggleButton.disabled = false;
    }

    frameSelectButton.textContent = hasCustomFrame
      ? "질문/답변 영역 다시 선택"
      : "질문/답변 영역 선택";
    frameSelectButton.disabled = false;
  }

  function render({
    enabled,
    katexEnabled,
    outlineEnabled,
    textFont,
    mathFont,
    fontSize
  }) {
    toggle.checked = enabled;
    katexToggle.checked = katexEnabled;
    outlineToggle.checked = outlineEnabled;
    stateText.textContent = enabled ? "ON" : "OFF";
    stateText.classList.toggle("state-on", enabled);
    stateText.classList.toggle("state-off", !enabled);
    hintText.textContent = enabled
      ? "등록된 페이지에서 출력 보정을 적용합니다."
      : "출력 보정이 중지되었습니다. 다시 ON 하면 즉시 적용됩니다.";
    manualApplyButton.disabled = !currentPageSupported || !enabled;

    if (document.activeElement !== textFontInput) {
      textFontInput.value = textFont;
    }

    if (document.activeElement !== mathFontInput) {
      mathFontInput.value = mathFont;
    }

    if (document.activeElement !== fontSizeInput) {
      fontSizeInput.value = fontSize;
    }

    renderDomainControls();
  }

  function readCurrentTab(callback) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs?.[0];
      currentTabId = tab?.id || 0;
      currentHost = parseSupportedHost(tab?.url || "");
      currentPageSupported = Boolean(currentHost && currentTabId);
      callback();
    });
  }

  function load() {
    readCurrentTab(() => {
      chrome.storage.local.get(
        {
          [STORAGE_KEYS.enabled]: true,
          [STORAGE_KEYS.katexEnabled]: true,
          [STORAGE_KEYS.outlineEnabled]: true,
          [STORAGE_KEYS.textFont]: "",
          [STORAGE_KEYS.mathFont]: "",
          [STORAGE_KEYS.fontSize]: "",
          [STORAGE_KEYS.allowedHosts]: [],
          [STORAGE_KEYS.hostSelectors]: {}
        },
        (result) => {
          allowedHosts = normalizeAllowedHosts(result[STORAGE_KEYS.allowedHosts]);
          hostSelectors = normalizeHostSelectors(result[STORAGE_KEYS.hostSelectors]);
          render({
            enabled: result[STORAGE_KEYS.enabled] !== false,
            katexEnabled: result[STORAGE_KEYS.katexEnabled] !== false,
            outlineEnabled: result[STORAGE_KEYS.outlineEnabled] !== false,
            textFont: normalizeFontValue(result[STORAGE_KEYS.textFont]),
            mathFont: normalizeFontValue(result[STORAGE_KEYS.mathFont]),
            fontSize: normalizeFontSizeValue(result[STORAGE_KEYS.fontSize])
          });
          toggle.disabled = false;
          katexToggle.disabled = false;
          outlineToggle.disabled = false;
          textFontInput.disabled = false;
          mathFontInput.disabled = false;
          fontSizeInput.disabled = false;
        }
      );
    });
  }

  function setCurrentHostRegistered(registered) {
    if (!currentHost) {
      return;
    }

    const nextHosts = registered
      ? normalizeAllowedHosts([...allowedHosts, currentHost])
      : allowedHosts.filter((item) => item !== currentHost);
    const nextSelectors = { ...hostSelectors };
    if (!registered) {
      delete nextSelectors[currentHost];
    }

    chrome.storage.local.set({
      [STORAGE_KEYS.allowedHosts]: nextHosts,
      [STORAGE_KEYS.hostSelectors]: nextSelectors
    });
  }

  toggle.disabled = true;
  katexToggle.disabled = true;
  outlineToggle.disabled = true;
  manualApplyButton.disabled = true;
  textFontInput.disabled = true;
  mathFontInput.disabled = true;
  fontSizeInput.disabled = true;

  toggle.addEventListener("change", () => {
    const enabled = toggle.checked;
    chrome.storage.local.set({ [STORAGE_KEYS.enabled]: enabled }, () => {
      render({
        enabled,
        katexEnabled: katexToggle.checked,
        outlineEnabled: outlineToggle.checked,
        textFont: normalizeFontValue(textFontInput.value),
        mathFont: normalizeFontValue(mathFontInput.value),
        fontSize: normalizeFontSizeValue(fontSizeInput.value)
      });
    });
  });

  katexToggle.addEventListener("change", () => {
    chrome.storage.local.set({
      [STORAGE_KEYS.katexEnabled]: katexToggle.checked
    });
  });

  outlineToggle.addEventListener("change", () => {
    chrome.storage.local.set({
      [STORAGE_KEYS.outlineEnabled]: outlineToggle.checked
    });
  });

  domainToggleButton.addEventListener("click", () => {
    if (!currentPageSupported || isBuiltInHost(currentHost)) {
      return;
    }

    setCurrentHostRegistered(!isRegisteredCurrentHost());
  });

  frameSelectButton.addEventListener("click", () => {
    if (!currentPageSupported || !currentTabId) {
      return;
    }

    chrome.tabs.sendMessage(
      currentTabId,
      { type: "mdfxStartFrameSelection" },
      (response) => {
        if (chrome.runtime.lastError || !response?.ok) {
          currentHostText.textContent =
            "이 페이지와 연결할 수 없습니다. 페이지를 새로고침한 뒤 다시 시도하세요.";
          return;
        }

        window.close();
      }
    );
  });

  manualApplyButton.addEventListener("click", () => {
    if (!currentPageSupported || !currentTabId) {
      return;
    }

    if (!toggle.checked) {
      setManualApplyStatus("자동 보정을 ON으로 바꾼 뒤 적용하세요.", true);
      return;
    }

    manualApplyButton.disabled = true;
    manualApplyButton.textContent = "적용 중...";
    setManualApplyStatus("현재 페이지에 다시 적용하는 중입니다.");

    flushPendingSave(() => {
      chrome.tabs.sendMessage(
        currentTabId,
        {
          type: "mdfxManualApply",
          settings: getCurrentSettings()
        },
        (response) => {
          manualApplyButton.textContent = "개요 생성 및 적용";
          manualApplyButton.disabled = !currentPageSupported || !toggle.checked;

          if (chrome.runtime.lastError || !response?.ok) {
            const reason = response?.reason;
            let message = "현재 페이지와 연결할 수 없습니다. 탭을 새로고침한 뒤 다시 시도하세요.";
            if (reason === "not-enabled-for-host") {
              message = "이 페이지에서 적용을 먼저 눌러 도메인을 등록하세요.";
            } else if (reason === "disabled") {
              message = "자동 보정을 ON으로 바꾼 뒤 적용하세요.";
            }
            setManualApplyStatus(message, true);
            return;
          }

          const outlineText = response.outlineEnabled
            ? `개요 ${response.outlineMessages}개, 항목 ${response.outlineHeadings}개`
            : "개요 표시 꺼짐";
          setManualApplyStatus(
            `적용 완료: 대상 ${response.fontTargets}개, ${outlineText}`
          );
        }
      );
    });
  });

  textFontInput.addEventListener("input", () => {
    queueSave({
      [STORAGE_KEYS.textFont]: normalizeFontValue(textFontInput.value)
    });
  });
  textFontInput.addEventListener("blur", () => {
    textFontInput.value = normalizeFontValue(textFontInput.value);
  });

  mathFontInput.addEventListener("input", () => {
    queueSave({
      [STORAGE_KEYS.mathFont]: normalizeFontValue(mathFontInput.value)
    });
  });
  mathFontInput.addEventListener("blur", () => {
    mathFontInput.value = normalizeFontValue(mathFontInput.value);
  });

  fontSizeInput.addEventListener("input", () => {
    queueSave({
      [STORAGE_KEYS.fontSize]: normalizeFontSizeValue(fontSizeInput.value)
    });
  });
  fontSizeInput.addEventListener("blur", () => {
    fontSizeInput.value = normalizeFontSizeValue(fontSizeInput.value);
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    const enabledChanged = changes[STORAGE_KEYS.enabled];
    const katexEnabledChanged = changes[STORAGE_KEYS.katexEnabled];
    const outlineEnabledChanged = changes[STORAGE_KEYS.outlineEnabled];
    const textFontChanged = changes[STORAGE_KEYS.textFont];
    const mathFontChanged = changes[STORAGE_KEYS.mathFont];
    const fontSizeChanged = changes[STORAGE_KEYS.fontSize];
    const allowedHostsChanged = changes[STORAGE_KEYS.allowedHosts];
    const hostSelectorsChanged = changes[STORAGE_KEYS.hostSelectors];
    if (
      !enabledChanged &&
      !katexEnabledChanged &&
      !outlineEnabledChanged &&
      !textFontChanged &&
      !mathFontChanged &&
      !fontSizeChanged &&
      !allowedHostsChanged &&
      !hostSelectorsChanged
    ) {
      return;
    }

    if (allowedHostsChanged) {
      allowedHosts = normalizeAllowedHosts(allowedHostsChanged.newValue);
    }

    if (hostSelectorsChanged) {
      hostSelectors = normalizeHostSelectors(hostSelectorsChanged.newValue);
    }

    render({
      enabled: enabledChanged ? enabledChanged.newValue !== false : toggle.checked,
      katexEnabled: katexEnabledChanged
        ? katexEnabledChanged.newValue !== false
        : katexToggle.checked,
      outlineEnabled: outlineEnabledChanged
        ? outlineEnabledChanged.newValue !== false
        : outlineToggle.checked,
      textFont: textFontChanged
        ? normalizeFontValue(textFontChanged.newValue)
        : normalizeFontValue(textFontInput.value),
      mathFont: mathFontChanged
        ? normalizeFontValue(mathFontChanged.newValue)
        : normalizeFontValue(mathFontInput.value),
      fontSize: fontSizeChanged
        ? normalizeFontSizeValue(fontSizeChanged.newValue)
        : normalizeFontSizeValue(fontSizeInput.value)
    });
  });

  load();
})();
