import React, { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import {
  DotMatrixMark,
  SegmentedControl,
  StatusLed,
  ToggleSwitch,
  useThemeEffect,
} from '../../components/ui';
import {
  getSessionStats,
  getSettings,
  onSettingsChanged,
  updateSettings,
} from '../../shared/storage';
import { DEFAULT_SETTINGS, EXTENSION_VERSION } from '../../shared/taxonomy';
import type { FilteringMode, FocusTubeSettings, SessionStats } from '../../shared/types';

export const PopupApp: React.FC = () => {
  const [settings, setSettings] = useState<FocusTubeSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<SessionStats>({
    videosScanned: 0,
    videosFiltered: 0,
    sessionStartedAt: Date.now(),
    lastUpdatedAt: Date.now(),
  });

  useThemeEffect(settings.theme, settings.reducedMotion);

  useEffect(() => {
    void getSettings().then(setSettings);
    void getSessionStats().then(setStats);
    return onSettingsChanged(setSettings);
  }, []);

  const isActive = settings.enabled && settings.filteringMode !== 'off';

  const openOptions = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      void chrome.runtime.openOptionsPage();
    } else {
      window.open('options.html', '_blank');
    }
  };

  const handleToggleEnabled = async (next: boolean) => {
    const updated = await updateSettings({ enabled: next });
    setSettings(updated);
  };

  const handleToggleShorts = async (next: boolean) => {
    const updated = await updateSettings((prev) => ({
      ...prev,
      contentFilters: { ...prev.contentFilters, shorts: next },
    }));
    setSettings(updated);
  };

  const handleToggleClickbait = async (next: boolean) => {
    const updated = await updateSettings((prev) => ({
      ...prev,
      contentFilters: { ...prev.contentFilters, clickbait: next },
    }));
    setSettings(updated);
  };

  const handleModeChange = async (mode: FilteringMode) => {
    const updated = await updateSettings({ filteringMode: mode, enabled: mode !== 'off' });
    setSettings(updated);
  };

  return (
    <div className="w-[360px] min-h-[560px] flex flex-col justify-between bg-[var(--ft-bg)] text-[var(--ft-fg)] p-4 select-none">
      {/* Header */}
      <div>
        <header className="flex items-center justify-between pb-3 border-b border-[var(--ft-border)]">
          <div className="flex items-center gap-2.5">
            <DotMatrixMark active={isActive} />
            <div>
              <div className="text-sm font-semibold tracking-tight leading-none">FocusTube</div>
              <div className="mt-1">
                <StatusLed active={isActive} label={isActive ? 'SYS ACTIVE' : 'SYS PAUSED'} />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openOptions}
            aria-label="Open settings"
            title="Open settings dashboard"
            className="ft-transition p-2 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] hover:bg-[var(--ft-surface)] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </header>

        {/* Main Status */}
        <section className="mt-4 p-4 rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)]">
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
            Status Monitor
          </div>
          <h1 className="mt-1 text-base font-semibold tracking-tight">
            {isActive ? 'YOUR FEED IS UNDER CONTROL' : 'FILTERING IS PAUSED'}
          </h1>

          <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-[var(--ft-border)]">
            <div>
              <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">State</div>
              <div
                className="mt-0.5 font-mono-tech text-sm font-semibold"
                style={{ color: isActive ? 'var(--ft-red)' : 'var(--ft-muted)' }}
              >
                {isActive ? 'ON' : 'OFF'}
              </div>
            </div>
            <div>
              <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">Blocked</div>
              <div className="mt-0.5 font-mono-tech text-sm font-semibold">
                {settings.blockedCategories.length} / 15
              </div>
            </div>
            <div>
              <div className="font-mono-tech text-[10px] uppercase text-[var(--ft-muted)]">Filtered</div>
              <div className="mt-0.5 font-mono-tech text-sm font-semibold">
                {stats.videosFiltered}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Controls */}
        <section className="mt-4 space-y-2">
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.08em] text-[var(--ft-muted)] px-0.5">
            Quick Controls
          </div>

          <div className="rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] divide-y divide-[var(--ft-border)]">
            <div className="flex items-center justify-between px-3 py-2.5">
              <div>
                <div className="text-xs font-medium">Content filtering</div>
                <div className="text-[11px] text-[var(--ft-muted)]">Enforce category rules</div>
              </div>
              <ToggleSwitch
                checked={settings.enabled}
                onChange={handleToggleEnabled}
                ariaLabel="Toggle content filtering"
                accentRed
              />
            </div>

            <div className="flex items-center justify-between px-3 py-2.5">
              <div>
                <div className="text-xs font-medium">YouTube Shorts</div>
                <div className="text-[11px] text-[var(--ft-muted)]">Filter vertical Shorts feeds</div>
              </div>
              <ToggleSwitch
                checked={settings.contentFilters.shorts}
                onChange={handleToggleShorts}
                ariaLabel="Toggle Shorts filtering"
              />
            </div>

            <div className="flex items-center justify-between px-3 py-2.5">
              <div>
                <div className="text-xs font-medium">Clickbait detection</div>
                <div className="text-[11px] text-[var(--ft-muted)]">Sensationalized headlines</div>
              </div>
              <ToggleSwitch
                checked={settings.contentFilters.clickbait}
                onChange={handleToggleClickbait}
                ariaLabel="Toggle clickbait filtering"
              />
            </div>

            <div className="flex items-center justify-between px-3 py-2.5">
              <div className="text-xs font-medium">Filter mode</div>
              <SegmentedControl<FilteringMode>
                value={settings.filteringMode}
                options={[
                  { value: 'hide', label: 'Hide' },
                  { value: 'blur', label: 'Blur' },
                  { value: 'off', label: 'Off' },
                ]}
                onChange={handleModeChange}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-4 pt-3 border-t border-[var(--ft-border)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openOptions}
            className="ft-transition px-3 py-1.5 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] hover:bg-[var(--ft-surface)] text-xs font-medium cursor-pointer"
          >
            Open settings
          </button>
          <button
            type="button"
            onClick={() => handleToggleEnabled(!settings.enabled)}
            className="ft-transition px-3 py-1.5 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-surface)] hover:bg-[var(--ft-elevated)] text-xs font-medium cursor-pointer"
          >
            {settings.enabled ? 'Pause' : 'Resume'}
          </button>
        </div>

        <span className="font-mono-tech text-[10px] text-[var(--ft-muted)]">
          v{EXTENSION_VERSION}
        </span>
      </footer>
    </div>
  );
};
