import { describe, expect, it } from 'vitest';
import { analyzeClickbait } from '../clickbait';
import { evaluateFilterDecision } from '../decisionEngine';
import { classifyVideoMetadata } from '../taxonomyModel';
import { CATEGORIES, DEFAULT_SETTINGS } from '../../shared/taxonomy';
import type { FocusTubeSettings, VideoMetadata } from '../../shared/types';

function makeMeta(overrides: Partial<VideoMetadata>): VideoMetadata {
  return {
    videoId: 'vid_12345',
    title: 'Sample Video',
    channelName: 'Sample Channel',
    surface: 'homepage',
    ...overrides,
  };
}

describe('FocusTube Taxonomy & Classifier', () => {
  it('exposes exactly 15 predefined categories', () => {
    expect(CATEGORIES).toHaveLength(15);
    const ids = new Set(CATEGORIES.map((c) => c.id));
    expect(ids.size).toBe(15);
  });

  it('classifies multi-label videos with primary and secondary categories', () => {
    const res = classifyVideoMetadata(
      makeMeta({
        title: 'Building an AI Startup Using Python',
        description: 'How to launch a SaaS startup with machine learning and Python.',
      }),
    );
    expect(res.primaryCategory).toBe('science_technology');
    expect(res.secondaryCategories).toContain('business_finance');
    expect(res.confidence).toBeGreaterThan(0.5);
  });

  it('does not flag informative titles containing words like amazing or secret as clickbait', () => {
    const res = analyzeClickbait(
      'The Secret Behind Fast Matrix Multiplication in Python — Tutorial Explained',
      'Step-by-step walkthrough of cache locality and SIMD benchmarks.',
    );
    expect(res.score).toBeLessThan(0.65);
  });

  it('flags sensationalized curiosity-gap clickbait titles', () => {
    const res = analyzeClickbait(
      "YOU WON'T BELIEVE WHAT HAPPENED NEXT!! (INSANE!) 100% GUARANTEED!!",
    );
    expect(res.score).toBeGreaterThanOrEqual(0.65);
    expect(res.reasons.length).toBeGreaterThan(0);
  });

  it('prioritizes video and channel exceptions over ML predictions', () => {
    const meta = makeMeta({
      videoId: 'game_99',
      title: 'Elden Ring Boss Fight Gameplay Walkthrough',
      channelName: 'ProGamerHub',
    });
    const classification = classifyVideoMetadata(meta);

    // Without exception, gaming is blocked by default
    const blockedDecision = evaluateFilterDecision(meta, classification, DEFAULT_SETTINGS);
    expect(blockedDecision.action).toBe('hide');

    // With video allow exception
    const withVideoAllow: FocusTubeSettings = {
      ...DEFAULT_SETTINGS,
      exceptions: {
        ...DEFAULT_SETTINGS.exceptions,
        allowedVideos: {
          game_99: {
            videoId: 'game_99',
            title: meta.title,
            action: 'allow',
            addedAt: Date.now(),
          },
        },
      },
    };
    const allowedDecision = evaluateFilterDecision(meta, classification, withVideoAllow);
    expect(allowedDecision.action).toBe('show');
    expect(allowedDecision.overriddenByException).toBe(true);
  });

  it('filters YouTube Shorts independently when enabled', () => {
    const meta = makeMeta({
      title: 'Quick CSS Tip #shorts',
      surface: 'shorts_shelf',
      isShort: true,
    });
    const classification = classifyVideoMetadata(meta);
    const decision = evaluateFilterDecision(meta, classification, {
      ...DEFAULT_SETTINGS,
      filteringMode: 'blur',
    });
    expect(decision.action).toBe('blur');
    expect(decision.matchedSignal).toBe('shorts');
  });

  it('classifies music videos and - Topic channels reliably', () => {
    const meta = makeMeta({
      title: 'Midnight Echoes (Official Audio)',
      channelName: 'Artist - Topic',
    });
    const classification = classifyVideoMetadata(meta);
    expect(classification.primaryCategory).toBe('music');
    expect(classification.confidence).toBeGreaterThanOrEqual(0.65);

    const decision = evaluateFilterDecision(meta, classification, {
      ...DEFAULT_SETTINGS,
      blockedCategories: [...DEFAULT_SETTINGS.blockedCategories, 'music'],
    });
    expect(decision.action).toBe('hide');
    expect(decision.matchedCategory).toBe('music');
  });

  it('uses Stage-2 TF-IDF to classify implicit titles without explicit Stage-1 keywords', () => {
    const foodRes = classifyVideoMetadata(
      makeMeta({
        title: 'Crispy Garlic Butter Sourdough Bread Without Kneading',
      }),
    );
    expect(foodRes.primaryCategory).toBe('food_cooking');
    expect(foodRes.confidence).toBeGreaterThanOrEqual(0.65);

    const bizRes = classifyVideoMetadata(
      makeMeta({
        title: 'Why Boeing Collapsed Under Its Own Supply Chain Debt',
      }),
    );
    expect(bizRes.primaryCategory).toBe('business_finance');
    expect(bizRes.confidence).toBeGreaterThanOrEqual(0.65);
  });
});
