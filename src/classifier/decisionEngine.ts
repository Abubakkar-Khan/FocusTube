import { normalizeChannelKey } from '../shared/storage';
import { CATEGORY_MAP } from '../shared/taxonomy';
import type {
  CategoryId,
  ClassificationResult,
  FilterDecision,
  FocusTubeSettings,
  VideoMetadata,
} from '../shared/types';

function applyConfiguredMode(
  settings: FocusTubeSettings,
  reason: string,
  extra: Omit<FilterDecision, 'action' | 'reason'>,
): FilterDecision {
  const action = settings.filteringMode === 'blur' ? 'blur' : 'hide';
  const prefix = action === 'blur' ? 'Blurred' : 'Hidden';
  return {
    action,
    reason: `${prefix}: ${reason}`,
    ...extra,
  };
}

export function evaluateFilterDecision(
  metadata: VideoMetadata,
  classification: ClassificationResult,
  settings: FocusTubeSettings,
): FilterDecision {
  if (!settings.enabled || settings.filteringMode === 'off') {
    return { action: 'show', reason: 'Filtering paused' };
  }

  // 1. Video-level exceptions (highest priority)
  if (settings.exceptions.allowedVideos[metadata.videoId]) {
    return {
      action: 'show',
      reason: 'Allowed by video exception',
      overriddenByException: true,
    };
  }
  if (settings.exceptions.blockedVideos[metadata.videoId]) {
    return applyConfiguredMode(settings, 'Blocked by video exception', {
      overriddenByException: true,
    });
  }

  // 2. Channel-level exceptions
  const channelKey = normalizeChannelKey(metadata.channelHandle || metadata.channelName);
  if (channelKey && settings.exceptions.allowedChannels[channelKey]) {
    return {
      action: 'show',
      reason: 'Allowed channel exception',
      overriddenByException: true,
    };
  }
  if (channelKey && settings.exceptions.blockedChannels[channelKey]) {
    return applyConfiguredMode(settings, 'Blocked channel exception', {
      overriddenByException: true,
    });
  }

  // 3. Independent content signals
  if (settings.contentFilters.shorts && classification.signals.shorts >= 0.8) {
    return applyConfiguredMode(settings, 'YouTube Shorts filter', {
      matchedSignal: 'shorts',
      confidence: classification.signals.shorts,
    });
  }

  if (settings.contentFilters.live && classification.signals.live >= 0.8) {
    return applyConfiguredMode(settings, 'Live stream filter', {
      matchedSignal: 'live',
      confidence: classification.signals.live,
    });
  }

  if (settings.contentFilters.clickbait && classification.signals.clickbait >= 0.65) {
    const detail = classification.clickbaitReasons[0]
      ? `Clickbait (${classification.clickbaitReasons[0].toLowerCase()})`
      : 'Clickbait headline detected';
    return applyConfiguredMode(settings, detail, {
      matchedSignal: 'clickbait',
      confidence: classification.signals.clickbait,
    });
  }

  if (settings.contentFilters.lowInfo && classification.signals.lowInfo >= 0.65) {
    return applyConfiguredMode(settings, 'Low-information content', {
      matchedSignal: 'lowInfo',
      confidence: classification.signals.lowInfo,
    });
  }

  // 4. Category-based filtering (multi-label: check all blocked categories)
  const blockedSet = new Set<CategoryId>(settings.blockedCategories);
  let bestBlockedMatch: { id: CategoryId; score: number } | null = null;

  for (const catId of blockedSet) {
    const score = classification.scores[catId] ?? 0;
    if (!bestBlockedMatch || score > bestBlockedMatch.score) {
      bestBlockedMatch = { id: catId, score };
    }
  }

  if (bestBlockedMatch) {
    const catName = CATEGORY_MAP[bestBlockedMatch.id].name;
    const pct = Math.round(bestBlockedMatch.score * 100);

    if (bestBlockedMatch.score >= settings.thresholds.probable) {
      return applyConfiguredMode(
        settings,
        `${catName} — matches a blocked category (${pct}%)`,
        {
          matchedCategory: bestBlockedMatch.id,
          confidence: bestBlockedMatch.score,
        },
      );
    }

    if (
      settings.confidenceMode === 'strict' &&
      bestBlockedMatch.score >= settings.thresholds.uncertain
    ) {
      return {
        action: 'blur',
        reason: `Blurred for review: Possible ${catName} (${pct}%)`,
        matchedCategory: bestBlockedMatch.id,
        confidence: bestBlockedMatch.score,
      };
    }
  }

  return {
    action: 'show',
    reason: classification.primaryCategory
      ? `Allowed: ${CATEGORY_MAP[classification.primaryCategory].name}`
      : 'Allowed: Uncategorized',
    confidence: classification.confidence,
  };
}
