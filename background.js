chrome.action.onClicked.addListener(() => {
  const gameUrl = chrome.runtime.getURL("game.html");
  chrome.tabs.query({ url: gameUrl }, (tabs) => {
    if (tabs.length > 0) {
      chrome.tabs.update(tabs[0].id, { active: true });
      chrome.windows.update(tabs[0].windowId, { focused: true });
    } else {
      chrome.tabs.create({ url: gameUrl });
    }
  });
});

// Preserve existing best score across extension updates and migrate legacy keys
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["blocksfallData", "blockfallData", "blockfallBest"], (res) => {
    if (res.blocksfallData && typeof res.blocksfallData.best === "number") {
      return;
    }
    const migratedBest = Math.max(
      Number((res.blockfallData && res.blockfallData.best) || 0),
      Number(res.blockfallBest || 0)
    );
    chrome.storage.local.set({
      blocksfallData: {
        version: 2,
        best: migratedBest
      }
    });
  });
});
