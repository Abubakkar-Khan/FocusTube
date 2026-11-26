import { evaluateFilterDecision } from '../classifier/decisionEngine';
import { classifyVideo } from '../classifier/engine';
import { logDiagnosticEvent, saveFeedbackRecord } from '../shared/indexedDb';
import {
  getSettings,
  incrementSessionStats,
  onSettingsChanged,
  saveSettings,
  setChannelException,
  setVideoException,
} from '../shared/storage';
import { CATEGORY_MAP, DEFAULT_SETTINGS } from '../shared/taxonomy';
import type {
  ClassificationResult,
  FeedbackAction,
  FilterDecision,
  FocusTubeSettings,
  VideoMetadata,
} from '../shared/types';
import {
  extractMetadata,
  findVideoContainers,
  SHORTS_SHELF_SELECTORS,
} from './domExtractor';
import { ensureFocusTubeStyles } from './styles';

let currentSettings: FocusTubeSettings = structuredClone(DEFAULT_SETTINGS);
const processedSignatures = new WeakMap<HTMLElement, string>();
const revealedVideos = new Set<string>();
let scanTimer: number | null = null;
let lastUrl = location.href;

function buildSignature(meta: VideoMetadata, settings: FocusTubeSettings): string {
  return [
    meta.videoId,
    meta.title,
    settings.enabled ? '1' : '0',
    settings.filteringMode,
    settings.confidenceMode,
    settings.blurTitles ? '1' : '0',
    settings.blockedCategories.join(','),
    JSON.stringify(settings.contentFilters),
    Object.keys(settings.exceptions.allowedVideos).length,
    Object.keys(settings.exceptions.blockedVideos).length,
    Object.keys(settings.exceptions.allowedChannels).length,
    Object.keys(settings.exceptions.blockedChannels).length,
  ].join('|');
}

function clearContainerFilter(container: HTMLElement): void {
  container.classList.remove('ft-hidden', 'ft-blurred', 'ft-blur-titles');
  container.removeAttribute('data-ft-decision');
  container.removeAttribute('data-ft-reason');
  container.querySelectorAll('.ft-thumb-host').forEach((el) => el.classList.remove('ft-thumb-host'));
  container.querySelectorAll('.ft-overlay, .ft-menu').forEach((el) => el.remove());
}

async function recordFeedback(
  meta: VideoMetadata,
  classification: ClassificationResult,
  action: FeedbackAction,
): Promise<void> {
  await saveFeedbackRecord({
    id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    videoId: meta.videoId,
    title: meta.title,
    channelName: meta.channelName,
    predictedPrimary: classification.primaryCategory,
    action,
    createdAt: Date.now(),
  });
}

function getShortLabel(decision: FilterDecision): string {
  if (decision.matchedCategory) {
    return CATEGORY_MAP[decision.matchedCategory].name;
  }
  if (decision.matchedSignal === 'shorts') return 'YouTube Shorts';
  if (decision.matchedSignal === 'live') return 'Live Stream';
  if (decision.matchedSignal === 'clickbait') return 'Clickbait';
  if (decision.matchedSignal === 'lowInfo') return 'Low-Info Content';
  if (decision.overriddenByException) return 'Blocked Exception';
  return 'Filtered Content';
}

function attachBlurOverlay(
  container: HTMLElement,
  meta: VideoMetadata,
  classification: ClassificationResult,
  decision: FilterDecision,
): void {
  const thumbHost =
    container.querySelector<HTMLElement>(
      'ytd-thumbnail, yt-thumbnail-view-model, #thumbnail, a.yt-lockup-view-model__content-image',
    ) ?? container;
  thumbHost.classList.add('ft-thumb-host');

  const overlay = document.createElement('div');
  overlay.className = 'ft-overlay';

  const badge = document.createElement('div');
  badge.className = 'ft-overlay-badge';

  const dot = document.createElement('span');
  dot.className = 'ft-overlay-dot';

  const blockedText = document.createElement('span');
  blockedText.textContent = 'BLOCKED';

  badge.appendChild(dot);
  badge.appendChild(blockedText);

  const categorySpan = document.createElement('div');
  categorySpan.className = 'ft-overlay-category';
  categorySpan.textContent = getShortLabel(decision);
  categorySpan.title = decision.reason;

  const actions = document.createElement('div');
  actions.className = 'ft-overlay-actions';

  const revealBtn = document.createElement('button');
  revealBtn.type = 'button';
  revealBtn.className = 'ft-btn';
  revealBtn.textContent = 'Reveal';
  revealBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    revealedVideos.add(meta.videoId);
    clearContainerFilter(container);
  });

  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'ft-btn';
  menuBtn.textContent = '•••';
  menuBtn.title = 'Override or report classification';

  menuBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const existing = thumbHost.querySelector(':scope > .ft-menu');
    if (existing) {
      existing.remove();
      return;
    }

    const menu = document.createElement('div');
    menu.className = 'ft-menu';

    const header = document.createElement('div');
    header.className = 'ft-menu-header';
    const catLabel = classification.primaryCategory
      ? CATEGORY_MAP[classification.primaryCategory].name
      : 'Uncategorized';
    header.textContent = `${catLabel} · ${Math.round(classification.confidence * 100)}%`;
    menu.appendChild(header);

    const addOption = (label: string, onClick: () => Promise<void>) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'ft-menu-item';
      item.textContent = label;
      item.addEventListener('click', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        await onClick();
        menu.remove();
      });
      menu.appendChild(item);
    };

    addOption('Always show this video', async () => {
      const next = setVideoException(currentSettings, meta.videoId, meta.title, 'allow');
      currentSettings = next;
      await saveSettings(next);
      await recordFeedback(meta, classification, 'should_not_block');
      clearContainerFilter(container);
    });

    if (meta.channelName) {
      addOption(`Never block "${meta.channelName}"`, async () => {
        const next = setChannelException(
          currentSettings,
          meta.channelName,
          'allow',
          meta.channelHandle,
        );
        currentSettings = next;
        await saveSettings(next);
        clearContainerFilter(container);
      });

      addOption(`Always block "${meta.channelName}"`, async () => {
        const next = setChannelException(
          currentSettings,
          meta.channelName,
          'block',
          meta.channelHandle,
        );
        currentSettings = next;
        await saveSettings(next);
      });
    }

    addOption('Report: Wrong category', async () => {
      await recordFeedback(meta, classification, 'wrong_category');
    });

    if (decision.matchedSignal === 'clickbait') {
      addOption('Report: Not clickbait', async () => {
        await recordFeedback(meta, classification, 'incorrect_clickbait');
        revealedVideos.add(meta.videoId);
        clearContainerFilter(container);
      });
    }

    thumbHost.appendChild(menu);
  });

  actions.appendChild(revealBtn);
  actions.appendChild(menuBtn);
  overlay.appendChild(badge);
  overlay.appendChild(categorySpan);
  overlay.appendChild(actions);
  thumbHost.appendChild(overlay);
}

