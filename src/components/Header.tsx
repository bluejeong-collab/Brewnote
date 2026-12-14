import React from 'react';
import { useBrew } from '../context/BrewContext';
import type { SimMode, TabId } from '../types';

const NAV_TABS: Array<{ id: TabId; label: string }> = [
  { id: 'brew', label: '브루잉' },
  { id: 'recipes', label: '레시피' },
  { id: 'gear', label: '원두·장비' },
  { id: 'logs', label: '기록' },
  { id: 'settings', label: '설정' }
];

const SIM_MODES: Array<{ id: SimMode; label: string }> = [
  { id: 'wide', label: '와이드' },
  { id: 'unfolded', label: '펼침 820px (2단계)' },
  { id: 'folded', label: '접힘 396px (1단계)' }
];

export const FoldPreviewBar: React.FC = () => {
  const { state, setSimMode } = useBrew();
  return (
    <div className="bn-fold-preview-bar items-center justify-between px-4 py-2 bg-[#0c0c0f] border-b border-white/[0.06] text-xs">
      <div className="flex items-center gap-2 text-[#8e8e98]">
        <span className="inline-block w-2 h-2 rounded-[1px]" style={{ background: 'var(--bn-accent)' }} />
        <span className="font-semibold text-[#f5f5f3]">갤럭시 Z 폴드8 프리뷰</span>
        <span className="text-[#5e5e68]">· 펼침(2단계 동시 표시) / 접힘(1단계씩 이동)</span>
      </div>
      <div className="flex items-center gap-1.5">
        {SIM_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSimMode(m.id)}
            className={`px-3 py-1 rounded text-xs font-medium transition ${
              state.simMode === m.id ? 'bn-btn-accent' : 'bn-pill'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export const Header: React.FC = () => {
  const { state, setTab, toggleCampingMode } = useBrew();

  return (
    <header className="sticky top-0 z-30 bg-[#0a0a0c]/95 backdrop-blur-md border-b border-white/[0.06]">
      <div className="px-4 sm:px-5 h-15 flex items-center justify-between gap-2">
        <div className="flex items-center gap-5 min-w-0">
          <button
            type="button"
            onClick={() => setTab('brew')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span className="w-3 h-3 rounded-[2px]" style={{ background: 'var(--bn-accent)' }} />
            <span className="text-base font-bold tracking-[0.14em] text-[#f5f5f3]">BREWNOTE</span>
          </button>

          <nav className="bn-top-nav items-center gap-1">
            {NAV_TABS.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3.5 py-2 text-sm rounded font-semibold transition cursor-pointer ${
                    active
                      ? 'text-[#f5f5f3] bg-white/[0.08]'
                      : 'text-[#8e8e98] hover:text-[#f5f5f3] hover:bg-white/[0.04]'
                  }`}
                  style={active ? { borderBottom: '2px solid var(--bn-accent)' } : undefined}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleCampingMode}
            title="캠핑 모드 ON/OFF"
            className={`px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 rounded transition cursor-pointer ${
              state.campingMode
                ? 'bn-btn-accent'
                : 'bg-[#1b1b20] text-[#b0b0ba] hover:text-[#f5f5f3] hover:bg-[#24242b]'
            }`}
          >
            <span>⛺</span>
            <span>{state.campingMode ? '캠핑 ON' : '캠핑'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
