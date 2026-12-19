import React from 'react';
import { useBrew } from '../context/BrewContext';
import { IconCloud, IconRefresh, IconTent, IconTree } from './Icons';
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
    <div
      className="bn-fold-preview-bar items-center justify-between px-4 py-2 border-b text-xs"
      style={{ background: 'var(--bn-bg)', borderColor: 'var(--bn-border)' }}
    >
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
    setTab,
    toggleCampingMode,
    gistConnected,
    syncStatus,
    lastSyncAt,
    syncWithGist
  } = useBrew();
  const isHoliday = Boolean(state.christmasMode) && !state.campingMode;

  const syncTitle =
    syncStatus === 'syncing'
      ? '클라우드 동기화 진행 중...'
      : lastSyncAt
        ? `클라우드 동기화 (마지막: ${new Date(lastSyncAt).toLocaleString('ko-KR')})`
        : '클라우드 지금 동기화 (스마트 병합)';

  return (
    <header
      className="sticky top-0 z-30 border-b transition-colors relative"
      style={{
        background: 'var(--bn-header-bg)',
        backdropFilter: 'blur(34px) saturate(210%) brightness(1.08)',
        WebkitBackdropFilter: 'blur(34px) saturate(210%) brightness(1.08)',
        borderColor: 'var(--bn-header-border)',
        boxShadow: 'var(--bn-header-shadow)'
      }}
    >
      <div className="px-4 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-4 min-w-0">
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
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35)',
                  color: 'var(--bn-gold)'
                }}
              >
                <IconTree size={13} />
              </span>
            ) : (
              <span
                className="w-3.5 h-3.5 rounded-full border"
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.45)',
                  background: 'var(--bn-accent)',
                  boxShadow: '0 0 10px color-mix(in srgb, var(--bn-accent) 65%, transparent)'
                }}
              />
            )}
            <span className="text-[15px] font-extrabold tracking-[0.14em]" style={{ color: 'var(--bn-ink)' }}>
              BREWNOTE
            </span>
          </button>

          <nav className="bn-top-nav items-center gap-0.5 lg:gap-1">
            {NAV_TABS.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="px-2.5 lg:px-3.5 py-1.5 text-[13px] lg:text-sm rounded-full font-semibold whitespace-nowrap transition cursor-pointer"
                  style={{
                    color: active ? 'var(--bn-dock-active-fg)' : 'var(--bn-muted)',
                    background: active ? 'var(--bn-dock-active-bg)' : 'transparent',
                    boxShadow: active ? 'var(--bn-tile-rim)' : undefined
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {gistConnected && (
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={() => void syncWithGist('smart')}
              title={syncTitle}
              className="bn-btn-ghost px-2.5 py-1.5 text-xs !rounded-full"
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
              {syncStatus === 'syncing' ? (
                <IconRefresh size={13} className="animate-spin" />
              ) : (
                <IconCloud size={14} />
              )}
              <span>
                {syncStatus === 'syncing' ? '동기화…' : syncStatus === 'error' ? '오류' : '동기화'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleCampingMode}
            title="캠핑 모드 ON/OFF (자연 녹색 테마 & 캠핑 장비)"
            className={`px-3 py-1.5 text-xs !rounded-full ${state.campingMode ? 'bn-btn-accent' : 'bn-btn-ghost'}`}
          >
            <IconTent size={13} />
            <span>{state.campingMode ? '캠핑 ON' : '캠핑'}</span>
          </button>
        </div>
      </div>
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
