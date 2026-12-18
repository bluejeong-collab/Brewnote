import React from 'react';
import { useBrew } from '../context/BrewContext';
import { IconBook, IconCoffee, IconHistory, IconSettings, IconSliders } from './Icons';
import type { TabId } from '../types';

const MOBILE_TABS: Array<{ id: TabId; label: string; Icon: React.FC<{ size?: number }> }> = [
  { id: 'brew', label: '브루잉', Icon: IconCoffee },
  { id: 'recipes', label: '레시피', Icon: IconBook },
  { id: 'gear', label: '원두·장비', Icon: IconSliders },
  { id: 'logs', label: '기록', Icon: IconHistory },
  { id: 'settings', label: '설정', Icon: IconSettings }
];

export const BottomNav: React.FC = () => {
  const { state, setTab } = useBrew();

  return (
    <div className="bn-bottom-nav sticky bottom-2 z-30 px-1.5 pb-1 pt-1 pointer-events-none">
      <nav
        className="pointer-events-auto w-full h-[58px] rounded-[22px] border flex items-center justify-around px-1.5 transition-all"
        style={{
          background: 'var(--bn-dock-bg)',
          backdropFilter: 'blur(36px) saturate(220%) brightness(1.1)',
          WebkitBackdropFilter: 'blur(36px) saturate(220%) brightness(1.1)',
          borderColor: 'var(--bn-dock-border)',
          boxShadow: 'var(--bn-dock-shadow)'
        }}
      >
        {MOBILE_TABS.map(({ id, label, Icon }) => {
          const active = state.tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="flex flex-col items-center justify-center gap-0.5 flex-1 h-[46px] rounded-[16px] cursor-pointer transition-all"
              style={{
                color: active ? 'var(--bn-dock-active-fg)' : 'var(--bn-muted)',
                background: active ? 'var(--bn-dock-active-bg)' : 'transparent',
                border: active ? '1px solid rgba(255, 255, 255, 0.34)' : '1px solid transparent',
                boxShadow: active
                  ? '0 8px 18px -6px color-mix(in srgb, var(--bn-accent) 46%, transparent), inset 0 1.5px 0.5px rgba(255, 255, 255, 0.52)'
                  : undefined
              }}
            >
              <Icon size={17} />
              <span className={`text-[10.5px] leading-none mt-0.5 ${active ? 'font-extrabold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
