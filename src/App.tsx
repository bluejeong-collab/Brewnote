import React from 'react';
import { BrewProvider, useBrew } from './context/BrewContext';
import { FoldPreviewBar, Header } from './components/Header';
import { BottomNav, FoldedTimerBar } from './components/BottomNav';
import { BrewTab } from './components/BrewTab';
import { RecipesTab } from './components/RecipesTab';
import { GearTab } from './components/GearTab';
import { LogsTab } from './components/LogsTab';
import { Modals } from './components/Modals';
import { computeCustomAccentTokens } from './utils/color';

const AppShell: React.FC = () => {
  const { state, mobileTimerOpen, toast } = useBrew();

  const customStyle: React.CSSProperties | undefined =
    state.accent === 'custom'
      ? (() => {
          const t = computeCustomAccentTokens(state.customAccentHex);
          return {
            '--bn-accent': t.hex,
            '--bn-accent-soft': t.soft,
            '--bn-accent-border': t.border,
            '--bn-accent-fg': t.fg
          } as React.CSSProperties;
        })()
      : undefined;

  const shellClasses = [
    'bn-shell',
    state.simMode === 'folded' ? 'sim-folded' : state.simMode === 'unfolded' ? 'sim-unfolded' : '',
    mobileTimerOpen ? 'mobile-timer-open' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div id="app-shell" className={shellClasses} data-accent={state.accent} style={customStyle}>
      <FoldPreviewBar />
      <div className="bn-hinge-guide" aria-hidden="true" />

      <div className="bn-viewport flex flex-col">
        <Header />
        <main className="flex-1 px-4 sm:px-5 pt-4 bn-main-pad">
          {state.tab === 'brew' && <BrewTab />}
          {state.tab === 'recipes' && <RecipesTab />}
          {state.tab === 'gear' && <GearTab />}
          {state.tab === 'logs' && <LogsTab />}
        </main>
        <FoldedTimerBar />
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
