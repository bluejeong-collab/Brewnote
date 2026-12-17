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
  const progressPct = Math.round(progress * 100);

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

  // Timeline boundary markers (%) along the horizontal progress track
  const stepMarkers = isDrip
    ? (sched?.steps || [])
        .slice(1)
        .map((st) => Math.min(98, Math.max(2, (st.startSec / Math.max(1, targetSec)) * 100)))
    : espPhases
        .slice(1)
        .map((p) => Math.min(98, Math.max(2, (p.startSec / Math.max(1, targetSec)) * 100)));

  return (
    <div className="space-y-4 min-w-0 max-w-full">
      <section className="bn-card p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full overflow-hidden">
        {/* Compact Header */}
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
              <h2 className="text-base sm:text-lg font-bold text-[#f5f5f3] truncate">{activeRecipe.title}</h2>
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
            <div className="text-xs text-[#9a9aa6] mt-0.5 leading-snug truncate">
              {activeBean?.name || '원두 미선택'} · {s.doseG}g · {s.isIced ? 'ICE' : 'HOT'} · {s.tempC}°C ·{' '}
              {isDrip
                ? `${activeDripper.name}${s.pourMethod === 'simpledrip' ? ' + SimpleDrip' : ''}`
                : activeMachine.name}{' '}
              · {formatGrinderVal(activeGrinder, s.grinderValue)}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            title={state.soundOn ? '단계 알림음 켜짐' : '단계 알림음 꺼짐'}
            className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold shrink-0"
          >
            {state.soundOn ? <IconBell size={13} /> : <IconBellOff size={13} />}
            <span>{state.soundOn ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Compact Horizontal Timer HUD (replaces tall circular ring so full timeline stays visible) */}
        <div className="bn-subcard p-3 space-y-2.5">
          <div className="flex items-end justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <div className="text-4xl sm:text-[42px] font-bold leading-none tabular tracking-tight text-[#f5f5f3]">
                {fmtTime(s.elapsedSec)}
              </div>
              <div className="text-xs text-[#9a9aa6] tabular leading-tight">
                <div>
                  목표{' '}
                  <span className="text-[#d4d4dc] font-semibold">
                    {isDrip
                      ? fmtTime(sched!.totalSec)
                      : `${activeRecipe.targetMinSec || 25}~${activeRecipe.targetMaxSec || 32}초`}
                  </span>
                </div>
                <div className="font-bold mt-0.5" style={{ color: 'var(--bn-accent)' }}>
                  {isDrip
                    ? `${s.doseG}g → ${sched!.hotWater}ml`
                    : `${s.doseG}g → ${fmtNum(targetYieldG, 1)}g${bypassMl > 0 ? ` +${bypassMl}` : ''}`}
                </div>
              </div>
            </div>

            {/* Live Target / Active Stage Pill */}
            <div className="text-right shrink-0 tabular">
              {isDrip && activeStep ? (
                <>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--bn-accent)' }}>
                    {s.elapsedSec >= sched!.totalSec
                      ? '추출 완료 구간'
                      : curDripStepIdx >= 0
                        ? `S${curDripStepIdx + 1} · ${activeStep.label.split(' ')[0]}`
                        : `대기 · ${activeStep.label.split(' ')[0]}`}
                  </div>
                  <div className="text-base font-bold text-[#f5f5f3] leading-tight mt-0.5">
                    목표 {activeStep.cumWater}g
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[11px] text-[#9a9aa6]">진행률</div>
                  <div className="text-base font-bold leading-tight mt-0.5" style={{ color: 'var(--bn-accent)' }}>
                    {progressPct}%
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Linear Progress Bar with Stage Boundary Markers */}
          <div className="relative h-2.5 rounded-[2px] overflow-hidden bg-white/[0.08]">
            <div
              className="h-full transition-all duration-300 ease-linear"
              style={{
                width: `${progress * 100}%`,
                background: 'var(--bn-accent)'
              }}
            />
            {stepMarkers.map((pct, idx) => (
              <span
                key={idx}
                className="absolute top-0 bottom-0 w-[1.5px] bg-[#0a0a0c]/85 pointer-events-none"
                style={{ left: `${pct}%` }}
              />
            ))}
          </div>

          {/* Compact Line Controls */}
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={startOrPauseTimer}
              className="bn-btn-accent flex-1 min-w-[120px] py-2.5 text-sm font-bold"
            >
              {s.timerRunning ? <IconPause size={15} /> : <IconPlay size={15} />}
              <span>{s.timerRunning ? '일시정지' : s.elapsedSec > 0 ? '계속하기' : '추출 시작'}</span>
            </button>

            {!isDrip && s.timerRunning && (
              <button
                type="button"
                onClick={markPreInfusion}
                className="bn-btn-ghost px-2.5 py-2.5 text-xs font-semibold shrink-0"
                title="첫 방울이 떨어진 시점을 기록합니다"
              >
                <IconDroplet size={14} />
                <span>PI</span>
              </button>
            )}

            <button
              type="button"
              onClick={finishBrew}
              className={`px-3 py-2.5 text-xs font-semibold shrink-0 ${
                s.timerFinished && !s.timerRunning ? 'bn-pill active' : 'bn-btn-ghost'
              }`}
              title="타이머를 종료하고 현재 세팅을 유지한 채 맛 피드백을 작성합니다"
            >
              <IconCheck size={14} />
              <span>{s.timerFinished && !s.timerRunning ? '추출 완료됨' : '추출 완료'}</span>
            </button>

            <button
              type="button"
              onClick={resetTimer}
              className="bn-btn-ghost px-2.5 py-2.5 text-xs shrink-0"
              title="타이머 초기화"
              aria-label="타이머 초기화"
            >
              <IconReset size={14} />
            </button>
          </div>
          <div className="text-[11px] text-[#8e8e98] leading-snug">
            <strong>추출 완료</strong>를 누르면 타이머만 종료되어 아래에서 피드백을 작성할 수 있습니다. 기록 없이 초기화하려면 맨 하단 <strong>브루잉 추출 완료 (기본값 초기화)</strong>를 눌러주세요.
          </div>
        </div>

        {/* Full Drip Pour Timeline — Immediately Visible Below Compact Timer */}
        {isDrip && sched && sched.steps.length > 0 && (
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#9a9aa6] uppercase tracking-wider">
              <span>전체 푸어 세부 단계 ({sched.steps.length}단계)</span>
              {s.isIced && sched.iceGrams > 0 && (
                <span className="tabular text-[#7dd3fc]">얼음 {sched.iceGrams}g + 온수 {sched.hotWater}ml</span>
              )}
            </div>
            <div className="space-y-1 min-w-0">
              {sched.steps.map((st, idx) => {
                const isCur = curDripStepIdx === idx;
                const isDone = s.elapsedSec >= st.endSec;
                return (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 px-2.5 py-2 rounded text-sm transition min-w-0 border"
                    style={{
                      background: isCur ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                      borderColor: isCur ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                      borderLeftWidth: isCur || isDone ? '3px' : '1px',
                      borderLeftColor: isCur
                        ? 'var(--bn-accent)'
                        : isDone
                          ? 'var(--bn-sage)'
                          : 'var(--bn-border)'
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="text-[11px] font-bold tabular shrink-0"
                          style={{ color: isCur ? 'var(--bn-accent)' : isDone ? 'var(--bn-sage)' : '#9a9aa6' }}
                        >
                          {isDone ? '✓' : `S${idx + 1}`}
                        </span>
                        <span className="text-[11px] tabular text-[#9a9aa6] shrink-0">
                          {fmtTime(st.startSec)}~{fmtTime(st.endSec)}
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-bold break-words ${
                            isCur ? 'text-[#ffffff]' : isDone ? 'text-[#8e8e98]' : 'text-[#f5f5f3]'
                          }`}
                        >
                          {st.label}
                        </span>
                        {isCur && (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border leading-none"
                            style={{
                              borderColor: 'var(--bn-accent)',
                              color: 'var(--bn-accent)',
                              background: 'var(--bn-surface)'
                            }}
                          >
                            진행 중
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#9a9aa6] break-words leading-snug mt-0.5">{st.tip}</div>
                    </div>
                    <div className="text-right shrink-0 tabular">
                      {st.pourG > 0 ? (
                        <>
                          <div
                            className="text-xs sm:text-sm font-bold"
                            style={{ color: isCur ? 'var(--bn-accent)' : '#f5f5f3' }}
                          >
                            +{st.pourG}g
                          </div>
                          <div className="text-[11px] text-[#9a9aa6]">누적 {st.cumWater}g</div>
                        </>
                      ) : (
                        <div className="text-[11px] text-[#9a9aa6]">대기/드롭</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Espresso Full Phase Timeline & Info — Immediately Visible Below Compact Timer */}
        {!isDrip && (
          <div className="space-y-2.5 min-w-0">
            {espPhases.length > 0 && (
              <div className="space-y-1.5 min-w-0">
                <div className="text-[11px] font-semibold text-[#9a9aa6] uppercase tracking-wider">
                  전체 추출 세부 단계 ({espPhases.length}단계)
                </div>
                <div className="space-y-1 min-w-0">
                  {espPhases.map((p, idx) => {
                    const isCur = curEspPhaseIdx === idx;
                    const isDone = s.elapsedSec >= p.endSec;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded text-xs sm:text-sm transition min-w-0 border"
                        style={{
                          background: isCur ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                          borderColor: isCur ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                          borderLeftWidth: isCur || isDone ? '3px' : '1px',
                          borderLeftColor: isCur
                            ? 'var(--bn-accent)'
                            : isDone
                              ? 'var(--bn-sage)'
                              : 'var(--bn-border)'
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="text-[11px] font-bold tabular shrink-0"
                            style={{ color: isCur ? 'var(--bn-accent)' : isDone ? 'var(--bn-sage)' : '#9a9aa6' }}
                          >
                            {isDone ? '✓' : `P${idx + 1}`}
                          </span>
                          <span className="text-[11px] tabular text-[#9a9aa6] shrink-0">
                            {p.startSec}~{p.endSec}초
                          </span>
                          <span className={`font-bold truncate ${isDone ? 'text-[#8e8e98]' : 'text-[#f5f5f3]'}`}>
                            {p.label}
                          </span>
                        </div>
                        <span
                          className="text-xs font-semibold tabular shrink-0"
                          style={{ color: isCur ? 'var(--bn-accent)' : '#d4d4dc' }}
                        >
                          {p.pressure}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bn-subcard p-3 space-y-1.5 text-xs sm:text-sm">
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

            {/* Espresso Actual Yield */}
            <div className="bn-subcard px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-[#e4e4ec]">실제 추출량 (Yield)</div>
                <div className="text-xs text-[#9a9aa6]">
                  실제 비율 1:{fmtNum(s.actualYieldG / Math.max(1, s.doseG), 2)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActualYieldG(Math.max(5, +(s.actualYieldG - 1).toFixed(1)))}
                  className="bn-btn-ghost w-8 h-8 text-sm font-bold"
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
                <span className="text-xs text-[#9a9aa6]">g</span>
                <button
                  type="button"
                  onClick={() => setActualYieldG(+(s.actualYieldG + 1).toFixed(1))}
                  className="bn-btn-ghost w-8 h-8 text-sm font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <TastingCard />
    </div>
  );
};
