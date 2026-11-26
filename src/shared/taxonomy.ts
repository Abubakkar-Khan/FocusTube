import type { CategoryDefinition, CategoryId, FocusTubeSettings } from './types';

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'education_tutorials',
    code: '01',
    name: 'Education & Tutorials',
    description: 'Courses, lectures, how-to videos, and structured learning.',
    examples: ['Courses', 'Lectures', 'How-to guides'],
    symbol: '△',
  },
  {
    id: 'science_technology',
    code: '02',
    name: 'Science & Technology',
    description: 'AI, programming, engineering, gadgets, and research.',
    examples: ['AI & ML', 'Programming', 'Hardware'],
    symbol: '◈',
  },
  {
    id: 'business_finance',
    code: '03',
    name: 'Business & Finance',
    description: 'Entrepreneurship, investing, economics, and startups.',
    examples: ['Startups', 'Investing', 'Economics'],
    symbol: '▣',
  },
  {
    id: 'news_politics',
    code: '04',
    name: 'News & Politics',
    description: 'World news, current events, and political discussions.',
    examples: ['World news', 'Policy', 'Commentary'],
    symbol: '▤',
  },
  {
    id: 'gaming',
    code: '05',
    name: 'Gaming',
    description: 'Gameplays, esports, walkthroughs, and gaming streams.',
    examples: ['Gameplay', 'Esports', 'Game reviews'],
    symbol: '◆',
  },
  {
    id: 'comedy_memes',
    code: '06',
    name: 'Comedy & Memes',
    description: 'Jokes, memes, skits, and funny compilations.',
    examples: ['Skits', 'Memes', 'Stand-up'],
    symbol: '◉',
  },
  {
    id: 'entertainment_pop_culture',
    code: '07',
    name: 'Entertainment & Pop Culture',
    description: 'Celebrity news, reactions, drama, and viral trends.',
    examples: ['Reactions', 'Celebrity news', 'Viral trends'],
    symbol: '◎',
  },
  {
    id: 'music',
    code: '08',
    name: 'Music',
    description: 'Music videos, songs, live performances, and mixes.',
    examples: ['Music videos', 'Performances', 'Audio mixes'],
    symbol: '♫',
  },
  {
    id: 'sports',
    code: '09',
    name: 'Sports',
    description: 'Football, cricket, basketball, highlights, and commentary.',
    examples: ['Highlights', 'Analysis', 'Matches'],
    symbol: '◐',
  },
  {
    id: 'lifestyle_vlogs',
    code: '10',
    name: 'Lifestyle & Vlogs',
    description: 'Daily life, personal vlogs, routines, and hauls.',
    examples: ['Daily vlogs', 'Routines', 'Room tours'],
    symbol: '□',
  },
  {
    id: 'beauty_fashion',
    code: '11',
    name: 'Beauty & Fashion',
    description: 'Makeup, skincare, styling, and fashion trends.',
    examples: ['Makeup', 'Skincare', 'Lookbooks'],
    symbol: '◇',
  },
  {
    id: 'food_cooking',
    code: '12',
    name: 'Food & Cooking',
    description: 'Recipes, food reviews, culinary techniques, and baking.',
    examples: ['Recipes', 'Food reviews', 'Baking'],
    symbol: '◍',
  },
  {
    id: 'travel_outdoors',
    code: '13',
    name: 'Travel & Outdoors',
    description: 'Travel guides, adventures, hiking, and exploration.',
    examples: ['Travel guides', 'Camping', 'Exploration'],
    symbol: '▽',
  },
  {
    id: 'health_fitness',
    code: '14',
    name: 'Health & Fitness',
    description: 'Workouts, nutrition, mental health, and general wellness.',
    examples: ['Workouts', 'Nutrition', 'Wellness'],
    symbol: '✚',
  },
  {
    id: 'kids_family',
    code: '15',
    name: 'Kids & Family',
    description: 'Family content, cartoons, toys, and children’s entertainment.',
    examples: ['Cartoons', 'Family', 'Kids songs'],
    symbol: '○',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryDefinition> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, CategoryDefinition>;

export const DEFAULT_BLOCKED_CATEGORIES: CategoryId[] = [
  'gaming',
  'comedy_memes',
  'entertainment_pop_culture',
  'kids_family',
];

export const MODEL_VERSION = 'ft-local-semantic-v1.0.0';
export const EXTENSION_VERSION = '1.0.0';

export const DEFAULT_SETTINGS: FocusTubeSettings = {
  enabled: true,
  filteringMode: 'hide',
  confidenceMode: 'balanced',
  blockedCategories: [...DEFAULT_BLOCKED_CATEGORIES],
  contentFilters: {
    clickbait: true,
    shorts: true,
    live: false,
    lowInfo: false,
    personalRelevance: false,
  },
  exceptions: {
    allowedChannels: {},
    blockedChannels: {},
    allowedVideos: {},
    blockedVideos: {},
  },
  theme: 'system',
  reducedMotion: false,
  blurTitles: false,
  onboardingCompleted: false,
  thresholds: {
    strong: 0.85,
    probable: 0.65,
    uncertain: 0.40,
  },
  modelVersion: MODEL_VERSION,
};
