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
    <nav
      className="bn-bottom-nav fixed left-0 right-0 bottom-0 z-30 h-[64px] backdrop-blur-md border-t items-center justify-around px-1 transition-colors"
      style={{
        background: 'color-mix(in srgb, var(--bn-surface) 95%, transparent)',
        borderColor: 'var(--bn-border)'
      }}
    >
      {MOBILE_TABS.map(({ id, label, Icon }) => {
        const active = state.tab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="flex flex-col items-center justify-center gap-1 flex-1 py-1.5 cursor-pointer"
            style={{ color: active ? 'var(--bn-accent)' : 'var(--bn-muted)' }}
          >
            <Icon size={18} />
            <span className={`text-xs leading-none ${active ? 'font-bold' : 'font-medium'}`}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
