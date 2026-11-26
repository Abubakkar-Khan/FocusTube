import React, { useEffect } from 'react';
import type { ThemePreference } from '../shared/types';

export function useThemeEffect(theme: ThemePreference, reducedMotion: boolean): void {
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
      root.setAttribute('data-theme', resolved);
      root.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
    };

    apply();

    if (theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme, reducedMotion]);
}

export const DotMatrixMark: React.FC<{ active?: boolean }> = ({ active = true }) => (
  <span
    className="inline-grid grid-cols-3 gap-[2px] p-1 border border-[var(--ft-border)] rounded-[4px] bg-[var(--ft-elevated)]"
    aria-hidden="true"
  >
    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
      const isHighlight = idx === 4 && active;
      const isOn = idx === 0 || idx === 2 || idx === 4 || idx === 6 || idx === 8;
      return (
        <span
          key={idx}
          className="w-[3px] h-[3px] rounded-full"
          style={{
            backgroundColor: isHighlight
              ? 'var(--ft-red)'
              : isOn
                ? 'var(--ft-fg)'
                : 'var(--ft-border)',
          }}
        />
      );
    })}
  </span>
);

export const StatusLed: React.FC<{ active: boolean; label?: string }> = ({ active, label }) => (
  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-[0.06em]">
    <span
      className="w-2 h-2 rounded-full"
      style={{
        backgroundColor: active ? 'var(--ft-red)' : 'var(--ft-muted)',
      }}
    />
    {label && <span className="text-[var(--ft-muted)]">{label}</span>}
  </span>
);

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  accentRed?: boolean;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  accentRed = false,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className="ft-transition relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-[4px] border p-[2px]"
    style={{
      borderColor: checked ? (accentRed ? 'var(--ft-red)' : 'var(--ft-fg)') : 'var(--ft-border)',
      backgroundColor: checked
        ? accentRed
          ? 'var(--ft-red)'
          : 'var(--ft-fg)'
        : 'var(--ft-surface)',
    }}
  >
    <span
      className="ft-transition inline-block h-4 w-4 rounded-[2px]"
      style={{
        transform: checked ? 'translateX(20px)' : 'translateX(0px)',
        backgroundColor: checked ? 'var(--ft-bg)' : 'var(--ft-muted)',
      }}
    />
  </button>
);

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<SegmentedOption<T>>;
  onChange: (val: T) => void;
}) {
  return (
    <div
      className="inline-flex rounded-[6px] border border-[var(--ft-border)] bg-[var(--ft-surface)] p-[2px]"
      role="radiogroup"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className="ft-transition font-mono-tech text-[11px] uppercase tracking-[0.05em] px-3 py-1.5 rounded-[4px] cursor-pointer"
            style={{
              backgroundColor: selected ? 'var(--ft-elevated)' : 'transparent',
              color: selected ? 'var(--ft-fg)' : 'var(--ft-muted)',
              border: selected ? '1px solid var(--ft-border)' : '1px solid transparent',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