function applyShortsShelves(settings: FocusTubeSettings): void {
  const shelves = document.querySelectorAll<HTMLElement>(SHORTS_SHELF_SELECTORS);
  shelves.forEach((shelf) => {
    const target = shelf.closest<HTMLElement>('ytd-rich-section-renderer') ?? shelf;
    if (settings.enabled && settings.filteringMode !== 'off' && settings.contentFilters.shorts) {
      target.classList.add('ft-hidden');
    } else {
      target.classList.remove('ft-hidden');
    }
  });
}

async function processContainer(container: HTMLElement): Promise<{ scanned: number; filtered: number }> {
  const meta = extractMetadata(container, location.pathname);
  if (!meta) return { scanned: 0, filtered: 0 };

  if (revealedVideos.has(meta.videoId)) {
    clearContainerFilter(container);
    return { scanned: 0, filtered: 0 };
  }

  const sig = buildSignature(meta, currentSettings);
  if (processedSignatures.get(container) === sig) {
    return { scanned: 0, filtered: 0 };
  }
  processedSignatures.set(container, sig);

  if (!currentSettings.enabled || currentSettings.filteringMode === 'off') {
    clearContainerFilter(container);
    return { scanned: 0, filtered: 0 };
  }

  const classification = await classifyVideo(meta);
  const decision = evaluateFilterDecision(meta, classification, currentSettings);

  clearContainerFilter(container);
  container.setAttribute('data-ft-decision', decision.action);
  container.setAttribute('data-ft-reason', decision.reason);

  if (decision.action === 'hide') {
    container.classList.add('ft-hidden');
    return { scanned: 1, filtered: 1 };
  }

  if (decision.action === 'blur') {
    container.classList.add('ft-blurred');
    if (currentSettings.blurTitles) {
      container.classList.add('ft-blur-titles');
    }
    attachBlurOverlay(container, meta, classification, decision);
    return { scanned: 1, filtered: 1 };
  }

  return { scanned: 1, filtered: 0 };
}

async function scanPage(): Promise<void> {
  try {
    ensureFocusTubeStyles();
    applyShortsShelves(currentSettings);
    const containers = findVideoContainers(document);

    if (containers.length === 0 && location.pathname === '/') {
      void logDiagnosticEvent({
        id: `diag_${Date.now()}`,
        type: 'dom_fallback',
        message: 'No video containers matched on homepage',
        surface: 'homepage',
        timestamp: Date.now(),
      });
      return;
    }

    const results = await Promise.all(containers.map((c) => processContainer(c)));
    const scanned = results.reduce((acc, r) => acc + r.scanned, 0);
    const filtered = results.reduce((acc, r) => acc + r.filtered, 0);

    if (scanned > 0 || filtered > 0) {
      void incrementSessionStats(scanned, filtered);
    }
  } catch (err) {
    void logDiagnosticEvent({
      id: `err_${Date.now()}`,
      type: 'classification_error',
      message: err instanceof Error ? err.message : 'Unknown scan error',
      timestamp: Date.now(),
    });
  }
}

function scheduleScan(delayMs = 80): void {
  if (scanTimer !== null) {
    window.clearTimeout(scanTimer);
  }
  scanTimer = window.setTimeout(() => {
    scanTimer = null;
    void scanPage();
  }, delayMs);
}

async function init(): Promise<void> {
  currentSettings = await getSettings();
  await scanPage();

  onSettingsChanged((next) => {
    currentSettings = next;
    scheduleScan(20);
  });

  const observer = new MutationObserver((mutations) => {
    const hasAddedElements = mutations.some((m) => m.addedNodes.length > 0);
    if (hasAddedElements) {
      scheduleScan(80);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  window.addEventListener('yt-navigate-finish', () => {
    lastUrl = location.href;
    scheduleScan(100);
  });

  window.addEventListener('popstate', () => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      scheduleScan(100);
    }
  });
}

void init();
