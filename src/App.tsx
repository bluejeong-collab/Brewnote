import React, { useEffect, useRef, useState } from 'react';
import { BrewProvider, useBrew } from './context/BrewContext';
import type { DesignEditionId, TabId } from './types';
import { FoldPreviewBar, Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { BrewTab } from './components/BrewTab';
import { RecipesTab } from './components/RecipesTab';
import { GearTab } from './components/GearTab';
import { LogsTab } from './components/LogsTab';
import { SettingsTab } from './components/SettingsTab';
import { Modals } from './components/Modals';
import { IconBook, IconCoffee, IconHistory, IconSettings, IconSliders } from './components/Icons';
import { computeCustomAccentTokens, normalizeHex } from './utils/color';
import { DEFAULT_BROTH_LIQUID_COLOR } from './data/defaults';
import { useFoldViewport } from './utils/foldViewport';
import { applyDevicePairingCode, extractPairingCodeFromInput } from './utils/gistSync';

const SNOW_FLAKES = [
  { left: '7%', size: 4, dur: '9s', delay: '0s' },
  { left: '18%', size: 3, dur: '12s', delay: '2.5s' },
  { left: '31%', size: 5, dur: '10.5s', delay: '1.2s' },
  { left: '46%', size: 3.5, dur: '13s', delay: '4s' },
  { left: '61%', size: 4.5, dur: '9.5s', delay: '0.7s' },
  { left: '74%', size: 3, dur: '11.5s', delay: '3.1s' },
  { left: '86%', size: 5, dur: '10s', delay: '1.8s' },
  { left: '94%', size: 3.5, dur: '12.5s', delay: '5s' }
];

const SIDE_RAIL_TABS: Array<{ id: TabId; label: string; Icon: React.FC<{ size?: number }> }> = [
  { id: 'brew', label: '브루잉 가이드', Icon: IconCoffee },
  { id: 'recipes', label: '레시피 라이브러리', Icon: IconBook },
  { id: 'gear', label: '원두 · 장비', Icon: IconSliders },
  { id: 'logs', label: '추출 기록', Icon: IconHistory },
  { id: 'settings', label: '화면 · 설정', Icon: IconSettings }
];

const AppShell: React.FC = () => {
  const { state, setTab, toast, setModal, showToast, refreshGistConfig, syncWithGist } = useBrew();
  const { isHandheld, isDesktopSimActive, effectiveSimMode } = useFoldViewport(state.simMode);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const edition: DesignEditionId = state.designEdition || 'lumina';
  const themeMode = state.themeMode || 'system';
  const resolvedTheme: 'dark' | 'light' =
    themeMode === 'system'
      ? edition === 'chrono' || edition === 'broth'
        ? 'dark'
        : systemDark
          ? 'dark'
          : 'light'
      : themeMode;

  useEffect(() => {
    document.documentElement.style.fontSize = '16px';
    delete document.documentElement.dataset.font;
    delete document.body.dataset.font;
  }, []);

  useEffect(() => {
    const lightBgByEdition: Record<DesignEditionId, string> = {
      lumina: '#eff0fa',
      atelier: '#f4efe6',
      chrono: '#e5e8ee',
      kinetic: '#f6f7fb',
      puck: '#e4e7ec',
      broth: '#ede5da'
    };
    const darkBgByEdition: Record<DesignEditionId, string> = {
      lumina: '#0b0d1b',
      atelier: '#16120f',
      chrono: '#0a0b0e',
      kinetic: '#090b10',
      puck: '#1c1f26',
      broth: '#120f0d'
    };
    const bgHex =
      resolvedTheme === 'light'
        ? state.campingMode
          ? '#dae8e0'
          : state.christmasMode
            ? '#e7dfd3'
            : lightBgByEdition[edition]
        : state.campingMode
          ? '#060f0b'
          : state.christmasMode
            ? '#07110e'
            : darkBgByEdition[edition];
    document.documentElement.style.colorScheme = resolvedTheme;
    document.body.style.background = bgHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', bgHex);
    }
  }, [resolvedTheme, edition, state.campingMode, state.christmasMode]);

  // reactbits.dev SpotlightCard + 2.5D TiltedCard zero-rerender pointer tracker
  const activeSpotCardRef = useRef<HTMLElement | null>(null);
  const activeTiltCardRef = useRef<HTMLElement | null>(null);
  const spotRafRef = useRef<number | null>(null);

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = e.target as HTMLElement | null;
    const target = el?.closest?.('.bn-card') as HTMLElement | null;
    const tiltTarget = el?.closest?.('.bn-tilt-card') as HTMLElement | null;

    if (activeSpotCardRef.current && activeSpotCardRef.current !== target) {
      activeSpotCardRef.current.style.setProperty('--spot-opacity', '0');
    }
    if (activeTiltCardRef.current && activeTiltCardRef.current !== tiltTarget) {
      activeTiltCardRef.current.style.setProperty('--tilt-rx', '0deg');
      activeTiltCardRef.current.style.setProperty('--tilt-ry', '0deg');
    }
    activeSpotCardRef.current = target;
    activeTiltCardRef.current = tiltTarget;
    if (!target && !tiltTarget) return;

    const cx = e.clientX;
    const cy = e.clientY;
    if (spotRafRef.current !== null) window.cancelAnimationFrame(spotRafRef.current);
    spotRafRef.current = window.requestAnimationFrame(() => {
      if (target) {
        const rect = target.getBoundingClientRect();
        target.style.setProperty('--spot-x', `${Math.round(cx - rect.left)}px`);
        target.style.setProperty('--spot-y', `${Math.round(cy - rect.top)}px`);
        target.style.setProperty('--spot-opacity', '1');
      }
      if (tiltTarget) {
        const tRect = tiltTarget.getBoundingClientRect();
        const nx = (cx - tRect.left) / Math.max(1, tRect.width) - 0.5;
        const ny = (cy - tRect.top) / Math.max(1, tRect.height) - 0.5;
        tiltTarget.style.setProperty('--tilt-rx', `${(-ny * 3.4).toFixed(2)}deg`);
        tiltTarget.style.setProperty('--tilt-ry', `${(nx * 3.4).toFixed(2)}deg`);
      }
    });
  };

  const handleShellPointerLeave = () => {
    if (activeSpotCardRef.current) {
      activeSpotCardRef.current.style.setProperty('--spot-opacity', '0');
      activeSpotCardRef.current = null;
    }
    if (activeTiltCardRef.current) {
      activeTiltCardRef.current.style.setProperty('--tilt-rx', '0deg');
      activeTiltCardRef.current.style.setProperty('--tilt-ry', '0deg');
      activeTiltCardRef.current = null;
    }
  };

  const isHolidayActive = Boolean(state.christmasMode) && !state.campingMode;
  const isAuroraOn = Boolean(state.auroraBg);

  useEffect(() => {
    const consumePairingHash = () => {
      const code = extractPairingCodeFromInput(window.location.hash);
      if (!code) return;
      const res = applyDevicePairingCode(code);
      const cleanUrl = window.location.pathname + window.location.search;
      window.history.replaceState({}, '', cleanUrl);
      if (res.ok) {
        refreshGistConfig();
        showToast(`✓ 기기 연결 완료 (${res.appliedParts.join(' · ')})`);
        if (res.hasGistToken) {
          void syncWithGist('smart', false);
        }
      } else if (res.error) {
        showToast(res.error);
      }
    };

    consumePairingHash();
    window.addEventListener('hashchange', consumePairingHash);
    return () => window.removeEventListener('hashchange', consumePairingHash);
  }, [refreshGistConfig, showToast, syncWithGist]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareTitle = params.get('share_title') || '';
    const shareText = params.get('share_text') || '';
    const shareUrl = params.get('share_url') || '';
    if (shareTitle || shareText || shareUrl) {
      const extractedUrl =
        shareUrl || (shareText.match(/https?:\/\/[^\s]+/i) || [])[0] || '';
      setModal({
        type: 'addBean',
        initialUrl: extractedUrl,
        initialTitle: shareTitle,
        initialText: shareText
      });
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, [setModal]);

  const liqHex = normalizeHex(state.brothLiquidColor) || DEFAULT_BROTH_LIQUID_COLOR;
  const customStyle: React.CSSProperties = {
    '--liq-base': liqHex,
    ...(!state.campingMode && !state.christmasMode && state.accent === 'custom'
      ? (() => {
          const t = computeCustomAccentTokens(state.customAccentHex);
          return {
            '--bn-accent': t.hex,
            '--bn-accent-soft': t.soft,
            '--bn-accent-soft-hover': t.soft,
            '--bn-accent-border': t.border,
            '--bn-accent-fg': t.fg
          };
        })()
      : {})
  } as React.CSSProperties;

  const shellClasses = [
    'bn-shell',
    effectiveSimMode === 'folded' ? 'sim-folded' : effectiveSimMode === 'unfolded' ? 'sim-unfolded' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      id="app-shell"
      className={shellClasses}
      data-edition={edition}
      data-handheld={isHandheld ? 'true' : 'false'}
      data-accent={state.accent}
      data-theme={resolvedTheme}
      data-camping={state.campingMode ? 'true' : 'false'}
      data-christmas={state.christmasMode ? 'true' : 'false'}
      data-aurora={isAuroraOn ? 'true' : 'false'}
      style={customStyle}
      onPointerMove={handleShellPointerMove}
      onPointerLeave={handleShellPointerLeave}
    >
      {isDesktopSimActive && <FoldPreviewBar />}
      <div className="bn-hinge-guide" aria-hidden="true" />

      <div className="bn-viewport flex flex-col">
        {isAuroraOn && (
          <div className="pointer-events-none sticky top-0 h-0 w-full overflow-visible z-0" aria-hidden="true">
            <div
              className="absolute -left-16 top-10 w-64 h-64 rounded-full blur-[76px] opacity-55"
              style={{ background: 'var(--bn-orb-1)' }}
            />
            <div
              className="absolute -right-14 top-52 w-72 h-72 rounded-full blur-[80px] opacity-50"
              style={{ background: 'var(--bn-orb-2)' }}
            />
            <div
              className="absolute left-10 top-[420px] w-64 h-64 rounded-full blur-[78px] opacity-45"
              style={{ background: 'var(--bn-orb-3)' }}
            />
          </div>
        )}

        {isHolidayActive && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-64 overflow-hidden z-20" aria-hidden="true">
            {SNOW_FLAKES.map((fl, i) => (
              <span
                key={i}
                className="bn-snow-flake"
                style={{
                  left: fl.left,
                  width: `${fl.size}px`,
                  height: `${fl.size}px`,
                  animationDuration: fl.dur,
                  animationDelay: fl.delay
                }}
              />
            ))}
          </div>
        )}

        <Header />

        {/* Edition Workspace Body: Lumina features Spatial Left Icon Rail on Desktop/Unfolded just like Proposal C */}
        <div className="relative z-10 flex-1 flex min-w-0">
          {edition === 'lumina' && (
            <aside className="bn-lumina-side-rail shrink-0" aria-label="스페이셜 사이드 독">
              <div className="sticky top-20 flex flex-col items-center gap-2 py-3 px-1.5 rounded-full border bn-lumina-rail-pill">
                {SIDE_RAIL_TABS.map(({ id, label, Icon }) => {
                  const active = state.tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      title={label}
                      aria-label={label}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        active ? 'bn-lumina-rail-btn-active' : 'bn-lumina-rail-btn'
                      }`}
                    >
                      <Icon size={16} />
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          <main className="flex-1 min-w-0 bn-main-container bn-main-pad">
            <div key={`${edition}-${state.tab}`} className="bn-stage-enter">
              {state.tab === 'brew' && <BrewTab />}
              {state.tab === 'recipes' && <RecipesTab />}
              {state.tab === 'gear' && <GearTab />}
              {state.tab === 'logs' && <LogsTab />}
              {state.tab === 'settings' && <SettingsTab />}
            </div>
          </main>
        </div>

        <BottomNav />
      </div>

      <Modals />

      <div className={`bn-toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">
        {toast || ''}
      </div>
    </div>
  );
};

export const App: React.FC = () => (
  <BrewProvider>
    <AppShell />
  </BrewProvider>
);

export default App;
