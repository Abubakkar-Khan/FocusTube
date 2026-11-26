// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { evaluateFilterDecision } from '../../classifier/decisionEngine';
import { classifyVideoMetadata } from '../../classifier/taxonomyModel';
import { DEFAULT_SETTINGS } from '../../shared/taxonomy';
import { extractMetadata, findVideoContainers, SHORTS_SHELF_SELECTORS } from '../domExtractor';

describe('YouTube DOM Extraction & Filtering', () => {
  it('filters modern Homepage yt-lockup-view-model and classic cards in Hide and Blur modes', () => {
    document.body.innerHTML = `
      <div id="movie_player">
        <yt-lockup-view-model>
          <a href="/watch?v=player_vid" class="yt-lockup-metadata-view-model__title">Minecraft Stream</a>
        </yt-lockup-view-model>
      </div>

      <ytd-rich-grid-renderer>
        <ytd-rich-item-renderer id="home-gaming-modern">
          <yt-lockup-view-model>
            <a href="/watch?v=game123" class="yt-lockup-view-model__content-image"></a>
            <h3>
              <a href="/watch?v=game123" class="yt-lockup-metadata-view-model__title">
                Minecraft Hardcore Survival Day 100
              </a>
            </h3>
            <div class="yt-content-metadata-view-model__metadata-row">
              <a href="/@GamerChannel">GamerChannel</a>
            </div>
          </yt-lockup-view-model>
        </ytd-rich-item-renderer>

        <ytd-rich-item-renderer id="home-tech-classic">
          <a id="video-title-link" href="/watch?v=tech456">
            <yt-formatted-string id="video-title">TypeScript Compiler Deep Dive Tutorial</yt-formatted-string>
          </a>
          <ytd-channel-name><a href="/@DevSchool">DevSchool</a></ytd-channel-name>
        </ytd-rich-item-renderer>

        <ytd-rich-section-renderer id="shorts-section">
          <ytd-rich-shelf-renderer is-shorts></ytd-rich-shelf-renderer>
        </ytd-rich-section-renderer>
      </ytd-rich-grid-renderer>
    `;

    const containers = findVideoContainers(document);
    // Should find the 2 homepage cards, NOT the nested yt-lockup-view-model, and NOT inside #movie_player
    expect(containers.map((c) => c.id)).toEqual(['home-gaming-modern', 'home-tech-classic']);

    const gamingMeta = extractMetadata(containers[0], '/');
    expect(gamingMeta).not.toBeNull();
    expect(gamingMeta?.videoId).toBe('game123');
    expect(gamingMeta?.surface).toBe('homepage');

    const gamingClass = classifyVideoMetadata(gamingMeta!);
    expect(gamingClass.primaryCategory).toBe('gaming');
    expect(gamingClass.confidence).toBeGreaterThanOrEqual(0.65);

    const hideDecision = evaluateFilterDecision(gamingMeta!, gamingClass, {
      ...DEFAULT_SETTINGS,
      filteringMode: 'hide',
    });
    expect(hideDecision.action).toBe('hide');

    const blurDecision = evaluateFilterDecision(gamingMeta!, gamingClass, {
      ...DEFAULT_SETTINGS,
      filteringMode: 'blur',
    });
    expect(blurDecision.action).toBe('blur');

    const techMeta = extractMetadata(containers[1], '/');
    const techClass = classifyVideoMetadata(techMeta!);
    const techDecision = evaluateFilterDecision(techMeta!, techClass, DEFAULT_SETTINGS);
    expect(techDecision.action).toBe('show');

    const shelves = document.querySelectorAll(SHORTS_SHELF_SELECTORS);
    expect(shelves).toHaveLength(1);
  });

  it('filters Watch Page sidebar recommendations (compact & lockup)', () => {
    document.body.innerHTML = `
      <div id="secondary">
        <ytd-watch-next-secondary-results-renderer>
          <ytd-compact-video-renderer id="up-next-meme">
            <a id="thumbnail" href="/watch?v=meme777"></a>
            <span id="video-title">Try Not To Laugh Funny Memes Compilation</span>
            <ytd-channel-name><div id="text">MemeLord</div></ytd-channel-name>
          </ytd-compact-video-renderer>
          <yt-lockup-view-model id="rec-react">
            <h3>
              <a href="/watch?v=pop888" class="yt-lockup-metadata-view-model__title">
                Celebrity Drama Reaction & Podcast Highlights
              </a>
            </h3>
          </yt-lockup-view-model>
        </ytd-watch-next-secondary-results-renderer>
      </div>
    `;

    const containers = findVideoContainers(document);
    expect(containers.map((c) => c.id)).toEqual(['up-next-meme', 'rec-react']);

    const memeMeta = extractMetadata(containers[0], '/watch');
    expect(memeMeta?.surface).toBe('up_next');
    const memeDecision = evaluateFilterDecision(
      memeMeta!,
      classifyVideoMetadata(memeMeta!),
      DEFAULT_SETTINGS,
    );
    expect(memeDecision.action).toBe('hide');

    const popMeta = extractMetadata(containers[1], '/watch');
    expect(popMeta?.surface).toBe('watch_sidebar');
    const popDecision = evaluateFilterDecision(
      popMeta!,
      classifyVideoMetadata(popMeta!),
      DEFAULT_SETTINGS,
    );
    expect(popDecision.action).toBe('hide');
  });
});
