import React, { useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { fmtTime } from '../utils/brewCalc';

const FEEDBACK_LABEL: Record<string, string> = {
  under: '시고 밍밍함',
  over: '쓰고 떫음',
  weak: '연함',
  strong: '진함',
  channeling: '시면서 씀',
  balanced: '밸런스 우수'
};

export const LogsTab: React.FC = () => {
  const { state, deleteLog } = useBrew();
  const [filter, setFilter] = useState<'all' | 'drip' | 'espresso'>('all');

  const logs = state.logs.filter((l) => (filter === 'all' ? true : l.category === filter));
  const avgRating =
    state.logs.length > 0
      ? (state.logs.reduce((acc, l) => acc + l.rating, 0) / state.logs.length).toFixed(1)
      : '0.0';
  const totalBeansUsed = Math.round(state.logs.reduce((acc, l) => acc + l.doseG, 0));

  return (
    <div className="space-y-4">
      {/* Summary 3 cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bn-card p-3.5">
          <div className="text-[11px] text-[#8e8e98]">총 추출 기록</div>
          <div className="text-xl font-bold tabular text-[#f5f5f3] mt-1">{state.logs.length}회</div>
        </div>
        <div className="bn-card p-3.5">
          <div className="text-[11px] text-[#8e8e98]">평균 별점</div>
          <div className="text-xl font-bold tabular mt-1" style={{ color: 'var(--bn-accent)' }}>
            ★ {avgRating}
          </div>
        </div>
        <div className="bn-card p-3.5">
          <div className="text-[11px] text-[#8e8e98]">누적 원두 소비</div>
          <div className="text-xl font-bold tabular text-[#f5f5f3] mt-1">{totalBeansUsed}g</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5">
        {(
          [
            ['all', '전체'],
            ['drip', '핸드드립'],
            ['espresso', '에스프레소']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`bn-pill px-3 py-1.5 text-xs ${filter === id ? 'active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Logs List */}
      {logs.length === 0 ? (
        <div className="bn-card p-8 text-center text-xs text-[#8e8e98]">
          아직 저장된 추출 기록이 없습니다. 브루잉 후 맛 피드백을 남겨보세요.
        </div>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => (
            <div key={log.id} className="bn-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px]"
                      style={{ background: 'var(--bn-accent-soft)', color: 'var(--bn-accent)' }}
                    >
                      {log.category === 'drip' ? '핸드드립' : '에스프레소'}
                    </span>
                    <span className="text-[11px] text-[#8e8e98] tabular">
                      {new Date(log.brewedAt).toLocaleString('ko-KR', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                    {log.tasteFeedback && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] text-[#d6d6dc]">
                        {FEEDBACK_LABEL[log.tasteFeedback] || log.tasteFeedback}
                      </span>
                    )}
                  </div>
                  <h3 className="text-[14px] font-bold text-[#f5f5f3]">
                    {log.beanName} · <span className="font-medium text-[#b8b8c2]">{log.recipeTitle}</span>
                  </h3>
                  <div className="text-xs text-[#8e8e98] tabular mt-0.5">
                    {log.equipmentName} · {log.grinderName} {log.grinderSetting} · {log.doseG}g → {log.yieldG}
                    {log.category === 'drip' ? 'ml' : 'g'}
                    {log.bypassWaterMl > 0 ? ` (+${log.bypassWaterMl}ml)` : ''} · {log.tempC}°C ·{' '}
                    {fmtTime(log.totalTimeSec)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold tabular" style={{ color: 'var(--bn-accent)' }}>
                    {'★'.repeat(log.rating)}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteLog(log.id)}
                    className="text-[10px] text-[#6e6e78] hover:text-[#e03e36] mt-1 cursor-pointer"
                  >
                    삭제
                  </button>
                </div>
              </div>

              {log.flavors.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {log.flavors.map((fl, idx) => (
                    <span key={idx} className="px-2 py-0.5 text-[10px] rounded-[2px] bg-white/[0.06] text-[#d6d6dc]">
                      #{fl}
                    </span>
                  ))}
                </div>
              )}

              {log.notes && <p className="text-xs text-[#d6d6dc] leading-relaxed">{log.notes}</p>}

              {log.suggestedAction && (
                <div className="text-[11px] text-[#a0a0aa] bg-[#0f0f12] px-2.5 py-1.5 rounded">
                  💡 다이얼링 인 처방: {log.suggestedAction}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
