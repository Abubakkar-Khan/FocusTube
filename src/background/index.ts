import { getSettings, onSettingsChanged, saveSessionStats } from '../shared/storage';
import type { FocusTubeSettings } from '../shared/types';

async function syncBadge(settings: FocusTubeSettings): Promise<void> {
  if (!chrome.action) return;
  if (!settings.enabled || settings.filteringMode === 'off') {
    await chrome.action.setBadgeText({ text: 'OFF' });
    await chrome.action.setBadgeBackgroundColor({ color: '#777772' });
  } else {
    const count = settings.blockedCategories.length;
    await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#E53935' });
  }
}

chrome.runtime.onInstalled.addListener(async (details) => {
  const settings = await getSettings();
  await syncBadge(settings);

  if (details.reason === 'install') {
    await saveSessionStats({
      videosScanned: 0,
      videosFiltered: 0,
      sessionStartedAt: Date.now(),
      lastUpdatedAt: Date.now(),
    });
    if (!settings.onboardingCompleted) {
      await chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
    }
  }
});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await getSettings();
  await syncBadge(settings);
});

onSettingsChanged((next) => {
  void syncBadge(next);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'OPEN_OPTIONS') {
    void chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
  } else if (message?.type === 'OPEN_ONBOARDING') {
    void chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
    sendResponse({ ok: true });
  }
  return false;
});
