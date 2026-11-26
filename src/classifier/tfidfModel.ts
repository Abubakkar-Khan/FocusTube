import type { CategoryId } from '../shared/types';

// Compact Stage-2 TF-IDF term weights per category for implicit/cross-topic titles
// where explicit Stage-1 keywords may be absent.
const CATEGORY_VOCAB: Record<CategoryId, Record<string, number>> = {
  education_tutorials: {
    explained: 1.4, guide: 1.2, beginner: 1.3, fundamentals: 1.5, learn: 1.2,
    history: 1.1, lesson: 1.5, lecture: 1.6, study: 1.2, basics: 1.3,
    understand: 1.1, intuition: 1.4, visual: 1.0, proof: 1.3, theorem: 1.6,
    academy: 1.4, school: 1.2, university: 1.4, syllabus: 1.6, exam: 1.4,
    'how_does': 1.3, 'step_by': 1.3,
  },
  science_technology: {
    engineering: 1.5, software: 1.4, system: 1.1, architecture: 1.3, kernel: 1.6,
    compiler: 1.6, chip: 1.4, silicon: 1.5, battery: 1.2, rocket: 1.5,
    orbit: 1.5, telescope: 1.5, universe: 1.3, black_hole: 1.6, quantum: 1.6,
    robot: 1.4, autonomous: 1.4, server: 1.3, cloud: 1.2, neural: 1.5,
    model: 1.1, benchmark: 1.4, teardown: 1.5, experiment: 1.3, lab: 1.2,
  },
  business_finance: {
    company: 1.2, failed: 1.1, collapse: 1.3, collapsed: 1.3, billion: 1.4, million: 1.1,
    market: 1.3, economy: 1.5, recession: 1.6, debt: 1.5, credit: 1.3,
    tax: 1.4, wealth: 1.4, rich: 1.1, career: 1.2, salary: 1.4,
    ceo: 1.5, founder: 1.5, brand: 1.2, monopoly: 1.5, strategy: 1.2,
    boeing: 1.2, airline: 1.1, factory: 1.2, supply_chain: 1.5,
  },
  news_politics: {
    crisis: 1.4, border: 1.4, treaty: 1.6, sanctions: 1.6, protest: 1.5,
    court: 1.3, verdict: 1.4, law: 1.2, bill: 1.1, minister: 1.5,
    campaign: 1.3, vote: 1.4, poll: 1.4, investigative: 1.5, scandal: 1.3,
    conflict: 1.4, ceasefire: 1.6, briefing: 1.4, headlines: 1.5,
  },
  gaming: {
    boss: 1.3, level: 1.1, quest: 1.4, dungeon: 1.6, build: 0.9,
    nerf: 1.6, buff: 1.5, meta: 1.2, hardcore: 1.3, survival: 1.2,
    multiplayer: 1.6, lobby: 1.4, console: 1.5, controller: 1.5, graphics: 1.2,
    modpack: 1.6, shader: 1.4, playthrough: 1.6, speedrun: 1.6,
  },
  comedy_memes: {
    laugh: 1.5, hilarious: 1.6, joke: 1.5, humor: 1.5, awkward: 1.3,
    embarrassing: 1.3, cursed: 1.4, chaotic: 1.2, absurd: 1.3, impression: 1.3,
    voiceover: 1.2, blooper: 1.6, prank: 1.5, satire: 1.5,
  },
  entertainment_pop_culture: {
    movie: 1.4, film: 1.3, cinema: 1.5, actor: 1.5, actress: 1.5,
    season: 1.2, finale: 1.4, episode: 1.1, soundtrack: 1.2, sequel: 1.5,
    fandom: 1.5, lore: 1.3, interview: 1.2, red_carpet: 1.6, award: 1.3,
    gossip: 1.6, rumor: 1.4, cancelled: 1.3,
  },
  music: {
    melody: 1.6, chorus: 1.6, verse: 1.5, vocal: 1.5, vocals: 1.5,
    singer: 1.5, band: 1.4, orchestra: 1.6, bass: 1.4, drum: 1.4,
    drums: 1.4, synth: 1.5, studio: 1.0, track: 1.3, single: 1.2,
    playlist: 1.3, concert: 1.5, festival: 1.3, tour: 1.1,
  },
  sports: {
    goal: 1.4, goals: 1.5, score: 1.1, championship: 1.6, league: 1.5,
    stadium: 1.6, referee: 1.6, penalty: 1.6, knockout: 1.6, round: 1.1,
    sprint: 1.4, marathon: 1.5, draft: 1.4, trade: 1.1, injury: 1.3,
    coach: 1.4, team: 1.1,
  },
  lifestyle_vlogs: {
    morning: 1.3, evening: 1.3, weekend: 1.3, apartment: 1.5, desk: 1.2,
    organize: 1.4, declutter: 1.6, journal: 1.4, aesthetic: 1.5, cozy: 1.4,
    routine: 1.5, reset: 1.3, moving: 1.2, packing: 1.3, diary: 1.4,
  },
  beauty_fashion: {
    skin: 1.4, acne: 1.6, serum: 1.6, cleanser: 1.6, blush: 1.6,
    concealer: 1.6, curl: 1.4, hair: 1.3, denim: 1.5, jacket: 1.4,
    sneakers: 1.5, wardrobe: 1.6, thrift: 1.5, vintage: 1.2,
  },
  food_cooking: {
    bread: 1.5, sourdough: 1.6, dough: 1.6, knead: 1.6, kneading: 1.6,
    bake: 1.5, roast: 1.3, fry: 1.4, sauce: 1.6, spice: 1.5,
    garlic: 1.6, butter: 1.5, chicken: 1.4, beef: 1.4, soup: 1.5,
    noodles: 1.6, restaurant: 1.4, taste: 1.2, kitchen: 1.4, dinner: 1.4,
  },
  travel_outdoors: {
    airport: 1.4, flight: 1.3, train: 1.2, hostel: 1.6, hotel: 1.4,
    island: 1.4, beach: 1.3, mountain: 1.4, trail: 1.5, tent: 1.6,
    cabin: 1.4, passport: 1.6, visa: 1.5, country: 1.2, city: 1.0,
    japan: 1.2, europe: 1.3,
  },
  health_fitness: {
    muscle: 1.6, biceps: 1.6, squat: 1.6, deadlift: 1.6, pushup: 1.6,
    running: 1.3, mobility: 1.6, posture: 1.6, spine: 1.5, diet: 1.5,
    fasting: 1.6, vitamin: 1.6, hydration: 1.5, stress: 1.3, anxiety: 1.4,
    therapy: 1.4, recovery: 1.3,
  },
  kids_family: {
    baby: 1.4, toddler: 1.6, preschool: 1.6, bedtime: 1.5, lullaby: 1.6,
    alphabet: 1.6, phonics: 1.6, dinosaur: 1.3, puppet: 1.6, coloring: 1.6,
    parenting: 1.5, mom: 1.2, dad: 1.2, family: 1.2,
  },
};

