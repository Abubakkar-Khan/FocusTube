import type { VideoMetadata, YouTubeSurface } from '../shared/types';

export const VIDEO_CONTAINER_SELECTORS = [
  'ytd-rich-item-renderer',
  'ytd-video-renderer',
  'ytd-compact-video-renderer',
  'ytd-grid-video-renderer',
  'ytd-playlist-video-renderer',
  'ytd-playlist-panel-video-renderer',
  'yt-lockup-view-model',
  'ytd-reel-item-renderer',
  'ytm-shorts-lockup-view-model',
  'ytd-reel-video-renderer',
].join(', ');

export const SHORTS_SHELF_SELECTORS = [
  'ytd-reel-shelf-renderer',
  'ytd-rich-shelf-renderer[is-shorts]',
].join(', ');

export function detectSurface(el: Element, pathname: string): YouTubeSurface {
  const tag = el.tagName.toLowerCase();
  if (tag === 'ytd-reel-video-renderer' || pathname.startsWith('/shorts')) {
    return 'shorts_feed';
  }
  if (
    tag === 'ytd-reel-item-renderer' ||
    tag === 'ytm-shorts-lockup-view-model' ||
    el.closest(SHORTS_SHELF_SELECTORS)
  ) {
    return 'shorts_shelf';
  }
  if (tag === 'ytd-playlist-video-renderer' || pathname.startsWith('/playlist')) {
    return 'playlist';
  }
  if (pathname.startsWith('/results')) {
    return 'search';
  }
  if (pathname.startsWith('/feed/subscriptions')) {
    return 'subscriptions';
  }
  if (pathname.startsWith('/@') || pathname.startsWith('/channel/') || pathname.startsWith('/c/')) {
    return 'channel';
  }
  if (pathname.startsWith('/watch')) {
    if (el.closest('#secondary, ytd-watch-next-secondary-results-renderer')) {
      const firstCompact = el.parentElement?.querySelector('ytd-compact-video-renderer, yt-lockup-view-model');
      if (firstCompact === el) return 'up_next';
      return 'watch_sidebar';
    }
    return 'related';
  }
  return 'homepage';
}

export function extractVideoIdFromHref(href: string | null): { videoId: string | null; isShort: boolean } {
  if (!href) return { videoId: null, isShort: false };
  try {
    const url = new URL(href, 'https://www.youtube.com');
    if (url.pathname.startsWith('/shorts/')) {
      const id = url.pathname.split('/shorts/')[1]?.split('/')[0] ?? null;
      return { videoId: id || null, isShort: true };
    }
    const v = url.searchParams.get('v');
    if (v) {
      return { videoId: v, isShort: false };
    }
  } catch {
    // Fallback regex
    const shortMatch = href.match(/\/shorts\/([a-zA-Z0-9_-]{6,})/);
    if (shortMatch) return { videoId: shortMatch[1], isShort: true };
    const watchMatch = href.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
    if (watchMatch) return { videoId: watchMatch[1], isShort: false };
  }
  return { videoId: null, isShort: false };
}

function firstText(root: Element, selectors: string[]): string {
  for (const sel of selectors) {
    const node = root.querySelector(sel);
    const text = node?.textContent?.trim();
    if (text) return text;
  }
  return '';
}

export function extractMetadata(container: HTMLElement, pathname: string): VideoMetadata | null {
  // Never touch the active YouTube player
  if (container.closest('#movie_player, ytd-player')) {
    return null;
  }

  const linkEl = container.querySelector<HTMLAnchorElement>(
    'a#video-title-link, a#video-title, a#thumbnail[href], a.yt-lockup-view-model__content-image[href], a[href*="/watch?v="], a[href*="/shorts/"]',
  );

  const { videoId, isShort } = extractVideoIdFromHref(linkEl?.getAttribute('href') ?? null);

  const title =
    firstText(container, [
      '#video-title',
      'a#video-title-link',
      'a.yt-lockup-metadata-view-model__title',
      '.yt-lockup-metadata-view-model__title',
      'h3 a',
      'h3',
      'h2',
      'span.yt-core-attributed-string',
    ]) ||
    linkEl?.getAttribute('title')?.trim() ||
    linkEl?.getAttribute('aria-label')?.trim() ||
    '';

  if (!title && !videoId) {
    return null;
  }

  const channelLink = container.querySelector<HTMLAnchorElement>(
    'ytd-channel-name a, #channel-name a, a[href^="/@"], a[href^="/channel/"]',
  );
  const channelName =
    firstText(container, [
      'ytd-channel-name #text',
      'ytd-channel-name a',
      '#channel-name #text',
      '.yt-content-metadata-view-model__metadata-row a',
    ]) ||
    channelLink?.textContent?.trim() ||
    '';

  const channelHref = channelLink?.getAttribute('href') ?? '';
  const channelHandle = channelHref.startsWith('/@') ? channelHref.slice(1).split('/')[0] : undefined;

  const description = firstText(container, [
    '#description-text',
    '.metadata-snippet-text',
    'yt-formatted-string#description-text',
  ]);

  const durationText = firstText(container, [
    'ytd-thumbnail-overlay-time-status-renderer #text',
    'badge-shape .badge-shape-wiz__text',
    '.ytd-thumbnail-overlay-time-status-renderer',
  ]);

  const isLive =
    Boolean(
      container.querySelector(
        'ytd-thumbnail-overlay-time-status-renderer[overlay-style="LIVE"], .badge-style-type-live-now-alternate',
      ),
    ) || durationText.toUpperCase() === 'LIVE';

  const surface = detectSurface(container, pathname);

  return {
    videoId: videoId ?? `tmp_${title.slice(0, 24).replace(/\W+/g, '_')}`,
    title,
    description: description || undefined,
    channelName,
    channelHandle,
    durationText: durationText || undefined,
    isShort: isShort || surface === 'shorts_feed' || surface === 'shorts_shelf',
    isLive,
    surface,
  };
}

export function findVideoContainers(root: ParentNode = document): HTMLElement[] {
  const nodes = root.querySelectorAll<HTMLElement>(VIDEO_CONTAINER_SELECTORS);
  return Array.from(nodes).filter((el) => {
    if (el.closest('#movie_player, ytd-player')) return false;
    // Avoid matching inner lockup when an outer renderer already owns the grid cell
    if (
      el.tagName.toLowerCase() === 'yt-lockup-view-model' &&
      el.parentElement?.closest(
        'ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer',
      )
    ) {
      return false;
    }
    return true;
  });
}
