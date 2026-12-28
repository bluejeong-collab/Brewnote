import React, { useEffect, useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import type { DesignEditionId } from '../types';

export interface EditionCtaButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  /** Optional trailing symbol override (e.g. 'II' when paused, '↺' for reset, '+' for add) */
  trailingSymbol?: string;
  /** Active/running state for pulse or LED feedback */
  activePulse?: boolean;
  children: React.ReactNode;
}

/**
 * Renders each of the 5 commercial design editions' authentic cta.gallery button composition:
 * - lumina: Rotating Iridescent Prism Halo Rim + Pure Luminous Pill Interior
 * - atelier: Detached Split-Arrow Capsule (Dark Espresso Pill + Separate Circular Terracotta Badge)
 * - chrono: Machined Anodized Bevel Switch with Physical Lip & Shimmer Sweep
 * - kinetic: Swiss Architectural Ultramarine Block with Hard Offset Shadow & Acid-Matcha Tag
 * - puck: Tactile 3D Bevel Neumorphic Puck with Orange LED Indicator Dot
 * - broth: Smoked Glass Liquid Gradient Pill with Warm Specular Rim
 */
export const EditionCtaButton: React.FC<EditionCtaButtonProps> = ({
  size = 'md',
  fullWidth = false,
  trailingSymbol = '→',
  activePulse = false,
  className = '',
  disabled,
  children,
  ...rest
}) => {
  const { state } = useBrew();
  const edition: DesignEditionId = state.designEdition || 'lumina';
  const isPureEdition = state.accent === 'edition' && !state.campingMode && !state.christmasMode;

  const padBySize = {
    sm: 'px-3.5 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm sm:text-[15px]'
  }[size];

  // Fallback when user explicitly overrides with Camping, Christmas, or Custom Accent Preset
  if (!isPureEdition) {
    return (
      <button
        type="button"
        disabled={disabled}
        className={`bn-btn-accent font-bold ${padBySize} ${fullWidth ? 'w-full' : ''} disabled:opacity-45 ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  }

  // 1. LUMINA IRIDESCENCE — Iridescent Halo Rim + Luminous Crystal Pill Interior
  if (edition === 'lumina') {
    const innerPad = {
      sm: 'px-3.5 py-1.5 text-xs',
      md: 'px-4.5 py-2 text-sm',
      lg: 'px-6 py-2.5 text-sm sm:text-[15px]'
    }[size];
    return (
      <button
        type="button"
        disabled={disabled}
        className={`bn-lumina-halo-cta group relative inline-flex items-center justify-center rounded-full p-[1.75px] transition-transform active:scale-[0.985] cursor-pointer disabled:opacity-45 ${
          fullWidth ? 'w-full' : ''
        } ${className}`}
        {...rest}
      >
        <span
          className={`bn-lumina-halo-inner w-full flex-1 inline-flex items-center justify-center gap-2 rounded-full font-extrabold tracking-tight transition-colors ${innerPad}`}
        >
          {children}
        </span>
      </button>
    );
  }

  // 2. ATELIER ROASTERY — Detached Split-Arrow Editorial Capsule ([DARK PILL] (→))
  if (edition === 'atelier') {
    const circleSize = size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-10 h-10 text-sm' : 'w-9 h-9 text-xs';
    const pillPad = {
      sm: 'px-3.5 py-1.5 text-xs',
      md: 'px-4.5 py-2.5 text-xs sm:text-[13px]',
      lg: 'px-5 py-2.5 text-xs sm:text-sm'
    }[size];
    return (
      <button
        type="button"
        disabled={disabled}
        className={`group inline-flex items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer transition-transform active:scale-[0.985] disabled:opacity-45 ${
          fullWidth ? 'w-full' : ''
        } ${className}`}
        {...rest}
      >
        <span
          className={`bn-atelier-pill flex-1 inline-flex items-center justify-center gap-2 rounded-full font-bold tracking-[0.04em] uppercase transition-colors ${pillPad}`}
        >
          {children}
        </span>
        <span
          aria-hidden="true"
          className={`bn-atelier-arrow ${circleSize} rounded-full inline-flex items-center justify-center font-extrabold shrink-0 transition-transform duration-200 group-hover:translate-x-0.5`}
        >
          {trailingSymbol}
        </span>
      </button>
    );
  }

  // 3A. SOFT PUCK — Tactile 3D Bevel Puck + Orange LED Indicator Dot
  if (edition === 'puck') {
    return (
      <button
        type="button"
        disabled={disabled}
        className={`bn-puck-cta group inline-flex items-center justify-center gap-2.5 rounded-2xl font-extrabold tracking-tight cursor-pointer transition-all disabled:opacity-45 ${padBySize} ${
          fullWidth ? 'w-full' : ''
        } ${className}`}
        {...rest}
      >
        <span
          aria-hidden="true"
          className="relative inline-flex items-center justify-center w-2.5 h-2.5 rounded-full shrink-0"
        >
          {activePulse && (
            <span
              className="absolute inset-0 rounded-full animate-ping"
              style={{ background: 'var(--bn-puck-led, #ff6a2b)', opacity: 0.55 }}
            />
          )}
          <span
            className="w-2 h-2 rounded-full"
            style={{
              background: 'var(--bn-puck-led, #ff6a2b)',
              boxShadow: '0 0 8px var(--bn-puck-led, #ff6a2b)'
            }}
          />
        </span>
        <span className="inline-flex items-center gap-1.5">{children}</span>
      </button>
    );
  }

  // 3B. SMOKED BROTH — Smoked Glass Coffee Liquid Gradient Pill
  if (edition === 'broth') {
    return (
      <button
        type="button"
        disabled={disabled}
        className={`bn-broth-cta group inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold tracking-tight cursor-pointer transition-all disabled:opacity-45 ${padBySize} ${
          fullWidth ? 'w-full' : ''
        } ${className}`}
        {...rest}
      >
        {activePulse && (
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full shrink-0 animate-pulse"
            style={{ background: '#ffffff', boxShadow: '0 0 8px #ffffff' }}
          />
        )}
        <span className="inline-flex items-center gap-1.5">{children}</span>
      </button>
    );
  }

  // 4. CHRONO INSTRUMENT — Machined Bevel Hardware Trigger Switch
  if (edition === 'chrono') {
    return (
      <button
        type="button"
        disabled={disabled}
        className={`bn-chrono-cta group relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-[9px] font-extrabold tracking-[0.04em] cursor-pointer transition-all active:translate-y-[1.5px] disabled:opacity-45 ${padBySize} ${
          fullWidth ? 'w-full' : ''
        } ${className}`}
        {...rest}
      >
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${activePulse ? 'animate-ping' : ''}`}
          style={{ background: '#ffffff', boxShadow: '0 0 6px #ffffff' }}
        />
        <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
      </button>
    );
  }

  // 5. KINETIC COFFEE LAB — Swiss Architectural Offset Block + Acid-Matcha Tag
  return (
    <button
      type="button"
      disabled={disabled}
      className={`bn-kinetic-cta group inline-flex items-center justify-between gap-2.5 rounded-[4px] font-black tracking-tight cursor-pointer transition-all disabled:opacity-45 ${padBySize} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      <span className="inline-flex items-center gap-1.5 mx-auto">{children}</span>
      <span
        aria-hidden="true"
        className="px-1.5 py-0.5 rounded-[2px] text-[11px] font-mono font-black leading-none shrink-0 transition-transform group-hover:translate-x-0.5"
        style={{ background: '#b8f33b', color: '#0a0c10' }}
      >
        {trailingSymbol}
      </span>
    </button>
  );
};

/** Minimalist Editorial Pour-Over Dripper & Glass Carafe Vector Illustration (Proposal A & B) */
export const DripperCarafeSvg: React.FC<{ className?: string; strokeColor?: string; accentColor?: string }> = ({
  className = 'w-12 h-14',
  strokeColor = 'currentColor',
  accentColor = 'var(--bn-accent)'
}) => (
  <svg viewBox="0 0 56 68" fill="none" className={className} aria-hidden="true">
    {/* Steam wisps */}
    <path
      d="M24 9c0-2.5 2.5-3.5 2.5-6M31 10c0-2.2 2-3.2 2-5.5"
      stroke={accentColor}
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.7"
    />
    {/* Conical ribbed dripper */}
    <path
      d="M14 14h28l-8.5 17h-11L14 14Z"
      stroke={strokeColor}
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    <path d="M19 14l4.5 17M37 14l-4.5 17M28 14v17" stroke={strokeColor} strokeWidth="0.9" opacity="0.45" />
    {/* Dripper base plate & handle */}
    <path d="M17 31h22" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M40 17h3.5a2.5 2.5 0 0 1 0 5H38" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" />
    {/* Falling coffee drop */}
    <circle cx="28" cy="36" r="1.4" fill={accentColor} />
    {/* Glass carafe server */}
    <path
      d="M21 40h14l4.5 15.5A5.5 5.5 0 0 1 34.2 62H21.8a5.5 5.5 0 0 1-5.3-6.5L21 40Z"
      stroke={strokeColor}
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    {/* Extracted coffee level inside server */}
    <path
      d="M18.2 53.5c3.5-1.4 6.5 1.2 9.8 0s6.2-1.2 9.8 0l1.2 3.2A4.2 4.2 0 0 1 35 61H21a4.2 4.2 0 0 1-4-4.3l1.2-3.2Z"
      fill={accentColor}
      fillOpacity="0.24"
    />
    {/* Carafe handle */}
    <path d="M36.5 43.5h3.5a3.5 3.5 0 0 1 3.5 3.5v4a3.5 3.5 0 0 1-3.5 3.5h-1.2" stroke={strokeColor} strokeWidth="1.2" />
  </svg>
);

/** React 19 Rolling Counter Clock (ported from kids-time-manager brothTimer.js) */
export const RollingClock: React.FC<{ value: string; className?: string }> = ({ value, className = '' }) => {
  const prevRef = useRef<string>(value);
  const [exiting, setExiting] = useState<Array<{ idx: number; ch: string; seq: number }>>([]);
  const seqRef = useRef(0);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === value) return;
    prevRef.current = value;

    if (prev.length !== value.length) {
      setExiting([]);
      return;
    }

    const nextSeq = ++seqRef.current;
    const changed: Array<{ idx: number; ch: string; seq: number }> = [];
    for (let i = 0; i < value.length; i++) {
      if (value[i] !== prev[i] && value[i] !== ':' && value[i] !== '+') {
        changed.push({ idx: i, ch: prev[i], seq: nextSeq });
      }
    }
    if (changed.length === 0) return;

    setExiting((cur) => [...cur.filter((x) => !changed.some((c) => c.idx === x.idx)), ...changed]);
    const t = window.setTimeout(() => {
      setExiting((cur) => cur.filter((x) => x.seq !== nextSeq));
    }, 240);
    return () => window.clearTimeout(t);
  }, [value]);

  const chars = [...value];
  return (
    <span className={`broth-clock-row ${className}`} aria-label={value}>
      {chars.map((ch, idx) => {
        if (ch === ':' || ch === '+') {
          return (
            <span key={`sep-${idx}`} style={{ margin: '0 1px', opacity: 0.88 }}>
              {ch}
            </span>
          );
        }
        const exitChar = exiting.find((x) => x.idx === idx);
        return (
          <span key={`slot-${idx}`} className="broth-digit-slot">
            {exitChar && (
              <span key={`out-${exitChar.seq}-${exitChar.ch}`} className="broth-digit-out" aria-hidden="true">
                {exitChar.ch}
              </span>
            )}
            <span key={`in-${ch}`} className={exitChar ? 'broth-digit-in' : undefined}>
              {ch}
            </span>
          </span>
        );
      })}
    </span>
  );
};

/**
 * landingfolio.com + styles.refero.design Commercial Masthead Hero Strip for BrewTab
 * Gives each of the 5 editions an unmistakable flagship web-app editorial/telemetry identity.
 */
export const EditionMasthead: React.FC<{
  beanName: string;
  roastLevel?: string;
  equipmentName: string;
  grinderSummary: string;
  doseG: number;
  totalOut: number;
  unit: string;
  tempC: number;
  ratio: number;
  isIced: boolean;
  onQuickJumpTimer: () => void;
  isOnTimerStep: boolean;
}> = ({
  beanName,
  roastLevel,
  equipmentName,
  grinderSummary,
  doseG,
  totalOut,
  unit,
  tempC,
  ratio,
  isIced,
  onQuickJumpTimer,
  isOnTimerStep
}) => {
  const { state } = useBrew();
  const edition: DesignEditionId = state.designEdition || 'lumina';

  if (edition === 'atelier') {
    return (
      <div className="bn-card px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-mono uppercase tracking-[0.22em]" style={{ color: 'var(--bn-accent)' }}>
            ATELIER ROASTERY · SPECIALTY EXTRACTION JOURNAL
          </div>
          <div className="bn-serif text-xl sm:text-2xl font-bold text-[var(--bn-ink)] leading-snug mt-0.5 truncate">
            {beanName} <span className="italic font-normal opacity-80">— {equipmentName}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 tabular">
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border"
            style={{ borderColor: 'var(--bn-border-strong)', color: 'var(--bn-ink)', background: 'var(--bn-surface)' }}
          >
            {doseG}g : {totalOut}{unit} · {tempC}°C
          </span>
          {!isOnTimerStep && (
            <button
              type="button"
              onClick={onQuickJumpTimer}
              className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition"
              style={{ background: 'var(--bn-ink)', color: 'var(--bn-bg)' }}
            >
              바로 추출 ↗
            </button>
          )}
        </div>
      </div>
    );
  }

  if (edition === 'kinetic') {
    return (
      <div className="bn-card !p-0 overflow-hidden">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className="px-1.5 py-0.5 text-[10px] font-mono font-black uppercase"
                style={{ background: '#b8f33b', color: '#0a0c10' }}
              >
                SPEC // {isIced ? 'ICE' : 'HOT'}
              </span>
              <span className="text-[11px] font-mono font-bold text-[var(--bn-muted)] truncate">
                {roastLevel || 'SPECIALTY'} · {grinderSummary}
              </span>
            </div>
            <div className="text-base sm:text-lg font-black tracking-tight uppercase text-[var(--bn-ink)] truncate mt-0.5">
              {beanName} // {equipmentName}
            </div>
          </div>
          {!isOnTimerStep && (
            <button
              type="button"
              onClick={onQuickJumpTimer}
              className="px-2.5 py-1 text-xs font-mono font-black uppercase border cursor-pointer shrink-0"
              style={{
                background: 'var(--bn-accent)',
                color: '#ffffff',
                borderColor: 'var(--bn-border-strong)',
                boxShadow: '2px 2px 0 var(--bn-border-strong)'
              }}
            >
              06 TIMER →
            </button>
          )}
        </div>
      </div>
    );
  }

  if (edition === 'chrono') {
    return (
      <div className="bn-card px-3.5 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[10.5px] font-mono tracking-[0.16em]" style={{ color: 'var(--bn-accent)' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--bn-sage)', boxShadow: '0 0 6px var(--bn-sage)' }} />
            <span>CONSOLE READY // 1:{ratio} · {tempC}°C</span>
          </div>
          <div className="text-sm sm:text-base font-bold text-[var(--bn-ink)] truncate mt-0.5">
            {beanName} · <span className="text-[var(--bn-muted)] font-normal">{equipmentName} ({grinderSummary})</span>
          </div>
        </div>
        {!isOnTimerStep && (
          <button
            type="button"
            onClick={onQuickJumpTimer}
            className="bn-btn-ghost px-3 py-1.5 text-xs font-mono font-bold shrink-0"
            style={{ color: 'var(--bn-accent)', borderColor: 'var(--bn-accent-border)' }}
          >
            CH-06 ↗
          </button>
        )}
      </div>
    );
  }

  if (edition === 'puck') {
    return (
      <div className="bn-card px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--bn-muted)]">
            <span
              className="w-2 h-2 rounded-full"
              style={{
                background: 'var(--bn-puck-led, #ff6a2b)',
                boxShadow: '0 0 7px var(--bn-puck-led, #ff6a2b)'
              }}
            />
            <span>SOFT PUCK · {roastLevel || 'PRECISION'}</span>
          </div>
          <div className="text-base sm:text-lg font-extrabold text-[var(--bn-ink)] truncate mt-0.5">{beanName}</div>
          <div className="text-xs text-[var(--bn-muted)] truncate tabular">
            {equipmentName} · {doseG}g → {totalOut}{unit} ({tempC}°C) · {grinderSummary}
          </div>
        </div>
        {!isOnTimerStep && (
          <button
            type="button"
            onClick={onQuickJumpTimer}
            className="bn-pill px-3.5 py-1.5 text-xs font-bold shrink-0"
            style={{ color: 'var(--bn-ink)' }}
          >
            06 타이머 →
          </button>
        )}
      </div>
    );
  }

  if (edition === 'broth') {
    return (
      <div className="bn-card px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold tracking-wide"
            style={{ background: 'var(--liq-soft)', color: 'var(--bn-accent)' }}
          >
            <span>SMOKED BROTH</span>
            {roastLevel && <span>· {roastLevel}</span>}
          </div>
          <div className="text-base sm:text-lg font-extrabold text-[var(--bn-ink)] truncate mt-1">{beanName}</div>
          <div className="text-xs text-[var(--bn-muted)] truncate tabular">
            {equipmentName} · {doseG}g → {totalOut}{unit} ({tempC}°C) · {grinderSummary}
          </div>
        </div>
        {!isOnTimerStep && (
          <button
            type="button"
            onClick={onQuickJumpTimer}
            className="bn-pill px-3.5 py-1.5 text-xs font-bold shrink-0"
            style={{ color: 'var(--bn-accent)', borderColor: 'var(--bn-accent-border)' }}
          >
            브로스 타이머 →
          </button>
        )}
      </div>
    );
  }

  // LUMINA IRIDESCENCE (DEFAULT)
  return (
    <div className="bn-card bn-tilt-card px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold tracking-wider uppercase"
            style={{
              background: 'linear-gradient(135deg, rgba(79,70,229,0.15), rgba(236,72,153,0.16))',
              color: 'var(--bn-accent)'
            }}
          >
            ✦ SPATIAL BREW STUDIO
          </span>
          <span className="text-xs font-semibold text-[var(--bn-muted)] tabular">
            {doseG}g → {totalOut}{unit} · 1:{ratio} · {tempC}°C
          </span>
        </div>
        <div className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--bn-ink)] truncate mt-1">
          {beanName} <span className="text-xs sm:text-sm font-semibold text-[var(--bn-muted)]">· {equipmentName}</span>
        </div>
      </div>
      {!isOnTimerStep && (
        <button
          type="button"
          onClick={onQuickJumpTimer}
          className="bn-pill px-3.5 py-1.5 text-xs font-extrabold shrink-0"
          style={{ color: 'var(--bn-accent)', borderColor: 'var(--bn-accent-border)' }}
        >
          06 프리즘 타이머 →
        </button>
      )}
    </div>
  );
};
