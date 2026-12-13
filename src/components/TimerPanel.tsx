import React from 'react';
import { useBrew } from '../context/BrewContext';
import { computeDripSchedule, fmtNum, fmtTime, formatGrinderVal } from '../utils/brewCalc';
import { TastingCard } from './TastingCard';

export const TimerPanel: React.FC = () => {
  const {
    state,
    activeBean,
    activeGrinder,
    activeMachine,
    activeDripper,
    activeRecipe,
    toggleSound,
    setMobileTimerOpen,
    startOrPauseTimer,
    resetTimer,
    markPreInfusion,
    finishBrew,
    setActualYieldG
  } = useBrew();

  const s = state.session;
  const isDrip = s.mode === 'drip';
  const totalWater = Math.round(s.doseG * s.ratio);
  const targetYieldG = +(s.doseG * s.ratio).toFixed(1);
  const sched = isDrip ? computeDripSchedule(activeRecipe, totalWater, s.isIced) : null;

  const targetSec = isDrip ? sched!.totalSec : activeRecipe.targetMaxSec || 32;
  const progress = Math.min(1, s.elapsedSec / Math.max(1, targetSec));
  const R = 84;
  const CIRC = 2 * Math.PI * R;
  const dashOffset = CIRC * (1 - progress);

  // Proposal B 12-segment precision bar
  const segCount = 12;
  const filledSegs = Math.min(segCount, Math.round(progress * segCount));

  // Current drip step or espresso phase
  const curDripStepIdx = isDrip
    ? sched!.steps.findIndex((st) => s.elapsedSec >= st.startSec && s.elapsedSec < st.endSec)
    : -1;
  const activeStep =
    isDrip && sched!.steps.length > 0
      ? curDripStepIdx >= 0
        ? sched!.steps[curDripStepIdx]
        : s.elapsedSec >= sched!.totalSec
          ? sched!.steps[sched!.steps.length - 1]
          : sched!.steps[0]
      : null;

  const espPhases = !isDrip ? activeRecipe.phases || [] : [];
  const curEspPhaseIdx = !isDrip
    ? espPhases.findIndex((p) => s.elapsedSec >= p.startSec && s.elapsedSec < p.endSec)
    : -1;

  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  return (
    <div className="space-y-4">
      {/* Folded back button */}
      <button
        type="button"
        onClick={() => setMobileTimerOpen(false)}
        className="bn-mobile-back-btn items-center gap-1.5 text-xs text-[#8e8e98] hover:text-[#f5f5f3] cursor-pointer"
      >
        <span>←</span>
        <span>추출 세팅으로 돌아가기</span>
      </button>

      {/* Main Timer Card */}
      <div className="bn-card p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#8e8e98] font-semibold">
              {isDrip ? 'HAND DRIP TIMER' : 'ESPRESSO SHOT TIMER'}
            </div>
            <h2 className="text-[16px] font-bold text-[#f5f5f3] truncate mt-0.5">{activeRecipe.title}</h2>
            <div className="text-[11px] text-[#8e8e98] mt-0.5 truncate">
              {activeBean?.name || '원두 미선택'} ·{' '}
              {isDrip
                ? `${activeDripper.name}${s.pourMethod === 'simpledrip' ? ' + SimpleDrip' : ''}`
                : activeMachine.name}{' '}
              · {activeGrinder.name} {formatGrinderVal(activeGrinder, s.grinderValue)}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            title={state.soundOn ? '단계 알림음 켜짐' : '단계 알림음 꺼짐'}
            className="bn-btn-ghost px-2.5 py-1.5 text-xs shrink-0"
          >
            {state.soundOn ? '🔔 ON' : '🔕 OFF'}
          </button>
        </div>

        {/* Original 200x200 Circular SVG Progress Ring */}
        <div className="flex flex-col items-center py-1">
          <div className="relative w-[200px] h-[200px] flex items-center justify-center">
            <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="9"
              />
              <circle
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke="var(--bn-accent)"
                strokeWidth="9"
                strokeLinecap="butt"
                strokeDasharray={CIRC}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 0.35s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <div className="text-[38px] font-bold leading-none tabular tracking-tight text-[#f5f5f3]">
                {fmtTime(s.elapsedSec)}
              </div>
              <div className="text-[11px] text-[#8e8e98] tabular mt-1.5">
                목표{' '}
                {isDrip
                  ? fmtTime(sched!.totalSec)
                  : `${activeRecipe.targetMinSec || 25}~${activeRecipe.targetMaxSec || 32}초`}
              </div>
              <div className="text-[12px] font-semibold tabular mt-1" style={{ color: 'var(--bn-accent)' }}>
                {isDrip
                  ? `${s.doseG}g → ${sched!.hotWater}ml${s.isIced ? ` + 얼음 ${sched!.iceGrams}g` : ''}`
                  : `${s.doseG}g → ${fmtNum(targetYieldG, 1)}g${bypassMl > 0 ? ` + ${bypassMl}ml` : ''}`}
              </div>
            </div>
          </div>

          {/* Proposal B: 12-segment Precision Progress Bar */}
          <div className="w-full mt-3 space-y-2">
            <div className="grid grid-cols-12 gap-1">
              {Array.from({ length: segCount }).map((_, idx) => {
                const isFilled = idx < filledSegs;
                const isHead = s.timerRunning && idx === filledSegs && filledSegs < segCount;
                return (
                  <div
                    key={idx}
                    className="h-1.5 rounded-[1px] transition-colors"
                    style={{
                      background: isFilled
                        ? 'var(--bn-accent)'
                        : isHead
                          ? 'var(--bn-accent-border)'
                          : 'rgba(255,255,255,0.08)'
                    }}
                  />
                );
              })}
            </div>

            {/* Proposal B: Stage Chips (S1/S2 for Drip, P1/P2 for Espresso) */}
            {isDrip && sched && sched.steps.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {sched.steps.map((st, idx) => {
                  const isDone = s.elapsedSec >= st.endSec;
                  const isCur = curDripStepIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="px-2 py-1 text-[10px] tabular rounded-[2px] flex items-center gap-1"
                      style={{
                        background: isCur
                          ? 'var(--bn-accent)'
                          : isDone
                            ? 'var(--bn-accent-soft)'
                            : '#1b1b20',
                        color: isCur ? 'var(--bn-accent-fg)' : isDone ? '#f5f5f3' : '#8e8e98',
                        fontWeight: isCur ? 700 : 500
                      }}
                    >
                      <span>S{idx + 1}</span>
                      <span className="truncate max-w-[82px]">{st.label.split(' ')[0]}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {!isDrip && espPhases.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {espPhases.map((p, idx) => {
                  const isDone = s.elapsedSec >= p.endSec;
                  const isCur = curEspPhaseIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="px-2 py-1 text-[10px] tabular rounded-[2px] flex items-center gap-1"
                      style={{
                        background: isCur
                          ? 'var(--bn-accent)'
                          : isDone
                            ? 'var(--bn-accent-soft)'
                            : '#1b1b20',
                        color: isCur ? 'var(--bn-accent-fg)' : isDone ? '#f5f5f3' : '#8e8e98',
                        fontWeight: isCur ? 700 : 500
                      }}
                    >
                      <span>P{idx + 1}</span>
                      <span>{p.label}</span>
                      <span className="opacity-75">({p.pressure})</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Active step instruction callout */}
        {isDrip && activeStep && (
          <div className="bn-subcard p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--bn-accent)' }}>
                {s.elapsedSec >= sched!.totalSec
                  ? '추출 완료 구간'
                  : `현재 단계 · ${activeStep.label}`}
              </div>
              <div className="text-xs text-[#d6d6dc] mt-0.5">{activeStep.tip}</div>
            </div>
            <div className="text-right shrink-0 tabular">
              <div className="text-[11px] text-[#8e8e98]">목표 누적</div>
              <div className="text-base font-bold text-[#f5f5f3]">{activeStep.cumWater}g</div>
            </div>
          </div>
        )}

        {!isDrip && (
          <div className="bn-subcard p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#8e8e98]">압력 · 프리인퓨전</span>
              <span className="font-semibold text-[#f5f5f3]">
                {activeRecipe.pressureNote || `${activeMachine.pressureBar} bar`}
              </span>
            </div>
            {s.preInfusionSec > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#8e8e98]">기록된 첫 방울 (PI)</span>
                <span className="font-semibold tabular" style={{ color: 'var(--bn-accent)' }}>
                  {s.preInfusionSec}초
                </span>
              </div>
            )}
            {bypassMl > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#8e8e98]">
                  {activeRecipe.waterOrder === 'milk_after' ? '권장 스팀 밀크' : '적정 가수량'}
                </span>
                <span className="font-semibold tabular text-[#f5f5f3]">
                  {bypassMl}ml{' '}
                  <span className="text-[11px] text-[#8e8e98] font-normal">
                    (
                    {activeRecipe.waterOrder === 'water_first'
                      ? '물 먼저 → 샷 위 추출'
                      : activeRecipe.waterOrder === 'shot_first'
                        ? '샷 먼저 → 물 추가'
                        : '샷 추출 후 우유 푸어'}
                    )
                  </span>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startOrPauseTimer}
            className="bn-btn-accent flex-1 py-2.5 text-sm font-bold"
          >
            {s.timerRunning ? '⏸ 일시정지' : s.elapsedSec > 0 ? '▶ 계속하기' : '▶ 추출 시작'}
          </button>

          {!isDrip && s.timerRunning && (
            <button
              type="button"
              onClick={markPreInfusion}
              className="bn-btn-ghost px-3 py-2.5 text-xs font-semibold shrink-0"
              title="첫 방울이 떨어진 시점을 기록합니다"
            >
              💧 첫 방울
            </button>
          )}

          <button
            type="button"
            onClick={finishBrew}
            className="bn-btn-ghost px-3.5 py-2.5 text-xs font-semibold shrink-0"
          >
            ✓ 완료
          </button>

          <button
            type="button"
            onClick={resetTimer}
            className="bn-btn-ghost px-3 py-2.5 text-xs text-[#8e8e98] shrink-0"
            title="타이머 초기화"
          >
            ↺
          </button>
        </div>

        {/* Espresso Actual Yield input */}
        {!isDrip && (
          <div className="bn-subcard px-3 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[#d6d6dc]">실제 추출량 (Yield)</div>
              <div className="text-[11px] text-[#8e8e98]">
                실제 비율 1:{fmtNum(s.actualYieldG / Math.max(1, s.doseG), 2)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActualYieldG(Math.max(5, +(s.actualYieldG - 1).toFixed(1)))}
                className="bn-btn-ghost w-7 h-7 text-xs"
              >
                -
              </button>
              <input
                type="number"
                step="0.5"
                value={s.actualYieldG}
                onChange={(e) => setActualYieldG(Math.max(1, Number(e.target.value) || 0))}
                className="bn-input w-16 text-center text-sm font-bold tabular py-1"
              />
              <span className="text-xs text-[#8e8e98]">g</span>
              <button
                type="button"
                onClick={() => setActualYieldG(+(s.actualYieldG + 1).toFixed(1))}
                className="bn-btn-ghost w-7 h-7 text-xs"
              >
                +
              </button>
            </div>
          </div>
        )}

        {/* Full Step Timeline */}
        {isDrip && sched && sched.steps.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-white/[0.05]">
            <div className="text-[11px] font-semibold text-[#8e8e98] uppercase tracking-wider">
              전체 푸어 타임라인
            </div>
            <div className="space-y-1">
              {sched.steps.map((st, idx) => {
                const isCur = curDripStepIdx === idx;
                const isDone = s.elapsedSec >= st.endSec;
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded text-xs transition"
                    style={{
                      background: isCur ? 'var(--bn-accent-soft)' : '#0f0f12',
                      borderLeft: isCur
                        ? '2px solid var(--bn-accent)'
                        : isDone
                          ? '2px solid var(--bn-sage)'
                          : '2px solid transparent'
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] tabular text-[#8e8e98]">
                          {fmtTime(st.startSec)}~{fmtTime(st.endSec)}
                        </span>
                        <span className={`font-semibold truncate ${isDone ? 'text-[#8e8e98]' : 'text-[#f5f5f3]'}`}>
                          {st.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#787882] truncate mt-0.5">{st.tip}</div>
                    </div>
                    <div className="text-right shrink-0 tabular">
                      {st.pourG > 0 ? (
                        <>
                          <div className="font-bold text-[#f5f5f3]">+{st.pourG}g</div>
                          <div className="text-[10px] text-[#8e8e98]">누적 {st.cumWater}g</div>
                        </>
                      ) : (
                        <div className="text-[11px] text-[#8e8e98]">대기/드롭</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tasting & Dial-In Feedback Card */}
      <TastingCard />
    </div>
  );
};