function tokenize(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const tokens = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    tokens.push(`${words[i]}_${words[i + 1]}`);
  }
  return tokens;
}

/**
 * Computes Stage-2 TF-IDF similarity scores in [0, 0.92] across all 15 categories.
 */
export function scoreTfidfModel(title: string, context = ''): Record<CategoryId, number> {
  const titleTokens = tokenize(title);
  const contextTokens = tokenize(context);
  const scores = {} as Record<CategoryId, number>;

  // Term frequency map with title weighted 2x over secondary context
  const tf = new Map<string, number>();
  for (const tok of titleTokens) {
    tf.set(tok, (tf.get(tok) ?? 0) + 1);
  }
  for (const tok of contextTokens) {
    tf.set(tok, (tf.get(tok) ?? 0) + 0.45);
  }

  const norm = Math.sqrt(Math.max(1, titleTokens.length + contextTokens.length * 0.25));

  for (const catId of Object.keys(CATEGORY_VOCAB) as CategoryId[]) {
    const vocab = CATEGORY_VOCAB[catId];
    let dot = 0;
    for (const [term, weight] of Object.entries(vocab)) {
      const freq = tf.get(term);
      if (freq) {
        dot += (1 + Math.log(freq)) * weight;
      }
    }
    const sim = dot / norm;
    const prob = sim > 0 ? Math.min(0.92, 1 - Math.exp(-sim * 1.35)) : 0;
    scores[catId] = Number(prob.toFixed(3));
  }

  return scores;
}
