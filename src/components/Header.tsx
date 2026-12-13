import React from 'react';
import { useBrew } from '../context/BrewContext';
import { ACCENT_PRESETS } from '../data/defaults';
import type { SimMode, TabId } from '../types';

const NAV_TABS: Array<{ id: TabId; label: string }> = [
  { id: 'brew', label: '브루잉' },
  { id: 'recipes', label: '레시피' },
  { id: 'gear', label: '원두·장비' },
  { id: 'logs', label: '기록' }
];

const SIM_MODES: Array<{ id: SimMode; label: string }> = [
  { id: 'wide', label: '와이드' },
  { id: 'unfolded', label: '펼침 820px' },
  { id: 'folded', label: '접힘 396px' }
];

export const FoldPreviewBar: React.FC = () => {
  const { state, setSimMode } = useBrew();
  return (
    <div className="bn-fold-preview-bar items-center justify-between px-4 py-2 bg-[#0c0c0f] border-b border-white/[0.06] text-xs">
      <div className="flex items-center gap-2 text-[#8e8e98]">
        <span className="inline-block w-2 h-2 rounded-[1px]" style={{ background: 'var(--bn-accent)' }} />
        <span className="font-semibold text-[#f5f5f3]">갤럭시 Z 폴드8 프리뷰</span>
        <span className="text-[#5e5e68]">· 펼침(2열 스플릿) / 접힘(단일 컬럼) 실시간 전환</span>
      </div>
      <div className="flex items-center gap-1.5">
        {SIM_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSimMode(m.id)}
            className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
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
  const { state, setTab, toggleCampingMode, setAccent, setModal } = useBrew();
  const isCustom = state.accent === 'custom';

  return (
    <header className="sticky top-0 z-30 bg-[#0a0a0c]/92 backdrop-blur-md border-b border-white/[0.05]">
      <div className="px-4 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setTab('brew')}
            className="flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: 'var(--bn-accent)' }} />
            <span className="text-[15px] font-bold tracking-[0.14em] text-[#f5f5f3]">BREWNOTE</span>
          </button>

          <nav className="bn-top-nav items-center gap-1">
            {NAV_TABS.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 text-[13px] rounded font-medium transition cursor-pointer ${
                    active
                      ? 'text-[#f5f5f3] bg-white/[0.07]'
                      : 'text-[#8e8e98] hover:text-[#f5f5f3] hover:bg-white/[0.04]'
                  }`}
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
            title="캠핑 모드 ON/OFF (캠핑 장비만 리스트업)"
            className={`px-2 py-1 text-[11px] font-semibold flex items-center gap-1 rounded transition cursor-pointer ${
              state.campingMode
                ? 'bn-btn-accent'
                : 'bg-[#1b1b20] text-[#94949e] hover:text-[#f5f5f3] hover:bg-[#24242b]'
            }`}
          >
            <span>⛺</span>
            <span className="hidden sm:inline">{state.campingMode ? '캠핑 ON' : '캠핑'}</span>
          </button>

          <div
            className="flex items-center gap-1.5 bg-[#141417] border border-white/[0.06] rounded px-2 py-1"
            title="강조색상 선택"
          >
            {ACCENT_PRESETS.map((p) => {
              const active = state.accent === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAccent(p.id)}
                  title={p.name}
                  aria-label={p.name}
                  className="w-3.5 h-3.5 rounded-[2px] cursor-pointer transition-transform"
                  style={{
                    background: p.hex,
                    outline: active ? '2px solid #f5f5f3' : 'none',
                    outlineOffset: active ? '1.5px' : '0',
                    transform: active ? 'scale(1.12)' : 'scale(1)'
                  }}
                />
              );
            })}
            <button
              type="button"
              onClick={() => setModal({ type: 'colorPalette' })}
              title={isCustom ? `커스텀 컬러 (${state.customAccentHex})` : '커스텀 컬러 팔레트 열기'}
              aria-label="커스텀 컬러 팔레트"
              className={`w-4 h-4 rounded-[2px] cursor-pointer transition-transform flex items-center justify-center ${
                isCustom ? '' : 'bn-color-wheel'
              }`}
              style={{
                background: isCustom ? state.customAccentHex : undefined,
                outline: isCustom ? '2px solid #f5f5f3' : '1px solid rgba(255,255,255,0.25)',
                outlineOffset: isCustom ? '1.5px' : '0',
                transform: isCustom ? 'scale(1.12)' : 'scale(1)'
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
};
