import React from 'react';
import { useBrew } from '../context/BrewContext';
import { IconBook, IconCoffee, IconHistory, IconSettings, IconSliders } from './Icons';
import type { DesignEditionId, TabId } from '../types';

const MOBILE_TABS: Array<{ id: TabId; label: string; atelierLabel: string; code: string; Icon: React.FC<{ size?: number }> }> = [
  { id: 'brew', label: '브루잉', atelierLabel: '브루잉', code: '01', Icon: IconCoffee },
  { id: 'recipes', label: '레시피', atelierLabel: '레시피', code: '02', Icon: IconBook },
  { id: 'gear', label: '원두·장비', atelierLabel: '원두장', code: '03', Icon: IconSliders },
  { id: 'logs', label: '기록', atelierLabel: '아카이브', code: '04', Icon: IconHistory },
  { id: 'settings', label: '설정', atelierLabel: '설정', code: '05', Icon: IconSettings }
];

export const BottomNav: React.FC = () => {
  const { state, setTab } = useBrew();
  const edition: DesignEditionId = state.designEdition || 'lumina';
  const isPureEdition = state.accent === 'edition' && !state.campingMode && !state.christmasMode;
  const activeIdx = Math.max(
    0,
    MOBILE_TABS.findIndex((t) => t.id === state.tab)
  );

  const sliderBg =
    isPureEdition && edition === 'lumina'
      ? 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 56%, #ec4899 100%)'
      : edition === 'chrono'
        ? 'var(--bn-surface)'
        : isPureEdition && edition === 'atelier'
          ? 'var(--bn-ink)'
          : edition === 'puck'
            ? 'var(--bn-dock-active-bg)'
            : 'var(--bn-accent)';

  const sliderShadow =
    edition === 'chrono'
      ? 'inset 0 2px 0 0 var(--bn-accent)'
      : edition === 'kinetic'
        ? '2px 2px 0px var(--bn-border-strong)'
        : edition === 'puck'
          ? undefined
          : '0 8px 18px -6px color-mix(in srgb, var(--bn-accent) 45%, transparent)';

  const radiusClass =
    edition === 'kinetic'
      ? 'rounded-[3px]'
      : edition === 'chrono'
        ? 'rounded-[9px]'
        : 'rounded-full';

  return (
    <div className="bn-bottom-nav sticky bottom-2 z-30 px-2.5 pb-1 pt-1 pointer-events-none">
      <nav
        className={`relative pointer-events-auto w-full h-[58px] grid grid-cols-5 items-center px-1.5 transition-all ${
          edition === 'kinetic'
            ? 'rounded-[4px] border-2'
            : edition === 'chrono'
              ? 'rounded-[13px] border'
              : 'rounded-full border'
        }`}
        style={{
          background: 'var(--bn-dock-bg)',
          backdropFilter:
            edition === 'atelier' || edition === 'chrono' || edition === 'kinetic' || edition === 'puck'
              ? 'none'
              : 'blur(34px) saturate(210%)',
          WebkitBackdropFilter:
            edition === 'atelier' || edition === 'chrono' || edition === 'kinetic' || edition === 'puck'
              ? 'none'
              : 'blur(34px) saturate(210%)',
          borderColor: edition === 'kinetic' ? 'var(--bn-border-strong)' : 'var(--bn-dock-border)',
          boxShadow: 'var(--bn-dock-shadow)'
        }}
      >
        {/* Spring Sliding Active Indicator (ported from kids-time-manager dock-slider) */}
        <div
          aria-hidden="true"
          className={`bn-dock-slider ${radiusClass}`}
          style={{
            transform: `translateX(${activeIdx * 100}%)`,
            background: sliderBg,
            boxShadow: sliderShadow
          }}
        />

        {MOBILE_TABS.map(({ id, label, atelierLabel, code, Icon }) => {
          const active = state.tab === id;
          const displayLabel = edition === 'atelier' ? atelierLabel : label;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative z-10 flex flex-col items-center justify-center gap-0.5 h-[44px] cursor-pointer transition-all active:scale-95 ${radiusClass}`}
              style={{
                color: active
                  ? edition === 'chrono'
                    ? 'var(--bn-accent)'
                    : edition === 'puck'
                      ? 'var(--bn-ink)'
                      : isPureEdition && edition === 'atelier'
                        ? 'var(--bn-bg)'
                        : '#ffffff'
                  : 'var(--bn-muted)'
              }}
            >
              {edition === 'kinetic' ? (
                <span className="text-[10px] font-mono font-black leading-none opacity-80">{code}</span>
              ) : (
                <Icon size={15} />
              )}
              <span className={`text-[10.5px] leading-none mt-0.5 ${active ? 'font-extrabold' : 'font-medium'}`}>
                {displayLabel}
              </span>
              {active && edition === 'puck' && <span aria-hidden="true" className="bn-dock-led" />}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
