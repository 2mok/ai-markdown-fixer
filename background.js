const STORAGE_KEY = "mdfxEnabled";

function getIconPaths(enabled) {
  const prefix = enabled ? "icons/icon" : "icons/icon-off";
  return {
    16: `${prefix}16.png`,
    32: `${prefix}32.png`,
    48: `${prefix}48.png`,
    128: `${prefix}128.png`,
  };
}

function updateActionIcon(enabled) {
  chrome.action.setIcon({ path: getIconPaths(enabled) });
}

function syncActionIcon() {
  chrome.storage.local.get({ [STORAGE_KEY]: true }, (result) => {
    if (chrome.runtime.lastError) {
      updateActionIcon(true);
      return;
    }

    updateActionIcon((result || { [STORAGE_KEY]: true })[STORAGE_KEY] !== false);
  });
}

chrome.runtime.onInstalled.addListener(() => {
  syncActionIcon();
});

chrome.runtime.onStartup.addListener(() => {
  syncActionIcon();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !changes[STORAGE_KEY]) {
    return;
  }

  updateActionIcon(changes[STORAGE_KEY].newValue !== false);
});

syncActionIcon();
