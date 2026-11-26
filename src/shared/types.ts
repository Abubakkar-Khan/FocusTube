export type CategoryId =
  | 'education_tutorials'
  | 'science_technology'
  | 'business_finance'
  | 'news_politics'
  | 'gaming'
  | 'comedy_memes'
  | 'entertainment_pop_culture'
  | 'music'
  | 'sports'
  | 'lifestyle_vlogs'
  | 'beauty_fashion'
  | 'food_cooking'
  | 'travel_outdoors'
  | 'health_fitness'
  | 'kids_family';

export interface CategoryDefinition {
  id: CategoryId;
  code: string; // "01".."15"
  name: string;
  description: string;
  examples: string[];
  symbol: string; // geometric symbol
}

export type FilteringMode = 'hide' | 'blur' | 'off';

export type ConfidenceMode = 'balanced' | 'strict';

export type ThemePreference = 'light' | 'dark' | 'system';

export type YouTubeSurface =
  | 'homepage'
  | 'search'
  | 'subscriptions'
  | 'channel'
  | 'watch_sidebar'
  | 'up_next'
  | 'shorts_shelf'
  | 'shorts_feed'
  | 'playlist'
  | 'related';

export interface ContentFilterSettings {
  clickbait: boolean;
  shorts: boolean;
  live: boolean;
  lowInfo: boolean;
  personalRelevance: boolean; // Future feature toggle
}

export interface ChannelException {
  channelKey: string; // Normalized handle or channel name
  channelName: string;
  action: 'allow' | 'block';
  addedAt: number;
}

export interface VideoException {
  videoId: string;
  title: string;
  action: 'allow' | 'block';
  addedAt: number;
}

export interface ExceptionsState {
  allowedChannels: Record<string, ChannelException>;
  blockedChannels: Record<string, ChannelException>;
  allowedVideos: Record<string, VideoException>;
  blockedVideos: Record<string, VideoException>;
}

export type FeedbackAction =
  | 'wrong_category'
  | 'should_not_block'
  | 'should_block'
  | 'incorrect_clickbait';

export interface FeedbackRecord {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  predictedPrimary: CategoryId | null;
  correctedCategory?: CategoryId;
  action: FeedbackAction;
  createdAt: number;
}

export interface ConfidenceThresholds {
  strong: number;   // 0.85
  probable: number; // 0.65
  uncertain: number; // 0.40
}

export interface FocusTubeSettings {
  enabled: boolean;
  filteringMode: FilteringMode;
  confidenceMode: ConfidenceMode;
  blockedCategories: CategoryId[];
  contentFilters: ContentFilterSettings;
  exceptions: ExceptionsState;
  theme: ThemePreference;
  reducedMotion: boolean;
  blurTitles: boolean;
  onboardingCompleted: boolean;
  thresholds: ConfidenceThresholds;
  modelVersion: string;
}

export interface VideoMetadata {
  videoId: string;
  title: string;
  description?: string;
  channelName: string;
  channelHandle?: string;
  durationText?: string;
  isShort?: boolean;
  isLive?: boolean;
  surface: YouTubeSurface;
  nativeCategory?: string;
  tags?: string[];
}

export interface CategoryScore {
  categoryId: CategoryId;
  score: number; // 0..1
}

export interface ContentSignals {
  clickbait: number; // 0..1
  shorts: number;    // 0..1
  live: number;      // 0..1
  lowInfo: number;   // 0..1
}

export interface ClassificationResult {
  videoId: string;
  primaryCategory: CategoryId | null;
  secondaryCategories: CategoryId[];
  scores: Record<CategoryId, number>;
  confidence: number; // 0..1
  signals: ContentSignals;
  clickbaitReasons: string[];
  modelVersion: string;
  classifiedAt: number;
}

export type FilterDecisionAction = 'show' | 'hide' | 'blur';

export interface FilterDecision {
  action: FilterDecisionAction;
  reason: string;
  matchedCategory?: CategoryId;
  matchedSignal?: keyof ContentSignals;
  confidence?: number;
  overriddenByException?: boolean;
}

export interface SessionStats {
  videosScanned: number;
  videosFiltered: number;
  sessionStartedAt: number;
  lastUpdatedAt: number;
}

export interface DiagnosticEvent {
  id: string;
  type: 'dom_fallback' | 'model_unavailable' | 'classification_error';
  message: string;
  surface?: YouTubeSurface;
  timestamp: number;
}
