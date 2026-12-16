import React from 'react';
import { useBrew } from '../context/BrewContext';
import { IconCloud, IconRefresh, IconTent } from './Icons';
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
  const { state, setTab, toggleCampingMode, gistConnected, syncStatus, lastSyncAt, syncWithGist } = useBrew();

  const syncTitle =
    syncStatus === 'syncing'
      ? '클라우드 동기화 진행 중...'
      : lastSyncAt
        ? `클라우드 동기화 (마지막: ${new Date(lastSyncAt).toLocaleString('ko-KR')})`
        : '클라우드 지금 동기화 (스마트 병합)';

  return (
    <header
      className="sticky top-0 z-30 backdrop-blur-md border-b transition-colors"
      style={{
        background: 'color-mix(in srgb, var(--bn-bg) 92%, transparent)',
        borderColor: 'var(--bn-border)'
      }}
    >
      <div className="px-4 sm:px-5 h-15 flex items-center justify-between gap-2">
        <div className="flex items-center gap-5 min-w-0">
          <button
            type="button"
            onClick={() => setTab('brew')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span
              className="w-2.5 h-2.5 rounded-[1px] border"
              style={{ borderColor: 'var(--bn-accent)', background: 'var(--bn-accent-soft)' }}
            />
            <span className="text-base font-bold tracking-[0.14em]" style={{ color: 'var(--bn-ink)' }}>
              BREWNOTE
            </span>
          </button>

          <nav className="bn-top-nav items-center gap-1">
            {NAV_TABS.map((t) => {
              const active = state.tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="px-3.5 py-2 text-sm rounded font-medium transition cursor-pointer"
                  style={{
                    color: active ? 'var(--bn-accent)' : 'var(--bn-muted)',
                    borderBottom: active ? '1.5px solid var(--bn-accent)' : '1.5px solid transparent'
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {gistConnected && (
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={() => void syncWithGist('smart')}
              title={syncTitle}
              className="bn-btn-ghost px-2.5 py-1.5 text-xs"
              style={{
                borderColor:
                  syncStatus === 'error'
                    ? 'var(--bn-warn)'
                    : syncStatus === 'ok'
                      ? 'rgba(99, 176, 125, 0.45)'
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
              <span>{syncStatus === 'syncing' ? '동기화…' : syncStatus === 'error' ? '동기화 오류' : '동기화'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleCampingMode}
            title="캠핑 모드 ON/OFF (자연 녹색 테마 & 캠핑 장비)"
            className={`px-3 py-1.5 text-xs ${state.campingMode ? 'bn-btn-accent' : 'bn-btn-ghost'}`}
          >
            <IconTent size={14} />
            <span>{state.campingMode ? '캠핑 ON' : '캠핑'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
