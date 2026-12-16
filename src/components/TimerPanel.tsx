import React from 'react';
import { useBrew } from '../context/BrewContext';
import { computeDripSchedule, fmtNum, fmtTime, formatGrinderVal } from '../utils/brewCalc';
import { IconBell, IconBellOff, IconCheck, IconDroplet, IconPause, IconPlay, IconReset } from './Icons';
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
  const sched = isDrip ? computeDripSchedule(activeRecipe, totalWater, s.isIced, activeBean, s.doseG) : null;

  const targetSec = isDrip ? sched!.totalSec : activeRecipe.targetMaxSec || 32;
  const progress = Math.min(1, s.elapsedSec / Math.max(1, targetSec));
  const R = 84;
  const CIRC = 2 * Math.PI * R;
  const dashOffset = CIRC * (1 - progress);

  const segCount = 12;
  const filledSegs = Math.min(segCount, Math.round(progress * segCount));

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
    <div className="space-y-4 min-w-0 max-w-full">
      <section className="bn-card p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-[2px] tabular border shrink-0"
                style={{
                  borderColor: 'var(--bn-accent)',
                  background: 'var(--bn-accent-soft)',
                  color: 'var(--bn-accent)'
                }}
              >
                06
              </span>
              <h2 className="text-lg font-bold text-[#f5f5f3] truncate">{activeRecipe.title}</h2>
              {activeRecipe.isAiGenerated && (
                <span
                  className="text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] border shrink-0"
                  style={{
                    borderColor: 'var(--bn-accent)',
                    color: 'var(--bn-accent)',
                    background: 'var(--bn-accent-soft)'
                  }}
                >
                  AI
                </span>
              )}
            </div>
            <div className="text-xs text-[#9a9aa6] mt-1 leading-relaxed break-words">
              {activeBean?.name || '원두 미선택'} · {s.doseG}g · {s.isIced ? 'ICE' : 'HOT'} · {s.tempC}°C ·{' '}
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
            className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold shrink-0"
          >
            {state.soundOn ? <IconBell size={14} /> : <IconBellOff size={14} />}
            <span>{state.soundOn ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Circular SVG Progress Ring */}
        <div className="flex flex-col items-center py-1">
          <div className="relative w-[212px] h-[212px] flex items-center justify-center">
            <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="8"
              />
              <circle
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke="var(--bn-accent)"
                strokeWidth="8"
                strokeLinecap="butt"
                strokeDasharray={CIRC}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 0.35s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <div className="text-[42px] font-bold leading-none tabular tracking-tight text-[#f5f5f3]">
                {fmtTime(s.elapsedSec)}
              </div>
              <div className="text-xs text-[#9a9aa6] tabular mt-2">
                목표{' '}
                {isDrip
                  ? fmtTime(sched!.totalSec)
                  : `${activeRecipe.targetMinSec || 25}~${activeRecipe.targetMaxSec || 32}초`}
              </div>
              <div className="text-sm font-bold tabular mt-1" style={{ color: 'var(--bn-accent)' }}>
                {isDrip
                  ? `${s.doseG}g → ${sched!.hotWater}ml`
                  : `${s.doseG}g → ${fmtNum(targetYieldG, 1)}g${bypassMl > 0 ? ` +${bypassMl}` : ''}`}
              </div>
            </div>
          </div>

          {/* 12-segment Precision Progress Bar */}
          <div className="w-full mt-3.5 space-y-2.5">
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
                          : 'rgba(255,255,255,0.09)'
                    }}
                  />
                );
              })}
            </div>

            {/* Stage Chips (Minimal Outline Style) */}
            {isDrip && sched && sched.steps.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sched.steps.map((st, idx) => {
                  const isDone = s.elapsedSec >= st.endSec;
                  const isCur = curDripStepIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="px-2.5 py-1 text-xs tabular rounded-[2px] flex items-center gap-1 border"
                      style={{
                        borderColor: isCur ? 'var(--bn-accent)' : 'var(--bn-border)',
                        background: isCur ? 'var(--bn-accent-soft)' : 'transparent',
                        color: isCur ? 'var(--bn-accent)' : isDone ? '#f5f5f3' : 'var(--bn-muted)',
                        fontWeight: isCur ? 600 : 400
                      }}
                    >
                      <span>S{idx + 1}</span>
                      <span className="truncate max-w-[96px]">{st.label.split(' ')[0]}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {!isDrip && espPhases.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {espPhases.map((p, idx) => {
                  const isDone = s.elapsedSec >= p.endSec;
                  const isCur = curEspPhaseIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="px-2.5 py-1 text-xs tabular rounded-[2px] flex items-center gap-1 border"
                      style={{
                        borderColor: isCur ? 'var(--bn-accent)' : 'var(--bn-border)',
                        background: isCur ? 'var(--bn-accent-soft)' : 'transparent',
                        color: isCur ? 'var(--bn-accent)' : isDone ? '#f5f5f3' : 'var(--bn-muted)',
                        fontWeight: isCur ? 600 : 400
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
          <div className="bn-subcard p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold" style={{ color: 'var(--bn-accent)' }}>
                {s.elapsedSec >= sched!.totalSec ? '추출 완료 구간' : `현재 단계 · ${activeStep.label}`}
              </div>
              <div className="text-sm text-[#e0e0e6] mt-0.5">{activeStep.tip}</div>
            </div>
            <div className="text-right shrink-0 tabular">
              <div className="text-xs text-[#9a9aa6]">목표 누적</div>
              <div className="text-lg font-bold text-[#f5f5f3]">{activeStep.cumWater}g</div>
            </div>
          </div>
        )}

        {!isDrip && (
          <div className="bn-subcard p-3.5 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#9a9aa6]">압력 · 프리인퓨전</span>
              <span className="font-semibold text-[#f5f5f3]">
                {activeRecipe.pressureNote || `${activeMachine.pressureBar} bar`}
              </span>
            </div>
            {s.preInfusionSec > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#9a9aa6]">기록된 첫 방울 (PI)</span>
                <span className="font-bold tabular" style={{ color: 'var(--bn-accent)' }}>
                  {s.preInfusionSec}초
                </span>
              </div>
            )}
            {bypassMl > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9a9aa6]">
                  {activeRecipe.waterOrder === 'milk_after' ? '권장 스팀 밀크' : '적정 가수량'}
                </span>
                <span className="font-semibold tabular text-[#f5f5f3] text-right">
                  {bypassMl}ml{' '}
                  <span className="text-xs text-[#9a9aa6] font-normal">
                    (
                    {activeRecipe.waterOrder === 'water_first'
                      ? '물 먼저 → 샷 위'
                      : activeRecipe.waterOrder === 'shot_first'
                        ? '샷 먼저 → 물 추가'
                        : '샷 후 우유'}
                    )
                  </span>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Line Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={startOrPauseTimer}
            className="bn-btn-accent flex-1 min-w-[130px] py-3.5 text-base font-bold"
          >
            {s.timerRunning ? <IconPause size={16} /> : <IconPlay size={16} />}
            <span>{s.timerRunning ? '일시정지' : s.elapsedSec > 0 ? '계속하기' : '추출 시작'}</span>
          </button>

          {!isDrip && s.timerRunning && (
            <button
              type="button"
              onClick={markPreInfusion}
              className="bn-btn-ghost px-3 py-3.5 text-sm font-semibold shrink-0"
              title="첫 방울이 떨어진 시점을 기록합니다"
            >
              <IconDroplet size={15} />
              <span>PI</span>
            </button>
          )}

          <button
            type="button"
            onClick={finishBrew}
            className="bn-btn-ghost px-3.5 py-3.5 text-sm font-semibold shrink-0"
          >
            <IconCheck size={15} />
            <span>완료</span>
          </button>

          <button
            type="button"
            onClick={resetTimer}
            className="bn-btn-ghost px-3 py-3.5 text-sm shrink-0"
            title="타이머 초기화"
            aria-label="타이머 초기화"
          >
            <IconReset size={15} />
          </button>
        </div>

        {/* Espresso Actual Yield */}
        {!isDrip && (
          <div className="bn-subcard px-3.5 py-3 flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#e4e4ec]">실제 추출량 (Yield)</div>
              <div className="text-xs text-[#9a9aa6]">
                실제 비율 1:{fmtNum(s.actualYieldG / Math.max(1, s.doseG), 2)}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActualYieldG(Math.max(5, +(s.actualYieldG - 1).toFixed(1)))}
                className="bn-btn-ghost w-9 h-9 text-sm font-bold"
              >
                -
              </button>
              <input
                type="number"
                step="0.5"
                value={s.actualYieldG}
                onChange={(e) => setActualYieldG(Math.max(1, Number(e.target.value) || 0))}
                className="bn-input w-16 text-center text-base font-bold tabular py-1.5"
              />
              <span className="text-sm text-[#9a9aa6]">g</span>
              <button
                type="button"
                onClick={() => setActualYieldG(+(s.actualYieldG + 1).toFixed(1))}
                className="bn-btn-ghost w-9 h-9 text-sm font-bold"
              >
                +
              </button>
            </div>
          </div>
        )}

        {/* Full Step Timeline */}
        {isDrip && sched && sched.steps.length > 0 && (
          <div className="space-y-2 pt-2 border-t min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
            <div className="text-xs font-semibold text-[#9a9aa6] uppercase tracking-wider">전체 푸어 타임라인</div>
            <div className="space-y-1.5 min-w-0">
              {sched.steps.map((st, idx) => {
                const isCur = curDripStepIdx === idx;
                const isDone = s.elapsedSec >= st.endSec;
                return (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 px-3 py-2.5 rounded text-sm transition min-w-0"
                    style={{
                      background: isCur ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                      borderLeft: isCur
                        ? '2px solid var(--bn-accent)'
                        : isDone
                          ? '2px solid var(--bn-sage)'
                          : '2px solid transparent'
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs tabular text-[#9a9aa6] shrink-0">
                          {fmtTime(st.startSec)}~{fmtTime(st.endSec)}
                        </span>
                        <span className={`font-bold break-words ${isDone ? 'text-[#8e8e98]' : 'text-[#f5f5f3]'}`}>
                          {st.label}
                        </span>
                      </div>
                      <div className="text-xs text-[#8e8e98] break-words leading-relaxed mt-0.5">{st.tip}</div>
                    </div>
                    <div className="text-right shrink-0 tabular">
                      {st.pourG > 0 ? (
                        <>
                          <div className="font-bold text-[#f5f5f3]">+{st.pourG}g</div>
                          <div className="text-xs text-[#9a9aa6]">누적 {st.cumWater}g</div>
                        </>
                      ) : (
                        <div className="text-xs text-[#9a9aa6]">대기/드롭</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <TastingCard />
    </div>
  );
};
