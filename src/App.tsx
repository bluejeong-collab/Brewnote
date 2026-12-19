import React, { useEffect, useState } from 'react';
import { BrewProvider, useBrew } from './context/BrewContext';
import { FoldPreviewBar, Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { BrewTab } from './components/BrewTab';
import { RecipesTab } from './components/RecipesTab';
import { GearTab } from './components/GearTab';
import { LogsTab } from './components/LogsTab';
import { SettingsTab } from './components/SettingsTab';
import { Modals } from './components/Modals';
import { computeCustomAccentTokens } from './utils/color';
import { loadSavedCustomFontOnBoot } from './utils/customFont';
import { useFoldViewport } from './utils/foldViewport';
import { applyDevicePairingCode, extractPairingCodeFromInput } from './utils/gistSync';

const FONT_ROOT_PX: Record<'normal' | 'large' | 'xlarge', string> = {
  normal: '16.5px',
  large: '18px',
  xlarge: '19.5px'
};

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

const AppShell: React.FC = () => {
  const { state, toast, setModal, showToast, refreshGistConfig, syncWithGist } = useBrew();
  const { isHandheld, isDesktopSimActive, effectiveSimMode } = useFoldViewport(state.simMode);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const themeMode = state.themeMode || 'system';
  const resolvedTheme: 'dark' | 'light' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    const bgHex =
      resolvedTheme === 'light'
        ? state.campingMode
          ? '#ebf2ed'
          : state.christmasMode
            ? '#f4efe8'
            : '#eef1f6'
        : state.campingMode
          ? '#060f0b'
          : state.christmasMode
            ? '#07110e'
            : '#080b14';
    document.documentElement.style.colorScheme = resolvedTheme;
    document.body.style.background = bgHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', bgHex);
    }
  }, [resolvedTheme, state.campingMode, state.christmasMode]);

  const isHolidayActive = Boolean(state.christmasMode) && !state.campingMode;
  const isAuroraOn = Boolean(state.auroraBg);

  useEffect(() => {
    document.documentElement.style.fontSize = FONT_ROOT_PX[state.fontSize] || '16.5px';
  }, [state.fontSize]);

  const fontFamilyMode = state.fontFamily || 'default';
  useEffect(() => {
    void loadSavedCustomFontOnBoot();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.font = fontFamilyMode;
    document.body.dataset.font = fontFamilyMode;
  }, [fontFamilyMode]);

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

  const customStyle: React.CSSProperties | undefined =
    !state.campingMode && !state.christmasMode && state.accent === 'custom'
      ? (() => {
          const t = computeCustomAccentTokens(state.customAccentHex);
          return {
            '--bn-accent': t.hex,
            '--bn-accent-soft': t.soft,
            '--bn-accent-soft-hover': t.soft,
            '--bn-accent-border': t.border,
            '--bn-accent-fg': t.fg
          } as React.CSSProperties;
        })()
      : undefined;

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
      data-handheld={isHandheld ? 'true' : 'false'}
      data-accent={state.accent}
      data-font={fontFamilyMode}
      data-theme={resolvedTheme}
      data-camping={state.campingMode ? 'true' : 'false'}
      data-christmas={state.christmasMode ? 'true' : 'false'}
      data-aurora={isAuroraOn ? 'true' : 'false'}
      style={customStyle}
    >
      {isDesktopSimActive && <FoldPreviewBar />}
      <div className="bn-hinge-guide" aria-hidden="true" />

      <div className="bn-viewport flex flex-col">
        {/* Optional Sticky Ambient Liquid Orbs Behind Translucent Glass Cards */}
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
        <main className="relative z-10 flex-1 bn-main-container bn-main-pad">
          {state.tab === 'brew' && <BrewTab />}
          {state.tab === 'recipes' && <RecipesTab />}
          {state.tab === 'gear' && <GearTab />}
          {state.tab === 'logs' && <LogsTab />}
          {state.tab === 'settings' && <SettingsTab />}
        </main>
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
