import React from 'react';
import { useBrew } from '../context/BrewContext';
import { FLAVOR_CHIPS } from '../data/defaults';
import { computeDialInAdvice } from '../utils/brewCalc';
import type { SensoryProfile } from '../types';

const FEEDBACK_OPTIONS: Array<{ id: string; label: string; sub: string }> = [
  { id: 'under', label: '시고 밍밍함', sub: '과소추출' },
  { id: 'over', label: '쓰고 떫음', sub: '과다추출' },
  { id: 'weak', label: '연함', sub: '비율 축소' },
  { id: 'strong', label: '진함', sub: '비율 확대' },
  { id: 'channeling', label: '시면서 씀', sub: '채널링' },
  { id: 'balanced', label: '밸런스 우수', sub: '세팅 유지' }
];

const SENSORY_ITEMS: Array<{ key: keyof SensoryProfile; label: string }> = [
  { key: 'acidity', label: '산미' },
  { key: 'sweetness', label: '단맛' },
  { key: 'body', label: '바디' },
  { key: 'bitterness', label: '쓴맛' },
  { key: 'aftertaste', label: '여운' }
];

export const TastingCard: React.FC = () => {
  const {
    state,
    activeBean,
    activeGrinder,
    activeRecipe,
    setRating,
    setTasteFeedback,
    setSensory,
    toggleFlavorChip,
    setSessionNotes,
    setSaveNextDialIn,
    saveBrewLog
  } = useBrew();

  const s = state.session;
  const advice = computeDialInAdvice(state, activeGrinder, activeRecipe);

  return (
    <div className="bn-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.14em] text-[#8e8e98] font-semibold">
            TASTING &amp; DIAL-IN
          </div>
          <h3 className="text-[15px] font-bold text-[#f5f5f3] mt-0.5">맛 피드백 · 다음 추출 자동 반영</h3>
        </div>
        {/* 5-star rating */}
        <div className="flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              className="text-lg leading-none px-0.5 cursor-pointer transition-transform hover:scale-110"
              style={{ color: star <= s.rating ? 'var(--bn-accent)' : '#3a3a44' }}
              aria-label={`${star}점`}
            >
              ★
            </button>
          ))}
        </div>
      </div>

      {/* 6 Taste Feedback Chips */}
      <div className="grid grid-cols-3 gap-1.5">
        {FEEDBACK_OPTIONS.map((opt) => {
          const active = s.tasteFeedback === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTasteFeedback(active ? '' : opt.id)}
              className={`bn-pill px-2.5 py-2 text-left transition ${active ? 'active' : ''}`}
            >
              <div className="text-xs font-semibold leading-tight">{opt.label}</div>
              <div className={`text-[10px] mt-0.5 ${active ? 'opacity-80' : 'text-[#6e6e78]'}`}>{opt.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Real-time Dial-in Prescription */}
      {advice && (
        <div
          className="p-3 rounded space-y-2"
          style={{
            background: 'var(--bn-accent-soft)',
            borderLeft: '2px solid var(--bn-accent)'
          }}
        >
          <div className="text-xs font-semibold text-[#f5f5f3] leading-relaxed">{advice.primary}</div>
          <div className="text-[11px] text-[#c8c8d0] leading-relaxed">{advice.secondary}</div>
          {activeBean && (
            <label className="flex items-center gap-2 pt-1.5 border-t border-white/[0.08] text-[11px] text-[#f5f5f3] cursor-pointer">
              <input
                type="checkbox"
                checked={s.saveNextDialIn}
                onChange={(e) => setSaveNextDialIn(e.target.checked)}
                className="accent-[var(--bn-accent)]"
              />
              <span>
                저장 시 <strong>{activeBean.name}</strong> 다음 추출에 이 분쇄도·수온·비율 자동 반영
              </span>
            </label>
          )}
        </div>
      )}

      {/* 5 Sensory Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
        {SENSORY_ITEMS.map((item) => (
          <div key={item.key} className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#a0a0aa]">{item.label}</span>
              <span className="font-bold tabular text-[#f5f5f3]">{s.sensory[item.key]} / 5</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={s.sensory[item.key]}
              onChange={(e) => setSensory(item.key, Number(e.target.value))}
              className="bn-range"
            />
          </div>
        ))}
      </div>

      {/* Flavor Chips */}
      <div className="space-y-1.5">
        <div className="text-[11px] text-[#8e8e98]">느껴진 향미 (복수 선택)</div>
        <div className="flex flex-wrap gap-1.5">
          {FLAVOR_CHIPS.map((fl) => {
            const active = s.flavors.includes(fl);
            return (
              <button
                key={fl}
                type="button"
                onClick={() => toggleFlavorChip(fl)}
                className={`bn-pill px-2.5 py-1 text-[11px] ${active ? 'active' : ''}`}
              >
                #{fl}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notes + Save */}
      <div className="space-y-2">
        <textarea
          rows={2}
          value={s.notes}
          onChange={(e) => setSessionNotes(e.target.value)}
          placeholder="한 줄 테이스팅 메모 (예: 자스민 향이 화사하고 깔끔한 여운)"
          className="bn-input w-full px-3 py-2 text-xs resize-none"
        />
        <button type="button" onClick={saveBrewLog} className="bn-btn-accent w-full py-2.5 text-sm font-bold">
          추출 기록 저장하기
        </button>
      </div>
    </div>
  );
};
