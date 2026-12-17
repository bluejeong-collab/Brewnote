import React, { useEffect } from 'react';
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
import { applyDevicePairingCode, extractPairingCodeFromInput } from './utils/gistSync';

const FONT_ROOT_PX: Record<'normal' | 'large' | 'xlarge', string> = {
  normal: '16.5px',
  large: '18px',
  xlarge: '19.5px'
};

const AppShell: React.FC = () => {
  const { state, toast, setModal, showToast, refreshGistConfig, syncWithGist } = useBrew();

  useEffect(() => {
    document.documentElement.style.fontSize = FONT_ROOT_PX[state.fontSize] || '16.5px';
  }, [state.fontSize]);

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
    !state.campingMode && state.accent === 'custom'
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
    state.simMode === 'folded' ? 'sim-folded' : state.simMode === 'unfolded' ? 'sim-unfolded' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      id="app-shell"
      className={shellClasses}
      data-accent={state.accent}
      data-camping={state.campingMode ? 'true' : 'false'}
      style={customStyle}
    >
      <FoldPreviewBar />
      <div className="bn-hinge-guide" aria-hidden="true" />

      <div className="bn-viewport flex flex-col">
        <Header />
        <main className="flex-1 px-4 sm:px-5 pt-4 bn-main-pad">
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
