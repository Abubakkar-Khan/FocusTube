import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Info,
  Layers,
  Palette,
  Search,
  ShieldAlert,
  Sliders,
  Trash2,
} from 'lucide-react';
import { evaluateFilterDecision } from '../../classifier/decisionEngine';
import { classifyVideoMetadata } from '../../classifier/taxonomyModel';
import {
  DotMatrixMark,
  SegmentedControl,
  StatusLed,
  ToggleSwitch,
  useThemeEffect,
} from '../../components/ui';
import {
  clearAllLocalData,
  listFeedbackRecords,
  saveFeedbackRecord,
} from '../../shared/indexedDb';
import {
  getSessionStats,
  getSettings,
  onSettingsChanged,
  resetSettingsToDefault,
  saveSettings,
  setChannelException,
  setVideoException,
  toggleBlockedCategory,
  updateSettings,
} from '../../shared/storage';
import {
  CATEGORIES,
  CATEGORY_MAP,
  DEFAULT_SETTINGS,
  EXTENSION_VERSION,
  MODEL_VERSION,
} from '../../shared/taxonomy';
import type {
  ConfidenceMode,
  FeedbackAction,
  FeedbackRecord,
  FilteringMode,
  FocusTubeSettings,
  SessionStats,
  ThemePreference,
} from '../../shared/types';

type NavSection =
  | 'overview'
  | 'categories'
  | 'content_filters'
  | 'exceptions'
  | 'appearance'
  | 'about';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
  { id: 'categories', label: 'Categories', icon: <Layers className="w-4 h-4" /> },
  { id: 'content_filters', label: 'Content filters', icon: <Sliders className="w-4 h-4" /> },
  { id: 'exceptions', label: 'Exceptions', icon: <ShieldAlert className="w-4 h-4" /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette className="w-4 h-4" /> },
  { id: 'about', label: 'About', icon: <Info className="w-4 h-4" /> },
];

