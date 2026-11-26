export interface ClickbaitAnalysis {
  score: number; // 0..1
  reasons: string[];
}

const CURIOSITY_GAP_PATTERNS: Array<{ pattern: RegExp; weight: number; reason: string }> = [
  {
    pattern: /\b(you won'?t believe|never guess what|what happened next|wait (until|till) the end)\b/i,
    weight: 0.38,
    reason: 'Artificial curiosity gap',
  },
  {
    pattern: /\b(they don'?t want you to know|nobody (is talking|talks) about|the truth about)\b/i,
    weight: 0.34,
    reason: 'Conspiratorial or withheld-secret framing',
  },
  {
    pattern: /\b(this one (trick|hack|secret)|changed my life forever|broke the internet)\b/i,
    weight: 0.35,
    reason: 'Exaggerated promise',
  },
  {
    pattern: /\b(gone wrong|gone sexual|not clickbait|3am challenge|calling .+ at 3\s?am)\b/i,
    weight: 0.45,
    reason: 'Sensationalized stunt framing',
  },
  {
    pattern: /\b(exposed|cancelled|destroyed|obliterated|ruined my life|worst mistake)\b/i,
    weight: 0.25,
    reason: 'Sensationalized conflict language',
  },
  {
    pattern: /\b(100% guaranteed|instant(ly)? rich|make \$?\d{3,}.*per day|doctors hate)\b/i,
    weight: 0.48,
    reason: 'Unsubstantiated claim',
  },
];

const INFORMATIVE_COUNTER_PATTERNS: RegExp[] = [
  /\b(tutorial|course|lecture|explained|documentation|benchmark|deep dive|walkthrough)\b/i,
  /\b(how to|step[- ]by[- ]step|guide|review|comparison|analysis|research|paper)\b/i,
  /\b(part \d+|episode \d+|ep\.?\s*\d+|chapter \d+|v\d+(\.\d+)?)\b/i,
  /\b(python|typescript|javascript|rust|react|math|physics|history|biology|economics)\b/i,
];

/**
 * Evaluates clickbait probability without naively penalizing single words
 * like "amazing", "secret", "shocking", or "unbelievable" on their own.
 */
export function analyzeClickbait(title: string, description = ''): ClickbaitAnalysis {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return { score: 0, reasons: [] };
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Structural punctuation signals (multiple ! or ?!)
  if (/[!?]{2,}/.test(cleanTitle)) {
    score += 0.24;
    reasons.push('Excessive punctuation');
  }

  // 2. ALL-CAPS word ratio (ignore short acronyms <= 3 chars like AI, API, NASA, SQL)
  const words = cleanTitle.split(/\s+/).filter(Boolean);
  const longCapsWords = words.filter((w) => {
    const letters = w.replace(/[^a-zA-Z]/g, '');
    return letters.length >= 4 && letters === letters.toUpperCase();
  });
  if (longCapsWords.length >= 2 || (words.length >= 4 && longCapsWords.length / words.length >= 0.4)) {
    score += 0.28;
    reasons.push('Excessive capitalization');
  }

  // 3. Phrase-level sensational / curiosity-gap patterns
  for (const rule of CURIOSITY_GAP_PATTERNS) {
    if (rule.pattern.test(cleanTitle)) {
      score += rule.weight;
      reasons.push(rule.reason);
    }
  }

  // 4. Parenthetical hype tags e.g. "(INSANE!)", "(MUST WATCH)", "(REAL)"
  if (/\((must watch|insane|shocking|not clickbait|gone wrong|emotional|crazy)\)/i.test(cleanTitle)) {
    score += 0.28;
    reasons.push('Sensational parenthetical tag');
  }

  // 5. Single-word sensationalism only contributes mildly when paired with other signals
  const mildBuzzword = /\b(shocking|unbelievable|insane|mind[- ]?blowing)\b/i.test(cleanTitle);
  if (mildBuzzword && score > 0.15) {
    score += 0.12;
  }

  // 6. Informative / educational counter-signals prevent false positives
  let counterHits = 0;
  const combined = `${cleanTitle} ${description.slice(0, 200)}`;
  for (const counter of INFORMATIVE_COUNTER_PATTERNS) {
    if (counter.test(combined)) {
      counterHits += 1;
    }
  }
  if (counterHits > 0) {
    score -= Math.min(0.32, counterHits * 0.12);
  }

  const clamped = Math.max(0, Math.min(1, Number(score.toFixed(3))));
  return {
    score: clamped,
    reasons: clamped >= 0.6 ? Array.from(new Set(reasons)) : [],
  };
}
