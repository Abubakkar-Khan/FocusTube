import { DEFAULT_SETTINGS } from './taxonomy';
import type {
  CategoryId,
  ChannelException,
  FocusTubeSettings,
  SessionStats,
  VideoException,
} from './types';

const SETTINGS_KEY = 'focustube_settings';
const STATS_KEY = 'focustube_session_stats';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export function normalizeChannelKey(channelNameOrHandle: string): string {
  return channelNameOrHandle
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/\s+/g, ' ');
}

export function mergeSettings(partial?: Partial<FocusTubeSettings> | null): FocusTubeSettings {
  if (!partial) return structuredClone(DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    contentFilters: {
      ...DEFAULT_SETTINGS.contentFilters,
      ...(partial.contentFilters ?? {}),
    },
    exceptions: {
      allowedChannels: partial.exceptions?.allowedChannels ?? {},
      blockedChannels: partial.exceptions?.blockedChannels ?? {},
      allowedVideos: partial.exceptions?.allowedVideos ?? {},
      blockedVideos: partial.exceptions?.blockedVideos ?? {},
    },
    thresholds: {
      ...DEFAULT_SETTINGS.thresholds,
      ...(partial.thresholds ?? {}),
    },
    blockedCategories: Array.isArray(partial.blockedCategories)
      ? partial.blockedCategories
      : [...DEFAULT_SETTINGS.blockedCategories],
  };
}

export async function getSettings(): Promise<FocusTubeSettings> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(SETTINGS_KEY);
    return mergeSettings(result[SETTINGS_KEY] as Partial<FocusTubeSettings> | undefined);
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return mergeSettings(raw ? (JSON.parse(raw) as Partial<FocusTubeSettings>) : undefined);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export async function saveSettings(settings: FocusTubeSettings): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    return;
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function updateSettings(
  updater: Partial<FocusTubeSettings> | ((prev: FocusTubeSettings) => FocusTubeSettings),
): Promise<FocusTubeSettings> {
  const current = await getSettings();
  const next =
    typeof updater === 'function' ? updater(current) : mergeSettings({ ...current, ...updater });
  await saveSettings(next);
  return next;
}

export async function resetSettingsToDefault(preserveOnboarding = true): Promise<FocusTubeSettings> {
  const current = await getSettings();
  const next: FocusTubeSettings = {
    ...structuredClone(DEFAULT_SETTINGS),
    onboardingCompleted: preserveOnboarding ? current.onboardingCompleted : false,
  };
  await saveSettings(next);
  return next;
}

export function onSettingsChanged(callback: (settings: FocusTubeSettings) => void): () => void {
  if (hasChromeStorage() && chrome.storage.onChanged) {
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'local' && changes[SETTINGS_KEY]) {
        callback(mergeSettings(changes[SETTINGS_KEY].newValue as Partial<FocusTubeSettings>));
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  const storageListener = (event: StorageEvent) => {
    if (event.key === SETTINGS_KEY && event.newValue) {
      try {
        callback(mergeSettings(JSON.parse(event.newValue) as Partial<FocusTubeSettings>));
      } catch {
        // Ignore malformed storage payload
      }
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', storageListener);
    return () => window.removeEventListener('storage', storageListener);
  }
  return () => {};
}

export async function getSessionStats(): Promise<SessionStats> {
  const fallback: SessionStats = {
    videosScanned: 0,
    videosFiltered: 0,
    sessionStartedAt: Date.now(),
    lastUpdatedAt: Date.now(),
  };

  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(STATS_KEY);
    return (result[STATS_KEY] as SessionStats | undefined) ?? fallback;
  }
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? (JSON.parse(raw) as SessionStats) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveSessionStats(stats: SessionStats): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STATS_KEY]: stats });
    return;
  }
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

export async function incrementSessionStats(scannedDelta: number, filteredDelta: number): Promise<SessionStats> {
  const current = await getSessionStats();
  const next: SessionStats = {
    videosScanned: current.videosScanned + scannedDelta,
    videosFiltered: current.videosFiltered + filteredDelta,
    sessionStartedAt: current.sessionStartedAt,
    lastUpdatedAt: Date.now(),
  };
  await saveSessionStats(next);
  return next;
}

export function toggleBlockedCategory(
  settings: FocusTubeSettings,
  categoryId: CategoryId,
): FocusTubeSettings {
  const exists = settings.blockedCategories.includes(categoryId);
  const blockedCategories = exists
    ? settings.blockedCategories.filter((id) => id !== categoryId)
    : [...settings.blockedCategories, categoryId];
  return { ...settings, blockedCategories };
}

export function setChannelException(
  settings: FocusTubeSettings,
  channelName: string,
  action: 'allow' | 'block' | 'clear',
  channelHandle?: string,
): FocusTubeSettings {
  const key = normalizeChannelKey(channelHandle || channelName);
  const allowedChannels = { ...settings.exceptions.allowedChannels };
  const blockedChannels = { ...settings.exceptions.blockedChannels };

  delete allowedChannels[key];
  delete blockedChannels[key];

  if (action === 'allow') {
    const record: ChannelException = {
      channelKey: key,
      channelName,
      action: 'allow',
      addedAt: Date.now(),
    };
    allowedChannels[key] = record;
  } else if (action === 'block') {
    const record: ChannelException = {
      channelKey: key,
      channelName,
      action: 'block',
      addedAt: Date.now(),
    };
    blockedChannels[key] = record;
  }

  return {
    ...settings,
    exceptions: {
      ...settings.exceptions,
      allowedChannels,
      blockedChannels,
    },
  };
}

export function setVideoException(
  settings: FocusTubeSettings,
  videoId: string,
  title: string,
  action: 'allow' | 'block' | 'clear',
): FocusTubeSettings {
  const allowedVideos = { ...settings.exceptions.allowedVideos };
  const blockedVideos = { ...settings.exceptions.blockedVideos };

  delete allowedVideos[videoId];
  delete blockedVideos[videoId];

  if (action === 'allow') {
    const record: VideoException = { videoId, title, action: 'allow', addedAt: Date.now() };
    allowedVideos[videoId] = record;
  } else if (action === 'block') {
    const record: VideoException = { videoId, title, action: 'block', addedAt: Date.now() };
    blockedVideos[videoId] = record;
  }

  return {
    ...settings,
    exceptions: {
      ...settings.exceptions,
      allowedVideos,
      blockedVideos,
    },
  };
}
