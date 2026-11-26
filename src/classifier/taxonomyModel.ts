import { CATEGORIES, MODEL_VERSION } from '../shared/taxonomy';
import type {
  CategoryId,
  ClassificationResult,
  ContentSignals,
  VideoMetadata,
} from '../shared/types';
import { analyzeClickbait } from './clickbait';
import { scoreTfidfModel } from './tfidfModel';

interface WeightedTerm {
  pattern: RegExp;
  weight: number;
}

const CATEGORY_SIGNALS: Record<CategoryId, WeightedTerm[]> = {
  education_tutorials: [
    { pattern: /\b(tutorial|course|lecture|lesson|how to|explained|learn|study|certification|exam)\b/i, weight: 0.42 },
    { pattern: /\b(step[- ]by[- ]step|beginner|fundamentals|crash course|masterclass|bootcamp|syllabus)\b/i, weight: 0.36 },
    { pattern: /\b(academy|university|mit|stanford|khan|freecodecamp|textbook|homework|math|calculus)\b/i, weight: 0.32 },
  ],
  science_technology: [
    { pattern: /\b(ai|artificial intelligence|machine learning|deep learning|llm|neural|transformer|onnx)\b/i, weight: 0.44 },
    { pattern: /\b(programming|coding|python|typescript|javascript|rust|c\+\+|react|linux|docker|kubernetes|git)\b/i, weight: 0.44 },
    { pattern: /\b(software|developer|engineering|algorithm|database|api|hardware|cpu|gpu|quantum|space|nasa|physics|biology)\b/i, weight: 0.34 },
    { pattern: /\b(smartphone|laptop|benchmark|teardown|tech review|robotics|semiconductor)\b/i, weight: 0.30 },
  ],
  business_finance: [
    { pattern: /\b(startup|entrepreneur|business|saas|founder|venture capital|vc|pitch deck|b2b)\b/i, weight: 0.44 },
    { pattern: /\b(investing|stocks|stock market|etf|crypto|bitcoin|real estate|passive income|personal finance)\b/i, weight: 0.42 },
    { pattern: /\b(economy|economics|inflation|marketing|revenue|profit|valuation|monetize|management)\b/i, weight: 0.32 },
  ],
  news_politics: [
    { pattern: /\b(news|breaking news|world news|politics|election|parliament|senate|congress|president|prime minister)\b/i, weight: 0.44 },
    { pattern: /\b(geopolitics|government|policy|diplomacy|war|conflict|summit|debate|journalism|report|court|supreme court)\b/i, weight: 0.36 },
    { pattern: /\b(bbc|cnn|reuters|al jazeera|associated press|npr|nightly news|msnbc|fox news)\b/i, weight: 0.42 },
  ],
  gaming: [
    { pattern: /\b(gameplay|playthrough|walkthrough|let'?s play|speedrun|esports|ranked|twitch|gaming|gamer)\b/i, weight: 0.48 },
    { pattern: /\b(minecraft|fortnite|valorant|elden ring|gta|grand theft auto|roblox|league of legends|cs2|csgo|dota|zelda|pokemon|ps5|xbox|nintendo|cyberpunk|skyrim|call of duty|overwatch|apex legends)\b/i, weight: 0.48 },
    { pattern: /\b(boss fight|fps|rpg|mmorpg|stream highlights|patch notes|tier list|dlc|mods?|pvp|clutch)\b/i, weight: 0.38 },
  ],
  comedy_memes: [
    { pattern: /\b(meme|memes|funny|comedy|comedian|skit|parody|stand[- ]up|prank|try not to laugh|blooper)\b/i, weight: 0.48 },
    { pattern: /\b(hilarious|shitpost|roast|spoof|satire|compilation|fails|cringe|humor|joke|jokes)\b/i, weight: 0.38 },
  ],
  entertainment_pop_culture: [
    { pattern: /\b(celebrity|celebrities|gossip|drama|reaction|reacts to|red carpet|oscar|grammy|kardashian|tiktok|mrbeast)\b/i, weight: 0.46 },
    { pattern: /\b(viral|trending|trailer|movie review|box office|netflix|reality tv|interview|podcast|cinema|hollywood|bollywood|anime|kpop)\b/i, weight: 0.38 },
  ],
  music: [
    { pattern: /\b(official music video|official video|official audio|official visualizer|lyric video|lyrics|remix|cover|acoustic|live performance|unplugged)\b/i, weight: 0.55 },
    { pattern: /\b(album|full album|ep|concert|tiny desk|boiler room|coke studio|dj set|lo-fi|lofi|beats|symphony|guitar|piano|hip hop|hip-hop|pop song|music|song|songs|mv|ost|soundtrack|mashup|karaoke|instrumental|freestyle|phonk|edm|slowed|reverb|sped up)\b/i, weight: 0.45 },
    { pattern: /\b(ft\.|feat\.|prod\. by|vevo|records|music video)\b/i, weight: 0.44 },
    { pattern: /(\s-\s*Topic$|\bVEVO\b|\bOfficial\b.*\bMusic\b)/i, weight: 0.55 },
  ],
  sports: [
    { pattern: /\b(football|soccer|cricket|nba|nfl|mlb|nhl|ufc|mma|boxing|wwe|formula 1|f1|tennis|olympics|champions league|premier league|ipl)\b/i, weight: 0.48 },
    { pattern: /\b(match highlights|highlights|goals|tournament|playoffs|world cup|athlete|coach|post-match|messi|ronaldo)\b/i, weight: 0.42 },
  ],
  lifestyle_vlogs: [
    { pattern: /\b(vlog|day in the life|morning routine|night routine|room tour|moving vlog|productive day)\b/i, weight: 0.48 },
    { pattern: /\b(minimalism|aesthetic|desk setup|life update|grwm|get ready with me|haul)\b/i, weight: 0.36 },
  ],
  beauty_fashion: [
    { pattern: /\b(makeup|skincare|lipstick|eyeshadow|foundation|haircare|fashion|outfit|lookbook|streetwear)\b/i, weight: 0.50 },
    { pattern: /\b(sephora|dermatologist|moisturizer|sunscreen|wardrobe|styling|runway)\b/i, weight: 0.36 },
  ],
  food_cooking: [
    { pattern: /\b(recipe|cooking|baking|chef|kitchen|street food|food review|mukbang|meal prep)\b/i, weight: 0.48 },
    { pattern: /\b(pasta|pizza|curry|steak|dessert|cake|sourdough|air fryer|ingredients)\b/i, weight: 0.38 },
  ],
  travel_outdoors: [
    { pattern: /\b(travel|travel guide|backpacking|hiking|camping|road trip|solo travel|explore|van life)\b/i, weight: 0.48 },
    { pattern: /\b(tokyo|paris|iceland|mountains|national park|itinerary|hotel tour|flight review)\b/i, weight: 0.36 },
  ],
  health_fitness: [
    { pattern: /\b(workout|fitness|gym|hypertrophy|cardio|yoga|pilates|nutrition|protein|weight loss)\b/i, weight: 0.48 },
    { pattern: /\b(calories|sleep|longevity|mental health|meditation|stretching|strength training)\b/i, weight: 0.36 },
  ],
  kids_family: [
    { pattern: /\b(kids|for children|nursery rhyme|cartoon|cocomelon|peppa pig|toy|unboxing toys|family vlog)\b/i, weight: 0.50 },
    { pattern: /\b(bedtime story|abcd|phonics|toddler|playground|disney junior)\b/i, weight: 0.42 },
  ],
};

const LOW_INFO_PATTERNS: RegExp[] = [
  /\b(compilation|reupload|top 100|satisfying|oddly satisfying|10 hours of|loop)\b/i,
  /\b(watch till end|part \d+ of \d+|#shorts|#fyp|#viral)\b/i,
];

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 1200);
}

/**
 * Lightweight, local-first multi-label classification engine.
 * Produces independent probabilities for all 15 categories and content signals.
 */
export function classifyVideoMetadata(metadata: VideoMetadata): ClassificationResult {
  const title = normalizeText(metadata.title);
  const description = normalizeText(metadata.description ?? '');
  const channel = normalizeText(metadata.channelName);
  const tags = normalizeText((metadata.tags ?? []).join(' '));
  const nativeCat = normalizeText(metadata.nativeCategory ?? '');

  // Weight title higher than description/channel
  const titleText = title;
  const contextText = `${description} ${channel} ${tags} ${nativeCat}`;

  const rawScores = {} as Record<CategoryId, number>;
  const tfidfScores = scoreTfidfModel(titleText, contextText);

  for (const category of CATEGORIES) {
    const rules = CATEGORY_SIGNALS[category.id];
    let score = 0;

    for (const rule of rules) {
      const titleMatches = titleText.match(new RegExp(rule.pattern.source, 'gi'));
      if (titleMatches) {
        score += rule.weight * Math.min(1.5, 1 + (titleMatches.length - 1) * 0.25);
      }
      const contextMatches = contextText.match(new RegExp(rule.pattern.source, 'gi'));
      if (contextMatches) {
        score += rule.weight * 0.45 * Math.min(1.4, 1 + (contextMatches.length - 1) * 0.2);
      }
    }

    // Stage 1: calibrated rule score; Stage 2: TF-IDF catches implicit titles
    const stage1 = score > 0 ? Math.min(0.98, 1 - Math.exp(-score * 2.8)) : 0;
    const stage2 = tfidfScores[category.id] ?? 0;
    const blended = Math.max(stage1, stage2 * 0.92, stage1 * 0.75 + stage2 * 0.35);
    rawScores[category.id] = Number(Math.min(0.98, blended).toFixed(3));
  }

  const sorted = (Object.entries(rawScores) as Array<[CategoryId, number]>)
    .sort((a, b) => b[1] - a[1]);

  const [topCategory, topScore] = sorted[0];
  const primaryCategory = topScore >= 0.4 ? topCategory : null;

  const secondaryCategories = sorted
    .slice(1)
    .filter(([, score]) => score >= 0.45)
    .slice(0, 3)
    .map(([id]) => id);

  const clickbaitAnalysis = analyzeClickbait(title, description);

  let lowInfoScore = 0;
  for (const pat of LOW_INFO_PATTERNS) {
    if (pat.test(`${title} ${description}`)) {
      lowInfoScore += 0.4;
    }
  }
  if (title.length > 0 && title.length < 12 && !primaryCategory) {
    lowInfoScore += 0.25;
  }

  const isShort =
    Boolean(metadata.isShort) ||
    metadata.surface === 'shorts_feed' ||
    metadata.surface === 'shorts_shelf' ||
    /#shorts\b/i.test(title);

  const isLive =
    Boolean(metadata.isLive) ||
    /\b(live now|livestream|live stream|🔴)\b/i.test(title) ||
    (metadata.durationText?.toUpperCase() === 'LIVE');

  const signals: ContentSignals = {
    clickbait: clickbaitAnalysis.score,
    shorts: isShort ? 1 : 0,
    live: isLive ? 1 : 0,
    lowInfo: Number(Math.min(1, lowInfoScore).toFixed(3)),
  };

  return {
    videoId: metadata.videoId,
    primaryCategory,
    secondaryCategories,
    scores: rawScores,
    confidence: Number(topScore.toFixed(3)),
    signals,
    clickbaitReasons: clickbaitAnalysis.reasons,
    modelVersion: MODEL_VERSION,
    classifiedAt: Date.now(),
  };
}
