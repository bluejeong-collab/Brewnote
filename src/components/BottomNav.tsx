import React from 'react';
import { useBrew } from '../context/BrewContext';
import type { TabId } from '../types';

const MOBILE_TABS: Array<{ id: TabId; label: string; icon: string }> = [
  { id: 'brew', label: '브루잉', icon: '☕' },
  { id: 'recipes', label: '레시피', icon: '📖' },
  { id: 'gear', label: '원두·장비', icon: '🧰' },
  { id: 'logs', label: '기록', icon: '📝' },
  { id: 'settings', label: '설정', icon: '⚙' }
];

export const BottomNav: React.FC = () => {
  const { state, setTab } = useBrew();

  return (
    <nav className="bn-bottom-nav fixed left-0 right-0 bottom-0 z-30 h-[64px] bg-[#0e0e11]/95 backdrop-blur-md border-t border-white/[0.08] items-center justify-around px-1">
      {MOBILE_TABS.map((t) => {
        const active = state.tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="flex flex-col items-center justify-center gap-1 flex-1 py-1.5 cursor-pointer"
            style={{ color: active ? 'var(--bn-accent)' : '#9a9aa6' }}
          >
            <span className="text-base leading-none">{t.icon}</span>
            <span className={`text-xs leading-none ${active ? 'font-bold' : 'font-medium'}`}>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