export const OptionsApp: React.FC = () => {
  const [section, setSection] = useState<NavSection>('overview');
  const [settings, setSettings] = useState<FocusTubeSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<SessionStats>({
    videosScanned: 0,
    videosFiltered: 0,
    sessionStartedAt: Date.now(),
    lastUpdatedAt: Date.now(),
  });
  const [feedbackList, setFeedbackList] = useState<FeedbackRecord[]>([]);

  // Classifier sandbox state
  const [testTitle, setTestTitle] = useState('Building an AI Startup Using Python');
  const [testChannel, setTestChannel] = useState('Tech Founder Lab');
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  // Exceptions search & quick add
  const [exceptionSearch, setExceptionSearch] = useState('');
  const [newChannelInput, setNewChannelInput] = useState('');
  const [newChannelAction, setNewChannelAction] = useState<'allow' | 'block'>('allow');
  const [dataClearedNotice, setDataClearedNotice] = useState(false);

  useThemeEffect(settings.theme, settings.reducedMotion);

  useEffect(() => {
    void getSettings().then(setSettings);
    void getSessionStats().then(setStats);
    void listFeedbackRecords().then(setFeedbackList);
    return onSettingsChanged(setSettings);
  }, []);

  const persist = async (next: FocusTubeSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const isActive = settings.enabled && settings.filteringMode !== 'off';

  const sandboxResult = useMemo(() => {
    const meta = {
      videoId: 'sandbox_preview',
      title: testTitle,
      channelName: testChannel,
      surface: 'homepage' as const,
    };
    const classification = classifyVideoMetadata(meta);
    const decision = evaluateFilterDecision(meta, classification, settings);
    return { meta, classification, decision };
  }, [testTitle, testChannel, settings]);

  const handleSandboxFeedback = async (action: FeedbackAction) => {
    const record: FeedbackRecord = {
      id: `fb_${Date.now()}`,
      videoId: sandboxResult.meta.videoId,
      title: sandboxResult.meta.title,
      channelName: sandboxResult.meta.channelName,
      predictedPrimary: sandboxResult.classification.primaryCategory,
      action,
      createdAt: Date.now(),
    };
    await saveFeedbackRecord(record);
    const updated = await listFeedbackRecords();
    setFeedbackList(updated);
    setFeedbackNotice('Correction saved locally.');
    setTimeout(() => setFeedbackNotice(null), 2500);
  };

  const filteredChannels = useMemo(() => {
    const q = exceptionSearch.trim().toLowerCase();
    const allowed = Object.values(settings.exceptions.allowedChannels);
    const blocked = Object.values(settings.exceptions.blockedChannels);
    return {
      allowed: q ? allowed.filter((c) => c.channelName.toLowerCase().includes(q)) : allowed,
      blocked: q ? blocked.filter((c) => c.channelName.toLowerCase().includes(q)) : blocked,
    };
  }, [settings.exceptions, exceptionSearch]);

  const filteredVideos = useMemo(() => {
    const q = exceptionSearch.trim().toLowerCase();
    const allowed = Object.values(settings.exceptions.allowedVideos);
    const blocked = Object.values(settings.exceptions.blockedVideos);
    return {
      allowed: q
        ? allowed.filter(
            (v) =>
              v.title.toLowerCase().includes(q) || v.videoId.toLowerCase().includes(q),
          )
        : allowed,
      blocked: q
        ? blocked.filter(
            (v) =>
              v.title.toLowerCase().includes(q) || v.videoId.toLowerCase().includes(q),
          )
        : blocked,
    };
  }, [settings.exceptions, exceptionSearch]);

  return (
    <div className="min-h-screen bg-[var(--ft-bg)] text-[var(--ft-fg)] flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--ft-border)] bg-[var(--ft-elevated)] p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 pb-5 border-b border-[var(--ft-border)]">
            <DotMatrixMark active={isActive} />
            <div>
              <div className="text-sm font-semibold tracking-tight">FocusTube</div>
              <StatusLed active={isActive} label={isActive ? 'ACTIVE' : 'PAUSED'} />
            </div>
          </div>

          <nav className="mt-5 space-y-1" aria-label="Settings navigation">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="ft-transition w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-xs font-medium cursor-pointer text-left"
                  style={{
                    backgroundColor: active ? 'var(--ft-surface)' : 'transparent',
                    color: active ? 'var(--ft-fg)' : 'var(--ft-muted)',
                    border: active ? '1px solid var(--ft-border)' : '1px solid transparent',
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:block pt-4 border-t border-[var(--ft-border)] font-mono-tech text-[10px] text-[var(--ft-muted)] space-y-1">
          <div>VER {EXTENSION_VERSION}</div>
          <div>MODEL {MODEL_VERSION}</div>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 p-6 md:p-10 max-w-4xl">
        {/* OVERVIEW */}
        {section === 'overview' && (
          <div className="space-y-6">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                SYSTEM OVERVIEW
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                {isActive ? 'Your feed is under control' : 'Filtering is paused'}
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)]">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">
                  Filtering
                </div>
                <div
                  className="mt-1 font-mono-tech text-lg font-semibold"
                  style={{ color: isActive ? 'var(--ft-red)' : 'var(--ft-muted)' }}
                >
                  {isActive ? 'ON' : 'OFF'}
                </div>
              </div>
              <div className="p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)]">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">
                  Mode
                </div>
                <div className="mt-1 font-mono-tech text-lg font-semibold uppercase">
                  {settings.filteringMode}
                </div>
              </div>
              <div className="p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)]">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">
                  Blocked Categories
                </div>
                <div className="mt-1 font-mono-tech text-lg font-semibold">
                  {settings.blockedCategories.length} / 15
                </div>
              </div>
              <div className="p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)]">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">
                  Session Filtered
                </div>
                <div className="mt-1 font-mono-tech text-lg font-semibold">
                  {stats.videosFiltered}
                </div>
              </div>
            </div>

            {/* Quick Controls */}
            <div className="p-5 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">Master filter switch</div>
                  <div className="text-xs text-[var(--ft-muted)]">
                    Instantly enable or pause FocusTube across all YouTube tabs.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.enabled}
                  onChange={(enabled) => persist({ ...settings, enabled })}
                  ariaLabel="Toggle master filter"
                  accentRed
                />
              </div>

              <div className="pt-4 border-t border-[var(--ft-border)] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">Filtering behavior</div>
                  <div className="text-xs text-[var(--ft-muted)]">
                    Hide removes cards cleanly; Blur obscures them with a Reveal option.
                  </div>
                </div>
                <SegmentedControl<FilteringMode>
                  value={settings.filteringMode}
                  options={[
                    { value: 'hide', label: 'Hide' },
                    { value: 'blur', label: 'Blur' },
                    { value: 'off', label: 'Off' },
                  ]}
                  onChange={(filteringMode) =>
                    persist({ ...settings, filteringMode, enabled: filteringMode !== 'off' })
                  }
                />
              </div>
            </div>

            {/* Live Classification & Feedback Sandbox */}
            <div className="p-5 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--ft-muted)]">
                    LOCAL CLASSIFIER INSPECTOR
                  </div>
                  <h2 className="text-sm font-semibold mt-0.5">Test video classification</h2>
                </div>
                <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-[4px] border border-[var(--ft-border)] text-[var(--ft-muted)]">
                  MODEL READY
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={testTitle}
                  onChange={(e) => setTestTitle(e.target.value)}
                  placeholder="Enter a YouTube video title..."
                  className="px-3 py-2 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-bg)] text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={testChannel}
                  onChange={(e) => setTestChannel(e.target.value)}
                  placeholder="Channel name (optional)"
                  className="px-3 py-2 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-bg)] text-xs focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-surface)] space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)] mr-2">
                      PRIMARY:
                    </span>
                    <span className="font-semibold">
                      {sandboxResult.classification.primaryCategory
                        ? CATEGORY_MAP[sandboxResult.classification.primaryCategory].name
                        : 'Uncategorized'}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[var(--ft-muted)] ml-2">
                      ({Math.round(sandboxResult.classification.confidence * 100)}%)
                    </span>
                  </div>
                  <div className="font-mono-tech text-[11px]">
                    DECISION:{' '}
                    <span
                      className="uppercase font-semibold"
                      style={{
                        color:
                          sandboxResult.decision.action === 'show'
                            ? 'var(--ft-fg)'
                            : 'var(--ft-red)',
                      }}
                    >
                      {sandboxResult.decision.action}
                    </span>
                  </div>
                </div>

                {sandboxResult.classification.secondaryCategories.length > 0 && (
                  <div className="text-[11px] text-[var(--ft-muted)]">
                    Secondary:{' '}
                    {sandboxResult.classification.secondaryCategories
                      .map((id) => CATEGORY_MAP[id].name)
                      .join(', ')}
                  </div>
                )}

                <div className="text-[11px] text-[var(--ft-muted)]">
                  Clickbait signal: {Math.round(sandboxResult.classification.signals.clickbait * 100)}%
                  {' · '}
                  {sandboxResult.decision.reason}
                </div>

                <div className="pt-2 border-t border-[var(--ft-border)] flex flex-wrap items-center gap-2">
                  <span className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">
                    Feedback:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSandboxFeedback('wrong_category')}
                    className="px-2 py-1 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-[11px] cursor-pointer hover:bg-[var(--ft-bg)]"
                  >
                    Wrong category
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSandboxFeedback('should_not_block')}
                    className="px-2 py-1 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-[11px] cursor-pointer hover:bg-[var(--ft-bg)]"
                  >
                    Should not be blocked
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSandboxFeedback('incorrect_clickbait')}
                    className="px-2 py-1 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-[11px] cursor-pointer hover:bg-[var(--ft-bg)]"
                  >
                    Incorrect clickbait
                  </button>
                  {feedbackNotice && (
                    <span className="font-mono-tech text-[10px] text-[var(--ft-red)]">
                      {feedbackNotice}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {section === 'categories' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                  CONTENT TAXONOMY
                </div>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">15 Categories</h1>
                <p className="text-xs text-[var(--ft-muted)] mt-1">
                  Toggle categories ON to block them from your YouTube feed. Changes apply
                  immediately.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    persist({
                      ...settings,
                      blockedCategories: CATEGORIES.map((c) => c.id),
                    })
                  }
                  className="px-3 py-1.5 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-xs cursor-pointer hover:bg-[var(--ft-surface)]"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => persist({ ...settings, blockedCategories: [] })}
                  className="px-3 py-1.5 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-xs cursor-pointer hover:bg-[var(--ft-surface)]"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const next = await resetSettingsToDefault(true);
                    setSettings(next);
                  }}
                  className="px-3 py-1.5 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-surface)] text-xs cursor-pointer hover:bg-[var(--ft-elevated)]"
                >
                  Reset defaults
                </button>
              </div>
            </div>

            <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] divide-y divide-[var(--ft-border)]">
              {CATEGORIES.map((cat) => {
                const blocked = settings.blockedCategories.includes(cat.id);
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="font-mono-tech text-sm w-6 text-center text-[var(--ft-muted)] shrink-0 mt-0.5">
                        {cat.symbol}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech text-[10px] text-[var(--ft-muted)]">
                            {cat.code}
                          </span>
                          <span className="text-sm font-medium">{cat.name}</span>
                          <span
                            className="font-mono-tech text-[10px] uppercase px-1.5 py-0.5 rounded-[3px]"
                            style={{
                              backgroundColor: blocked ? 'var(--ft-red)' : 'var(--ft-surface)',
                              color: blocked ? '#FFFFFF' : 'var(--ft-muted)',
                            }}
                          >
                            {blocked ? 'Blocked' : 'Allowed'}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ft-muted)] mt-0.5">{cat.description}</p>
                      </div>
                    </div>

                    <ToggleSwitch
                      checked={blocked}
                      onChange={() => persist(toggleBlockedCategory(settings, cat.id))}
                      ariaLabel={`Block ${cat.name}`}
                      accentRed
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CONTENT FILTERS */}
        {section === 'content_filters' && (
          <div className="space-y-5">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                INDEPENDENT SIGNALS
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">Content filters</h1>
              <p className="text-xs text-[var(--ft-muted)] mt-1">
                These signals operate independently of the 15 topic categories.
              </p>
            </div>

            <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] divide-y divide-[var(--ft-border)]">
              {(
                [
                  {
                    key: 'clickbait',
                    title: 'Clickbait detection',
                    desc: 'Detect sensationalized headlines, false promises, and artificial curiosity gaps without penalizing informative titles.',
                  },
                  {
                    key: 'shorts',
                    title: 'YouTube Shorts',
                    desc: 'Filter vertical Shorts shelves on Home/Search and individual Shorts feeds.',
                  },
                  {
                    key: 'live',
                    title: 'Live streams',
                    desc: 'Filter active live broadcasts and upcoming livestreams.',
                  },
                  {
                    key: 'lowInfo',
                    title: 'Low-information content',
                    desc: 'Filter repetitive compilations and low-substance recycled uploads when evidence is strong.',
                  },
                  {
                    key: 'personalRelevance',
                    title: 'Personal relevance (Beta preview)',
                    desc: 'Reserved for future local interest matching based on your explicit preferences.',
                  },
                ] as const
              ).map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div>
                    <div className="text-sm font-medium">{item.title}</div>
                    <p className="text-xs text-[var(--ft-muted)] mt-0.5 max-w-xl">{item.desc}</p>
                  </div>
                  <ToggleSwitch
                    checked={settings.contentFilters[item.key]}
                    onChange={(val) =>
                      persist({
                        ...settings,
                        contentFilters: { ...settings.contentFilters, [item.key]: val },
                      })
                    }
                    ariaLabel={item.title}
                  />
                </div>
              ))}
            </div>

            <div className="p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">Confidence threshold mode</div>
                <p className="text-xs text-[var(--ft-muted)] mt-0.5">
                  Balanced keeps uncertain videos visible. Strict blurs uncertain matches for review.
                </p>
              </div>
              <SegmentedControl<ConfidenceMode>
                value={settings.confidenceMode}
                options={[
                  { value: 'balanced', label: 'Balanced' },
                  { value: 'strict', label: 'Strict' },
                ]}
                onChange={(confidenceMode) => persist({ ...settings, confidenceMode })}
              />
            </div>
          </div>
        )}

        {/* EXCEPTIONS */}
        {section === 'exceptions' && (
          <div className="space-y-5">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                MANUAL OVERRIDES
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">Exceptions</h1>
              <p className="text-xs text-[var(--ft-muted)] mt-1">
                Channel and video exceptions always take priority over ML predictions.
              </p>
            </div>

            {/* Search & Add Channel */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--ft-muted)] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={exceptionSearch}
                  onChange={(e) => setExceptionSearch(e.target.value)}
                  placeholder="Search exceptions..."
                  className="w-full pl-9 pr-3 py-2 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-xs focus:outline-none"
                />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newChannelInput.trim()) return;
                  void persist(
                    setChannelException(settings, newChannelInput.trim(), newChannelAction),
                  );
                  setNewChannelInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newChannelInput}
                  onChange={(e) => setNewChannelInput(e.target.value)}
                  placeholder="Add channel name or @handle"
                  className="flex-1 px-3 py-2 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-xs focus:outline-none"
                />
                <select
                  value={newChannelAction}
                  onChange={(e) => setNewChannelAction(e.target.value as 'allow' | 'block')}
                  className="px-2 py-2 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-xs"
                >
                  <option value="allow">Allow</option>
                  <option value="block">Block</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-[6px] bg-[var(--ft-fg)] text-[var(--ft-bg)] text-xs font-medium cursor-pointer"
                >
                  Add
                </button>
              </form>
            </div>

            {/* Lists */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-4">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)] mb-2">
                  Allowed Channels ({filteredChannels.allowed.length})
                </div>
                {filteredChannels.allowed.length === 0 ? (
                  <p className="text-xs text-[var(--ft-muted)]">No allowed channels yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {filteredChannels.allowed.map((ch) => (
                      <li
                        key={ch.channelKey}
                        className="flex items-center justify-between text-xs py-1 border-b border-[var(--ft-border)] last:border-none"
                      >
                        <span className="truncate">{ch.channelName}</span>
                        <button
                          type="button"
                          onClick={() =>
                            persist(setChannelException(settings, ch.channelName, 'clear'))
                          }
                          className="text-[var(--ft-muted)] hover:text-[var(--ft-red)] cursor-pointer p-1"
                          aria-label={`Remove ${ch.channelName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-4">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)] mb-2">
                  Blocked Channels ({filteredChannels.blocked.length})
                </div>
                {filteredChannels.blocked.length === 0 ? (
                  <p className="text-xs text-[var(--ft-muted)]">No blocked channels yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {filteredChannels.blocked.map((ch) => (
                      <li
                        key={ch.channelKey}
                        className="flex items-center justify-between text-xs py-1 border-b border-[var(--ft-border)] last:border-none"
                      >
                        <span className="truncate">{ch.channelName}</span>
                        <button
                          type="button"
                          onClick={() =>
                            persist(setChannelException(settings, ch.channelName, 'clear'))
                          }
                          className="text-[var(--ft-muted)] hover:text-[var(--ft-red)] cursor-pointer p-1"
                          aria-label={`Remove ${ch.channelName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-4">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)] mb-2">
                  Allowed Videos ({filteredVideos.allowed.length})
                </div>
                {filteredVideos.allowed.length === 0 ? (
                  <p className="text-xs text-[var(--ft-muted)]">No allowed videos yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {filteredVideos.allowed.map((v) => (
                      <li
                        key={v.videoId}
                        className="flex items-center justify-between text-xs py-1 border-b border-[var(--ft-border)] last:border-none"
                      >
                        <span className="truncate">{v.title || v.videoId}</span>
                        <button
                          type="button"
                          onClick={() =>
                            persist(setVideoException(settings, v.videoId, v.title, 'clear'))
                          }
                          className="text-[var(--ft-muted)] hover:text-[var(--ft-red)] cursor-pointer p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-4">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)] mb-2">
                  Blocked Videos ({filteredVideos.blocked.length})
                </div>
                {filteredVideos.blocked.length === 0 ? (
                  <p className="text-xs text-[var(--ft-muted)]">No blocked videos yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {filteredVideos.blocked.map((v) => (
                      <li
                        key={v.videoId}
                        className="flex items-center justify-between text-xs py-1 border-b border-[var(--ft-border)] last:border-none"
                      >
                        <span className="truncate">{v.title || v.videoId}</span>
                        <button
                          type="button"
                          onClick={() =>
                            persist(setVideoException(settings, v.videoId, v.title, 'clear'))
                          }
                          className="text-[var(--ft-muted)] hover:text-[var(--ft-red)] cursor-pointer p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* APPEARANCE */}
        {section === 'appearance' && (
          <div className="space-y-5">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                INTERFACE & BEHAVIOR
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">Appearance</h1>
            </div>

            <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] divide-y divide-[var(--ft-border)]">
              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
                <div>
                  <div className="text-sm font-medium">Theme</div>
                  <div className="text-xs text-[var(--ft-muted)]">
                    Choose Light, Dark, or follow your operating system.
                  </div>
                </div>
                <SegmentedControl<ThemePreference>
                  value={settings.theme}
                  options={[
                    { value: 'light', label: 'Light' },
                    { value: 'dark', label: 'Dark' },
                    { value: 'system', label: 'System' },
                  ]}
                  onChange={(theme) => persist({ ...settings, theme })}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
                <div>
                  <div className="text-sm font-medium">Default filtering mode</div>
                  <div className="text-xs text-[var(--ft-muted)]">
                    Choose whether blocked cards are hidden or blurred.
                  </div>
                </div>
                <SegmentedControl<FilteringMode>
                  value={settings.filteringMode}
                  options={[
                    { value: 'hide', label: 'Hide' },
                    { value: 'blur', label: 'Blur' },
                  ]}
                  onChange={(filteringMode) => persist({ ...settings, filteringMode })}
                />
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div>
                  <div className="text-sm font-medium">Blur titles in Blur mode</div>
                  <div className="text-xs text-[var(--ft-muted)]">
                    Also obscure video titles in addition to thumbnails.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.blurTitles}
                  onChange={(blurTitles) => persist({ ...settings, blurTitles })}
                  ariaLabel="Blur titles in Blur mode"
                />
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div>
                  <div className="text-sm font-medium">Reduced motion</div>
                  <div className="text-xs text-[var(--ft-muted)]">
                    Minimize UI transitions across FocusTube interfaces.
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.reducedMotion}
                  onChange={(reducedMotion) => persist({ ...settings, reducedMotion })}
                  ariaLabel="Reduced motion"
                />
              </div>
            </div>

            <div className="p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">Local classification cache & feedback</div>
                <div className="text-xs text-[var(--ft-muted)]">
                  Clear cached video predictions, feedback logs, and diagnostics stored in IndexedDB.
                </div>
              </div>
              <div className="flex items-center gap-3">
                {dataClearedNotice && (
                  <span className="font-mono-tech text-[11px] text-[var(--ft-red)]">
                    CLEARED
                  </span>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await clearAllLocalData();
                    setFeedbackList([]);
                    setDataClearedNotice(true);
                    setTimeout(() => setDataClearedNotice(false), 2500);
                  }}
                  className="px-3 py-1.5 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-surface)] text-xs font-medium cursor-pointer hover:border-[var(--ft-red)]"
                >
                  Clear local data
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ABOUT */}
        {section === 'about' && (
          <div className="space-y-5">
            <div>
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                SPECIFICATION & PRIVACY
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">About FocusTube</h1>
            </div>

            <div className="p-5 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] space-y-3 text-xs leading-relaxed text-[var(--ft-muted)]">
              <p className="text-[var(--ft-fg)] font-medium text-sm">
                You decide what deserves your attention. FocusTube helps enforce that decision.
              </p>
              <p>
                FocusTube runs classification locally in your browser. It does not send your
                YouTube browsing history to external servers, require an account, or request
                unrelated permissions.
              </p>
              <div className="pt-3 border-t border-[var(--ft-border)] grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono-tech text-[11px]">
                <div>
                  <div className="text-[var(--ft-muted)]">EXTENSION</div>
                  <div className="text-[var(--ft-fg)] mt-0.5">v{EXTENSION_VERSION}</div>
                </div>
                <div>
                  <div className="text-[var(--ft-muted)]">CLASSIFIER</div>
                  <div className="text-[var(--ft-fg)] mt-0.5">{MODEL_VERSION}</div>
                </div>
                <div>
                  <div className="text-[var(--ft-muted)]">LOCAL FEEDBACK</div>
                  <div className="text-[var(--ft-fg)] mt-0.5">{feedbackList.length} records</div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                void updateSettings({ onboardingCompleted: false }).then(() => {
                  window.open('onboarding.html', '_blank');
                });
              }}
              className="px-4 py-2 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] text-xs font-medium cursor-pointer hover:bg-[var(--ft-surface)]"
            >
              Re-run onboarding
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
