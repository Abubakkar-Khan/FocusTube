import React, { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { DotMatrixMark, useThemeEffect } from '../../components/ui';
import { getSettings, toggleBlockedCategory, updateSettings } from '../../shared/storage';
import { CATEGORIES, DEFAULT_SETTINGS } from '../../shared/taxonomy';
import type { CategoryId, FilteringMode, FocusTubeSettings } from '../../shared/types';

export const OnboardingApp: React.FC = () => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [settings, setSettings] = useState<FocusTubeSettings>(DEFAULT_SETTINGS);

  useThemeEffect(settings.theme, settings.reducedMotion);

  useEffect(() => {
    void getSettings().then(setSettings);
  }, []);

  const handleToggleCategory = (id: CategoryId) => {
    setSettings((prev) => toggleBlockedCategory(prev, id));
  };

  const handleSkip = async () => {
    await updateSettings({
      ...settings,
      onboardingCompleted: true,
    });
    window.open('https://www.youtube.com', '_self');
  };

  const handleFinish = async () => {
    await updateSettings({
      ...settings,
      enabled: settings.filteringMode !== 'off',
      onboardingCompleted: true,
    });
    window.open('https://www.youtube.com', '_self');
  };

  return (
    <div className="min-h-screen bg-[var(--ft-bg)] text-[var(--ft-fg)] flex flex-col justify-between p-6 md:p-10">
      {/* Top Bar */}
      <header className="max-w-3xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <DotMatrixMark active />
          <span className="font-semibold text-sm tracking-tight">FocusTube</span>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.06em] text-[var(--ft-muted)]">
            Step 0{step} / 04
          </span>
          {step < 4 && (
            <button
              type="button"
              onClick={handleSkip}
              className="font-mono-tech text-[11px] uppercase tracking-[0.06em] text-[var(--ft-muted)] hover:text-[var(--ft-fg)] cursor-pointer"
            >
              Skip
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl w-full mx-auto my-8">
        {step === 1 && (
          <div className="rounded-[8px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-8 md:p-12">
            <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
              LOCAL-FIRST CONTENT FILTER
            </div>
            <h1 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight">
              Take back your attention.
            </h1>
            <p className="mt-3 text-base text-[var(--ft-muted)] max-w-xl">
              YouTube, on your terms. FocusTube classifies individual videos locally in your
              browser and filters out distractions before they hijack your feed.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="ft-transition inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[var(--ft-fg)] text-[var(--ft-bg)] text-sm font-medium cursor-pointer hover:opacity-90"
              >
                Configure my feed
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="rounded-[8px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--ft-border)]">
              <div>
                <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
                  15-CATEGORY TAXONOMY
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  Choose categories to block
                </h2>
                <p className="text-xs text-[var(--ft-muted)] mt-1">
                  Selected categories will be filtered from your YouTube surfaces. You can change
                  these anytime.
                </p>
              </div>
              <div className="font-mono-tech text-xs px-2.5 py-1 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-surface)]">
                {settings.blockedCategories.length} blocked
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => {
                const blocked = settings.blockedCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleToggleCategory(cat.id)}
                    className="ft-transition text-left p-3 rounded-[6px] border cursor-pointer flex items-start justify-between gap-2"
                    style={{
                      borderColor: blocked ? 'var(--ft-red)' : 'var(--ft-border)',
                      backgroundColor: blocked ? 'var(--ft-surface)' : 'var(--ft-elevated)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-tech text-[11px] text-[var(--ft-muted)]">
                          {cat.code}
                        </span>
                        <span className="text-xs font-medium truncate">{cat.name}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--ft-muted)] line-clamp-2">
                        {cat.examples.join(', ')}
                      </p>
                    </div>
                    <span
                      className="font-mono-tech text-[10px] uppercase px-1.5 py-0.5 rounded-[3px] shrink-0"
                      style={{
                        backgroundColor: blocked ? 'var(--ft-red)' : 'var(--ft-surface)',
                        color: blocked ? '#FFFFFF' : 'var(--ft-muted)',
                      }}
                    >
                      {blocked ? 'Block' : 'Allow'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between pt-4 border-t border-[var(--ft-border)]">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs text-[var(--ft-muted)] hover:text-[var(--ft-fg)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="ft-transition inline-flex items-center gap-2 px-5 py-2 rounded-[6px] bg-[var(--ft-fg)] text-[var(--ft-bg)] text-sm font-medium cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="rounded-[8px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-6 md:p-8">
            <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--ft-muted)]">
              ENFORCEMENT
            </div>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Choose filtering mode</h2>
            <p className="text-xs text-[var(--ft-muted)] mt-1">
              Decide how FocusTube handles videos that match your blocked categories.
            </p>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
              {(
                [
                  {
                    mode: 'hide',
                    title: 'Hide',
                    badge: 'DEFAULT',
                    desc: 'Completely remove blocked videos from your layout without leaving empty gaps.',
                  },
                  {
                    mode: 'blur',
                    title: 'Blur',
                    badge: 'REVIEWABLE',
                    desc: 'Keep card dimensions, obscure thumbnails, show a reason label, and allow reveal.',
                  },
                  {
                    mode: 'off',
                    title: 'Off',
                    badge: 'PAUSED',
                    desc: 'Temporarily disable filtering while keeping your preferences saved.',
                  },
                ] as Array<{ mode: FilteringMode; title: string; badge: string; desc: string }>
              ).map((item) => {
                const selected = settings.filteringMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, filteringMode: item.mode }))}
                    className="ft-transition text-left p-4 rounded-[6px] border cursor-pointer flex flex-col justify-between"
                    style={{
                      borderColor: selected ? 'var(--ft-fg)' : 'var(--ft-border)',
                      backgroundColor: selected ? 'var(--ft-surface)' : 'var(--ft-elevated)',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{item.title}</span>
                        <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--ft-border)] text-[var(--ft-muted)]">
                          {item.badge}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[var(--ft-muted)] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between pt-4 border-t border-[var(--ft-border)]">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-xs text-[var(--ft-muted)] hover:text-[var(--ft-fg)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="ft-transition inline-flex items-center gap-2 px-5 py-2 rounded-[6px] bg-[var(--ft-fg)] text-[var(--ft-bg)] text-sm font-medium cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="rounded-[8px] border border-[var(--ft-border)] bg-[var(--ft-elevated)] p-8 md:p-12">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.08em] px-2.5 py-1 rounded-[4px] border border-[var(--ft-border)] bg-[var(--ft-surface)]">
              <Check className="w-3.5 h-3.5 text-[var(--ft-red)]" />
              SETUP COMPLETE
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight">Your feed. Your rules.</h1>
            <p className="mt-2 text-base text-[var(--ft-muted)] max-w-lg">
              FocusTube is ready to filter your YouTube experience.
            </p>

            <div className="mt-6 flex flex-wrap gap-3 font-mono-tech text-xs text-[var(--ft-muted)]">
              <span className="px-2.5 py-1 rounded-[4px] border border-[var(--ft-border)]">
                MODE: {settings.filteringMode.toUpperCase()}
              </span>
              <span className="px-2.5 py-1 rounded-[4px] border border-[var(--ft-border)]">
                BLOCKED: {settings.blockedCategories.length} / 15 CATEGORIES
              </span>
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={handleFinish}
                className="ft-transition inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[var(--ft-fg)] text-[var(--ft-bg)] text-sm font-medium cursor-pointer hover:opacity-90"
              >
                Open YouTube
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Progress Bar Footer */}
      <footer className="max-w-3xl w-full mx-auto flex items-center gap-2">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-1 flex-1 rounded-full ft-transition"
            style={{
              backgroundColor: idx <= step ? 'var(--ft-fg)' : 'var(--ft-border)',
            }}
          />
        ))}
      </footer>
    </div>
  );
};
