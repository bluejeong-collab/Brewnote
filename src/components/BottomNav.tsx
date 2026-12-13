import React from 'react';
import { useBrew } from '../context/BrewContext';
import { fmtTime } from '../utils/brewCalc';
import type { TabId } from '../types';

const MOBILE_TABS: Array<{ id: TabId; label: string; icon: string }> = [
  { id: 'brew', label: '브루잉', icon: '☕' },
  { id: 'recipes', label: '레시피', icon: '📖' },
  { id: 'gear', label: '원두·장비', icon: '⚙' },
  { id: 'logs', label: '기록', icon: '📝' }
];

export const FoldedTimerBar: React.FC = () => {
  const { state, activeRecipe, setMobileTimerOpen } = useBrew();
  if (state.tab !== 'brew') return null;

  const s = state.session;
  const targetVal = Math.round(s.doseG * s.ratio);

  return (
    <div className="bn-folded-timer-bar fixed left-0 right-0 bottom-[58px] z-25 px-3 py-2 bg-[#141417]/95 backdrop-blur-md border-t border-white/[0.08] items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-[11px] text-[#8e8e98] truncate">{activeRecipe.title}</div>
        <div className="text-[13px] font-bold tabular text-[#f5f5f3] flex items-center gap-2">
          <span>{fmtTime(s.elapsedSec)}</span>
          <span className="text-[#5e5e68]">·</span>
          <span style={{ color: 'var(--bn-accent)' }}>
            {s.doseG}g → {targetVal}
            {s.mode === 'drip' ? 'ml' : 'g'}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setMobileTimerOpen(true)}
        className="bn-btn-accent px-3.5 py-2 text-xs shrink-0"
      >
        {s.timerRunning ? '진행 중 타이머 보기 →' : '타이머 열기 →'}
      </button>
    </div>
  );
};

export const BottomNav: React.FC = () => {
  const { state, setTab } = useBrew();

  return (
    <nav className="bn-bottom-nav fixed left-0 right-0 bottom-0 z-30 h-[58px] bg-[#0e0e11]/95 backdrop-blur-md border-t border-white/[0.08] items-center justify-around px-2">
      {MOBILE_TABS.map((t) => {
        const active = state.tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 cursor-pointer"
            style={{ color: active ? 'var(--bn-accent)' : '#8e8e98' }}
          >
            <span className="text-sm leading-none">{t.icon}</span>
            <span className={`text-[11px] ${active ? 'font-bold' : 'font-medium'}`}>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
