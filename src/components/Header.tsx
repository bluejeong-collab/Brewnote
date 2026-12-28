import React, { useEffect, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { IconBell, IconBellOff, IconCloud, IconDroplet, IconRefresh, IconTent, IconTree } from './Icons';
import type { DesignEditionId, SimMode, TabId } from '../types';

const NAV_TABS_BY_EDITION: Record<DesignEditionId, Array<{ id: TabId; label: string; code: string }>> = {
  lumina: [
    { id: 'brew', label: '브루잉 가이드', code: '01' },
    { id: 'recipes', label: '레시피', code: '02' },
    { id: 'gear', label: '원두·장비', code: '03' },
    { id: 'logs', label: '기록', code: '04' },
    { id: 'settings', label: '설정', code: '05' }
  ],
  atelier: [
    { id: 'brew', label: '브루잉', code: 'I' },
    { id: 'recipes', label: '레시피', code: 'II' },
    { id: 'gear', label: '원두장', code: 'III' },
    { id: 'logs', label: '아카이브', code: 'IV' },
    { id: 'settings', label: '아틀리에 설정', code: 'V' }
  ],
  chrono: [
    { id: 'brew', label: '추출', code: '01' },
    { id: 'recipes', label: '레시피', code: '02' },
    { id: 'gear', label: '장비', code: '03' },
    { id: 'logs', label: '로그', code: '04' },
    { id: 'settings', label: '시스템', code: '05' }
  ],
  kinetic: [
    { id: 'brew', label: '브루잉', code: '01' },
    { id: 'recipes', label: '레시피', code: '02' },
    { id: 'gear', label: '원두·장비', code: '03' },
    { id: 'logs', label: '기록', code: '04' },
    { id: 'settings', label: '설정', code: '05' }
  ],
  puck: [
    { id: 'brew', label: '브루잉', code: '01' },
    { id: 'recipes', label: '레시피', code: '02' },
    { id: 'gear', label: '원두·장비', code: '03' },
    { id: 'logs', label: '기록', code: '04' },
    { id: 'settings', label: '설정', code: '05' }
  ],
  broth: [
    { id: 'brew', label: '브루잉', code: '01' },
    { id: 'recipes', label: '레시피', code: '02' },
    { id: 'gear', label: '원두·장비', code: '03' },
    { id: 'logs', label: '기록', code: '04' },
    { id: 'settings', label: '설정', code: '05' }
  ]
};

const SIM_MODES: Array<{ id: SimMode; label: string }> = [
  { id: 'wide', label: '와이드' },
  { id: 'unfolded', label: '펼침 820px (2단계)' },
  { id: 'folded', label: '접힘 396px (1단계)' }
];

export const FoldPreviewBar: React.FC = () => {
  const { state, setSimMode } = useBrew();
  return (
    <div
      className="bn-fold-preview-bar items-center justify-between px-4 py-2 border-b text-xs"
      style={{ background: 'var(--bn-bg)', borderColor: 'var(--bn-border)' }}
    >
      <div className="flex items-center gap-2 text-[var(--bn-muted)]">
        <span className="inline-block w-2 h-2 rounded-full" style={{ background: 'var(--bn-accent)' }} />
        <span className="font-semibold text-[var(--bn-ink)]">갤럭시 Z 폴드8 프리뷰</span>
        <span className="opacity-75">· 펼침(2단 레이아웃) / 접힘(커버 1단 레이아웃)</span>
      </div>
      <div className="flex items-center gap-1.5">
        {SIM_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSimMode(m.id)}
            className={`px-3 py-1 text-xs font-medium ${state.simMode === m.id ? 'bn-btn-accent' : 'bn-pill'}`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export const Header: React.FC = () => {
  const {
    state,
    activeBean,
    activeDripper,
    activeMachine,
    setTab,
    toggleSound,
    toggleCampingMode,
    gistConnected,
    syncStatus,
    lastSyncAt,
    syncWithGist
  } = useBrew();

  const isHoliday = Boolean(state.christmasMode) && !state.campingMode;
  const edition: DesignEditionId = state.designEdition || 'lumina';
  const isPureEdition = state.accent === 'edition' && !state.campingMode && !isHoliday;
  const tabs = NAV_TABS_BY_EDITION[edition];
  const s = state.session;
  const totalOut = Math.round(s.doseG * s.ratio);
  const [isHiddenOnScroll, setIsHiddenOnScroll] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vp = document.querySelector('.bn-viewport') as HTMLElement | null;
    let rafId: number | null = null;

    const checkScroll = () => {
      rafId = null;
      let top = window.scrollY || document.documentElement.scrollTop || 0;
      if (vp) {
        const oy = window.getComputedStyle(vp).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && vp.scrollHeight > vp.clientHeight + 2) {
          top = vp.scrollTop;
        }
      }
      const shouldHide = top > 10;
      setIsHiddenOnScroll((prev) => (prev === shouldHide ? prev : shouldHide));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(checkScroll);
      }
    };

    checkScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    vp?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      vp?.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [state.simMode, state.tab, state.brewStep]);

  const headerScrollClass = `bn-auto-hide-header ${isHiddenOnScroll ? 'is-hidden' : ''}`;

  const syncTitle =
    syncStatus === 'syncing'
      ? '클라우드 동기화 진행 중...'
      : lastSyncAt
        ? `클라우드 동기화 (마지막: ${new Date(lastSyncAt).toLocaleString('ko-KR')})`
        : '클라우드 지금 동기화 (스마트 병합)';

  const utilityControls = (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={toggleSound}
        title={state.soundOn ? '타이머 알림음 켜짐' : '타이머 알림음 꺼짐'}
        aria-label="타이머 알림음 전환"
        className="bn-btn-ghost w-8 h-8 !p-0 text-xs"
      >
        {state.soundOn ? <IconBell size={14} /> : <IconBellOff size={14} />}
      </button>
      {gistConnected && (
        <button
          type="button"
          disabled={syncStatus === 'syncing'}
          onClick={() => void syncWithGist('smart')}
          title={syncTitle}
          className="bn-btn-ghost px-2.5 h-8 text-xs"
          style={{
            borderColor:
              syncStatus === 'error'
                ? 'var(--bn-warn)'
                : syncStatus === 'ok'
                  ? 'rgba(60, 201, 130, 0.45)'
                  : undefined,
            color:
              syncStatus === 'error'
                ? 'var(--bn-warn)'
                : syncStatus === 'ok'
                  ? 'var(--bn-sage)'
                  : undefined
          }}
        >
          {syncStatus === 'syncing' ? <IconRefresh size={13} className="animate-spin" /> : <IconCloud size={14} />}
          <span className="hidden sm:inline">
            {syncStatus === 'syncing' ? '동기화…' : syncStatus === 'error' ? '오류' : '동기화'}
          </span>
        </button>
      )}
      <button
        type="button"
        onClick={toggleCampingMode}
        title="캠핑 모드 ON/OFF (자연 녹색 테마 & 캠핑 장비)"
        className={`px-2.5 h-8 text-xs ${state.campingMode ? 'bn-btn-accent' : 'bn-btn-ghost'}`}
      >
        <IconTent size={13} />
        <span>{state.campingMode ? '캠핑 ON' : '캠핑'}</span>
      </button>
    </div>
  );

  // =========================================================================
  // EDITION A: ATELIER ROASTERY — Centered Floating Linen Capsule over 0.5px Rule
  // =========================================================================
  if (edition === 'atelier') {
    return (
      <header
        className={`sticky top-0 z-30 border-b ${headerScrollClass}`}
        style={{
          background: 'var(--bn-header-bg)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          borderColor: 'var(--bn-header-border)'
        }}
      >
        <div className="px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          {/* Left quiet editorial volume mark on desktop, brand on mobile */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setTab('brew')}
              className="bn-top-mobile-brand flex items-baseline gap-2 cursor-pointer"
            >
              <span className="bn-brand-wordmark text-xl font-bold italic" style={{ color: 'var(--bn-ink)' }}>
                Brewnote
              </span>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: 'var(--bn-muted)' }}>
                N°0{state.brewStep}
              </span>
            </button>
            <div className="bn-top-nav items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[var(--bn-muted)]">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--bn-accent)' }} />
              <span>EDITION N°0{state.brewStep}</span>
            </div>
          </div>

          {/* Proposal A Signature: Centered Floating Linen Capsule containing Brand + Links */}
          <nav
            className="bn-top-nav items-center gap-1 px-3 py-1.5 rounded-full border"
            style={{
              background: 'var(--bn-surface)',
              borderColor: 'var(--bn-border-strong)',
              boxShadow: '0 10px 26px -14px rgba(28, 24, 21, 0.22)'
            }}
          >
            <button
              type="button"
              onClick={() => setTab('brew')}
              className="bn-brand-wordmark pr-3 mr-1 border-r text-[17px] font-bold tracking-[0.04em] cursor-pointer"
              style={{ color: 'var(--bn-ink)', borderColor: 'var(--bn-border)' }}
            >
              BREWNOTE
            </button>
            {tabs.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="px-3 py-1 rounded-full text-xs font-bold tracking-[0.03em] transition cursor-pointer whitespace-nowrap"
                  style={{
                    background: active ? 'var(--bn-ink)' : 'transparent',
                    color: active ? 'var(--bn-bg)' : 'var(--bn-muted)'
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          {utilityControls}
        </div>
      </header>
    );
  }

  // =========================================================================
  // EDITION C-1: KINETIC COFFEE LAB — Exposed 2px Swiss Architectural Top Rail
  // =========================================================================
  if (edition === 'kinetic') {
    return (
      <header
        className={`sticky top-0 z-30 border-b-2 ${headerScrollClass}`}
        style={{
          background: 'var(--bn-header-bg)',
          borderColor: 'var(--bn-border-strong)'
        }}
      >
        <div className="px-3 sm:px-5 h-13 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTab('brew')}
            className="flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <span
              className="px-1.5 py-0.5 text-[11px] font-black font-mono leading-none border"
              style={{
                background: '#0a0c10',
                color: '#b8f33b',
                borderColor: 'var(--bn-border-strong)'
              }}
            >
              BN/08
            </span>
            <span className="font-black text-sm tracking-tight uppercase" style={{ color: 'var(--bn-ink)' }}>
              BREWNOTE <span className="hidden sm:inline opacity-65">// KINETIC LAB</span>
            </span>
          </button>

          <nav className="bn-top-nav items-center gap-1">
            {tabs.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="px-3 py-1 text-xs font-black tracking-tight uppercase border transition cursor-pointer whitespace-nowrap"
                  style={{
                    borderRadius: '3px',
                    borderColor: active ? 'var(--bn-border-strong)' : 'transparent',
                    background: active ? 'var(--bn-accent)' : 'transparent',
                    color: active ? '#ffffff' : 'var(--bn-muted)',
                    boxShadow: active ? '2px 2px 0 var(--bn-border-strong)' : undefined
                  }}
                >
                  <span className="font-mono mr-1 opacity-80">{t.code}</span>
                  {t.label}
                </button>
              );
            })}
          </nav>

          {utilityControls}
        </div>
      </header>
    );
  }

  // =========================================================================
  // EDITION B-1: CHRONO INSTRUMENT — Machined Anodized Telemetry Top Rail
  // =========================================================================
  if (edition === 'chrono') {
    return (
      <header
        className={`sticky top-0 z-30 border-b ${headerScrollClass}`}
        style={{
          background: 'var(--bn-header-bg)',
          borderColor: 'var(--bn-header-border)',
          boxShadow: 'var(--bn-header-shadow)'
        }}
      >
        <div className="px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTab('brew')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                background: 'var(--bn-accent)',
                boxShadow: '0 0 10px var(--bn-accent)'
              }}
            />
            <span
              className="bn-brand-wordmark font-bold text-xs sm:text-[13px] tracking-[0.2em]"
              style={{ color: 'var(--bn-ink)' }}
            >
              BREWNOTE <span style={{ color: 'var(--bn-accent)' }}>// CHRONO</span>
            </span>
          </button>

          <nav
            className="bn-top-nav items-center gap-1 p-1 rounded-[9px] border"
            style={{
              background: 'var(--bn-subcard)',
              borderColor: 'var(--bn-border)'
            }}
          >
            {tabs.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="px-3 py-1 rounded-[6px] text-xs font-bold font-mono tracking-wider transition cursor-pointer whitespace-nowrap"
                  style={{
                    background: active ? 'var(--bn-surface)' : 'transparent',
                    color: active ? 'var(--bn-accent)' : 'var(--bn-muted)',
                    boxShadow: active ? 'inset 0 -2px 0 var(--bn-accent), inset 0 1px 0 rgba(255,255,255,0.08)' : undefined
                  }}
                >
                  {t.code} {t.label}
                </button>
              );
            })}
          </nav>

          {utilityControls}
        </div>
      </header>
    );
  }

  // =========================================================================
  // EDITION C (LUMINA DEFAULT), D (SOFT PUCK), E (SMOKED BROTH) — Centered Island Nav
  // =========================================================================
  return (
    <header
      className={`sticky top-0 z-30 border-b ${headerScrollClass}`}
      style={{
        background: 'var(--bn-header-bg)',
        backdropFilter: 'blur(32px) saturate(200%)',
        WebkitBackdropFilter: 'blur(32px) saturate(200%)',
        borderColor: 'var(--bn-header-border)',
        boxShadow: 'var(--bn-header-shadow)'
      }}
    >
      <div className="px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
        {/* Left Brand Mark */}
        <button
          type="button"
          onClick={() => setTab('brew')}
          className="flex items-center gap-2 shrink-0 cursor-pointer"
        >
          {isHoliday ? (
            <span
              className="w-6 h-6 rounded-xl flex items-center justify-center border"
              style={{
                borderColor: 'rgba(246, 202, 117, 0.45)',
                background: 'linear-gradient(135deg, rgba(235, 59, 82, 0.3), rgba(60, 201, 130, 0.24))',
                color: 'var(--bn-gold)'
              }}
            >
              <IconTree size={13} />
            </span>
          ) : edition === 'puck' ? (
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center"
              style={{
                background: 'var(--bn-surface)',
                boxShadow: 'var(--bn-puck-raised)',
                border: '1px solid var(--bn-border)'
              }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  background: 'var(--bn-puck-led, #ff6a2b)',
                  boxShadow: '0 0 8px var(--bn-puck-led, #ff6a2b)'
                }}
              />
            </span>
          ) : edition === 'broth' ? (
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center border"
              style={{
                borderColor: 'color-mix(in srgb, var(--liq-top) 50%, transparent)',
                background: 'var(--liq-soft)',
                color: 'var(--liq-base)',
                boxShadow: '0 4px 12px -4px var(--liq-glow)'
              }}
            >
              <IconDroplet size={14} />
            </span>
          ) : (
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center border"
              style={{
                borderColor: 'rgba(255,255,255,0.75)',
                background: isPureEdition
                  ? 'linear-gradient(135deg, rgba(79,70,229,0.16), rgba(236,72,153,0.18))'
                  : 'var(--bn-accent-soft)',
                color: 'var(--bn-accent)',
                boxShadow: '0 4px 12px -3px rgba(99,102,241,0.3)'
              }}
            >
              <IconDroplet size={14} />
            </span>
          )}
          <span
            className="bn-brand-wordmark font-extrabold text-[15px] tracking-[0.12em]"
            style={{ color: 'var(--bn-ink)' }}
          >
            BREWNOTE
          </span>
        </button>

        {/* Dead-Center Segmented Island Pill Nav (Matches Proposal B & Proposal C Mockups 1:1) */}
        <nav
          className="bn-top-nav items-center gap-0.5 p-1 rounded-full border"
          style={{
            background: edition === 'puck' ? 'var(--bn-dock-bg)' : 'var(--bn-surface)',
            borderColor: edition === 'puck' ? 'var(--bn-border)' : 'var(--bn-border-strong)',
            boxShadow:
              edition === 'puck'
                ? 'var(--bn-puck-inset)'
                : edition === 'broth'
                  ? 'inset 0 1px 0 rgba(255,240,220,0.16), 0 8px 20px -10px var(--liq-glow)'
                  : '0 8px 22px -10px rgba(79, 70, 229, 0.18), inset 0 1px 0 rgba(255,255,255,0.65)'
          }}
        >
          {tabs.map((t) => {
            const active = state.tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-bold whitespace-nowrap transition cursor-pointer"
                style={{
                  color: active
                    ? edition === 'lumina' && isPureEdition
                      ? '#ffffff'
                      : 'var(--bn-accent-fg)'
                    : 'var(--bn-muted)',
                  background: active
                    ? edition === 'lumina' && isPureEdition
                      ? 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #ec4899 100%)'
                      : 'var(--bn-accent)'
                    : 'transparent',
                  boxShadow: active
                    ? edition === 'lumina' && isPureEdition
                      ? '0 6px 16px -4px rgba(99, 102, 241, 0.45)'
                      : '0 4px 12px -4px color-mix(in srgb, var(--bn-accent) 45%, transparent)'
                    : undefined
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {utilityControls}
      </div>

      {/* Proposal C (Lumina): Subtle Session Metadata Breadcrumb Strip just like the desktop mockup */}
      {edition === 'lumina' && state.tab === 'brew' && (
        <div
          className="px-4 sm:px-6 py-1.5 border-t flex items-center justify-between gap-2 text-[11.5px] font-medium"
          style={{
            borderColor: 'var(--bn-border)',
            background: 'color-mix(in srgb, var(--bn-subcard) 75%, transparent)',
            color: 'var(--bn-muted)'
          }}
        >
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #ec4899)' }}
            />
            <span className="truncate">
              <strong style={{ color: 'var(--bn-ink)' }}>{activeBean?.name || '원두 미선택'}</strong> ·{' '}
              {s.mode === 'drip' ? `${activeDripper.name} 가이드` : activeMachine.name} · 1:{s.ratio} 비율 ·{' '}
              {s.doseG}g 원두 / {totalOut}
              {s.mode === 'drip' ? 'ml' : 'g'} · {s.tempC}°C
            </span>
          </div>
          <span className="text-[11px] font-bold shrink-0 tabular" style={{ color: 'var(--bn-accent)' }}>
            STEP 0{state.brewStep} / 06
          </span>
        </div>
      )}

      {isHoliday && (
        <div
          className="h-[1px] w-full pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(235, 59, 82, 0.6) 25%, rgba(246, 202, 117, 0.75) 50%, rgba(60, 201, 130, 0.6) 75%, transparent 100%)'
          }}
        />
      )}
    </header>
  );
};
