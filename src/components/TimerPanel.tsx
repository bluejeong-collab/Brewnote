import React, { useEffect, useRef, useState } from 'react';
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
    wakeLockActive,
    wakeLockSupported,
    toggleSound,
    startOrPauseTimer,
    resetTimer,
    markPreInfusion,
    finishBrew,
    setActualYieldG
  } = useBrew();

  const s = state.session;
  const isDrip = s.mode === 'drip';
  const hasStarted = s.timerRunning || s.elapsedSec > 0 || s.timerFinished;

  // 기본은 펼쳐진 상태(true), 추출 시작을 누르면 자동으로 접힘(false)
  const [pourStepsExpanded, setPourStepsExpanded] = useState<boolean>(() => !s.timerRunning);
  const prevTimerRunningRef = useRef<boolean>(s.timerRunning);

  useEffect(() => {
    if (!prevTimerRunningRef.current && s.timerRunning) {
      setPourStepsExpanded(false);
    }
    prevTimerRunningRef.current = s.timerRunning;
  }, [s.timerRunning]);

  useEffect(() => {
    if (!s.timerRunning && s.elapsedSec === 0 && !s.timerFinished) {
      setPourStepsExpanded(true);
    }
  }, [activeRecipe.id, s.timerRunning, s.elapsedSec, s.timerFinished]);

  const totalWater = Math.round(s.doseG * s.ratio);
  const targetYieldG = +(s.doseG * s.ratio).toFixed(1);
  const sched = isDrip ? computeDripSchedule(activeRecipe, totalWater, s.isIced, activeBean, s.doseG) : null;

  const targetSec = isDrip ? sched!.totalSec : activeRecipe.targetMaxSec || 32;
  const progress = Math.min(1, s.elapsedSec / Math.max(1, targetSec));

  const curDripStepIdx = isDrip
    ? sched!.steps.findIndex((st) => s.elapsedSec >= st.startSec && s.elapsedSec < st.endSec)
    : -1;
  const activeStepIdx =
    isDrip && sched!.steps.length > 0
      ? curDripStepIdx >= 0
        ? curDripStepIdx
        : s.elapsedSec >= sched!.totalSec
          ? sched!.steps.length - 1
          : 0
      : -1;
  const activeStep = activeStepIdx >= 0 && sched ? sched.steps[activeStepIdx] : null;
  const isDripAllFinished = Boolean(isDrip && sched && (s.timerFinished || s.elapsedSec >= sched.totalSec));

  const espPhases = !isDrip ? activeRecipe.phases || [] : [];
  const curEspPhaseIdx = !isDrip
    ? espPhases.findIndex((p) => s.elapsedSec >= p.startSec && s.elapsedSec < p.endSec)
    : -1;
  const activeEspPhaseIdx =
    !isDrip && espPhases.length > 0
      ? curEspPhaseIdx >= 0
        ? curEspPhaseIdx
        : s.elapsedSec >= targetSec
          ? espPhases.length - 1
          : 0
      : -1;
  const activeEspPhase = activeEspPhaseIdx >= 0 ? espPhases[activeEspPhaseIdx] : null;
  const isEspAllFinished = Boolean(!isDrip && (s.timerFinished || s.elapsedSec >= targetSec));

  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  // 시간 경과에 따라 매초 늘어나지 않고 단계별(Step)로만 합산되는 현재 추출량
  const stepSummedDripWaterG = (() => {
    if (!isDrip || !sched) return 0;
    if (!hasStarted) return 0;
    if (isDripAllFinished) return sched.hotWater;
    const idx = curDripStepIdx >= 0 ? curDripStepIdx : 0;
    return sched.steps[idx]?.cumWater ?? 0;
  })();

  const stepSummedEspYieldG = (() => {
    if (isDrip) return 0;
    if (!hasStarted) return 0;
    if (isEspAllFinished) return s.actualYieldG || targetYieldG;
    if (espPhases.length > 1) {
      const idx = curEspPhaseIdx >= 0 ? curEspPhaseIdx : 0;
      if (idx === 0 && /프리|pre/i.test(espPhases[0].label)) return 0;
      return +(targetYieldG * ((idx + 1) / espPhases.length)).toFixed(1);
    }
    return targetYieldG;
  })();

  const nextDripStepIdx =
    isDrip && sched && activeStepIdx >= 0 && activeStepIdx + 1 < sched.steps.length ? activeStepIdx + 1 : -1;
  const nextDripStep = nextDripStepIdx >= 0 && sched ? sched.steps[nextDripStepIdx] : null;
  const curDripStepRemainingSec =
    isDrip && activeStep
      ? isDripAllFinished
        ? 0
        : hasStarted
          ? Math.max(0, activeStep.endSec - s.elapsedSec)
          : Math.max(0, activeStep.endSec - activeStep.startSec)
      : 0;
  const isDripNextSoon = Boolean(
    isDrip && s.timerRunning && !isDripAllFinished && curDripStepRemainingSec > 0 && curDripStepRemainingSec <= 5
  );

  const nextEspPhaseIdx =
    !isDrip && activeEspPhaseIdx >= 0 && activeEspPhaseIdx + 1 < espPhases.length ? activeEspPhaseIdx + 1 : -1;
  const nextEspPhase = nextEspPhaseIdx >= 0 ? espPhases[nextEspPhaseIdx] : null;
  const curEspPhaseRemainingSec =
    !isDrip && activeEspPhase
      ? isEspAllFinished
        ? 0
        : hasStarted
          ? Math.max(0, activeEspPhase.endSec - s.elapsedSec)
          : Math.max(0, activeEspPhase.endSec - activeEspPhase.startSec)
      : !isDrip
        ? isEspAllFinished
          ? 0
          : Math.max(0, targetSec - s.elapsedSec)
        : 0;
  const isEspNextSoon = Boolean(
    !isDrip && s.timerRunning && !isEspAllFinished && curEspPhaseRemainingSec > 0 && curEspPhaseRemainingSec <= 4
  );

  const handleStartOrPause = () => {
    if (!s.timerRunning) {
      setPourStepsExpanded(false);
    }
    startOrPauseTimer();
  };

  const handleReset = () => {
    resetTimer();
    setPourStepsExpanded(true);
  };

  return (
    <div className="space-y-2.5 min-w-0 max-w-full">
      <section
        id="step6-timer-card"
        className="bn-card p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full overflow-hidden"
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-[11px] font-extrabold px-2 py-0.5 rounded-lg tabular border shrink-0"
                style={{
                  borderColor: 'var(--bn-accent-border)',
                  background: 'var(--bn-accent-soft)',
                  color: 'var(--bn-gold, var(--bn-accent))'
                }}
              >
                06
              </span>
              <h2 className="text-[15.5px] font-bold text-[#f7f7f9] truncate">{activeRecipe.title}</h2>
              {activeRecipe.isAiGenerated && (
                <span
                  className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0"
                  style={{
                    borderColor: 'var(--bn-accent-border)',
                    color: 'var(--bn-gold, var(--bn-accent))',
                    background: 'var(--bn-accent-soft)'
                  }}
                >
                  AI
                </span>
              )}
            </div>
            <div className="text-xs text-[var(--bn-muted)] mt-1 leading-snug truncate">
              {activeBean?.name || '원두 미선택'} · {s.doseG}g · {s.isIced ? 'ICE' : 'HOT'} · {s.tempC}°C ·{' '}
              {isDrip
                ? `${activeDripper.name}${s.pourMethod === 'simpledrip' ? ' + SimpleDrip' : ''}`
                : activeMachine.name}{' '}
              · {formatGrinderVal(activeGrinder, s.grinderValue)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {s.timerRunning && (wakeLockActive || wakeLockSupported) && (
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-1 rounded-full border"
                style={{
                  borderColor: 'rgba(60, 201, 130, 0.45)',
                  background: 'var(--bn-sage-soft)',
                  color: 'var(--bn-sage)'
                }}
                title="추출 중 화면이 꺼지지 않도록 유지하며 추출 종료 시 자동 해제됩니다"
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--bn-sage)' }} />
                <span>화면 켜짐</span>
              </span>
            )}
            <button
              type="button"
              onClick={toggleSound}
              title={state.soundOn ? '단계 알림음 켜짐' : '단계 알림음 꺼짐'}
              className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold shrink-0 !rounded-full"
            >
              {state.soundOn ? <IconBell size={13} /> : <IconBellOff size={13} />}
              <span>{state.soundOn ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Clean Deduplicated Timer HUD */}
        <div className="border-t border-b py-3 space-y-2.5" style={{ borderColor: 'var(--bn-border)' }}>
          {/* 1. Unified 2-Column Hero Clocks: Overall Elapsed vs Current Step Remaining & Next Start */}
          <div className="grid grid-cols-2 gap-2 tabular min-w-0">
            <div className="pr-2 min-w-0">
              <div className="text-[11.5px] font-bold text-[var(--bn-muted)] truncate">
                전체 경과 · 목표{' '}
                <strong className="text-[#f7f7f9]">
                  {isDrip ? fmtTime(sched!.totalSec) : `${activeRecipe.targetMinSec || 25}~${targetSec}초`}
                </strong>
              </div>
              <div className="text-[34px] font-extrabold leading-none tracking-tight text-[#ffffff] mt-1">
                {fmtTime(s.elapsedSec)}
              </div>
              <div className="text-[13px] font-bold text-[var(--bn-muted)] mt-1.5 truncate">
                {isDrip ? (
                  <>
                    물량{' '}
                    <strong
                      className="text-[14.5px] font-extrabold"
                      style={{ color: isDripAllFinished ? 'var(--bn-sage)' : 'var(--bn-accent)' }}
                    >
                      {stepSummedDripWaterG}g
                    </strong>{' '}
                    / {sched!.hotWater}g
                    {s.isIced && sched!.iceGrams > 0 ? ` (+얼음 ${sched!.iceGrams}g)` : ''}
                  </>
                ) : (
                  <>
                    추출{' '}
                    <strong
                      className="text-[14.5px] font-extrabold"
                      style={{ color: isEspAllFinished ? 'var(--bn-sage)' : 'var(--bn-accent)' }}
                    >
                      {fmtNum(stepSummedEspYieldG, 1)}g
                    </strong>{' '}
                    / {fmtNum(targetYieldG, 1)}g
                  </>
                )}
              </div>
            </div>

            <div
              className="pl-3 border-l min-w-0"
              style={{ borderColor: 'var(--bn-border)' }}
            >
              {isDrip && sched ? (
                isDripAllFinished ? (
                  <>
                    <div className="text-[11.5px] font-bold text-[var(--bn-muted)] truncate">추출 상태</div>
                    <div
                      className="text-[28px] font-extrabold leading-none mt-1.5"
                      style={{ color: 'var(--bn-sage)' }}
                    >
                      ✓ 완료
                    </div>
                    <div className="text-[12.5px] font-semibold text-[var(--bn-muted)] mt-2 truncate">
                      물 빠짐 후 드리퍼 분리
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className="text-[11.5px] font-bold truncate"
                      style={{ color: isDripNextSoon ? 'var(--bn-warn)' : 'var(--bn-muted)' }}
                    >
                      {!hasStarted
                        ? '1단계 구간 시간'
                        : isDripNextSoon
                          ? ' 곧 다음 푸어 시작!'
                          : nextDripStep
                            ? '다음 푸어까지'
                            : '추출 종료까지'}
                    </div>
                    <div
                      className={`text-[34px] font-extrabold leading-none tracking-tight mt-1 ${
                        isDripNextSoon ? 'animate-pulse' : ''
                      }`}
                      style={{
                        color: isDripNextSoon
                          ? 'var(--bn-warn)'
                          : hasStarted
                            ? 'var(--bn-accent)'
                            : 'var(--bn-ink)'
                      }}
                    >
                      {fmtTime(curDripStepRemainingSec)}
                    </div>
                    <div className="text-[13px] font-bold text-[var(--bn-muted)] mt-1.5 truncate">
                      {nextDripStep ? (
                        <>
                          다음 <strong className="text-[#ffffff]">{fmtTime(nextDripStep.startSec)}</strong>
                          {nextDripStep.pourG > 0 ? (
                            <>
                              {' '}
                              · <strong style={{ color: 'var(--bn-accent)' }}>+{nextDripStep.pourG}g</strong>
                            </>
                          ) : (
                            ' · 배수'
                          )}
                        </>
                      ) : (
                        <>
                          <strong className="text-[#ffffff]">{fmtTime(sched.totalSec)}</strong> 완료 대기
                        </>
                      )}
                    </div>
                  </>
                )
              ) : isEspAllFinished ? (
                <>
                  <div className="text-[11.5px] font-bold text-[var(--bn-muted)] truncate">추출 상태</div>
                  <div
                    className="text-[28px] font-extrabold leading-none mt-1.5"
                    style={{ color: 'var(--bn-sage)' }}
                  >
                    ✓ 완료
                  </div>
                  <div className="text-[12.5px] font-semibold text-[var(--bn-muted)] mt-2 truncate">
                    실제 추출량 확인 후 기록
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="text-[11.5px] font-bold truncate"
                    style={{ color: isEspNextSoon ? 'var(--bn-warn)' : 'var(--bn-muted)' }}
                  >
                    {!hasStarted
                      ? '1구간 진행 시간'
                      : isEspNextSoon
                        ? ' 곧 다음 구간 전환!'
                        : nextEspPhase
                          ? '다음 구간까지'
                          : '목표 종료까지'}
                  </div>
                  <div
                    className={`text-[34px] font-extrabold leading-none tracking-tight mt-1 ${
                      isEspNextSoon ? 'animate-pulse' : ''
                    }`}
                    style={{
                      color: isEspNextSoon
                        ? 'var(--bn-warn)'
                        : hasStarted
                          ? 'var(--bn-accent)'
                          : 'var(--bn-ink)'
                    }}
                  >
                    {fmtTime(curEspPhaseRemainingSec)}
                  </div>
                  <div className="text-[13px] font-bold text-[var(--bn-muted)] mt-1.5 truncate">
                    {nextEspPhase ? (
                      <>
                        다음 <strong className="text-[#ffffff]">{fmtTime(nextEspPhase.startSec)}</strong> ·{' '}
                        <strong style={{ color: 'var(--bn-accent)' }}>{nextEspPhase.pressure}</strong>
                      </>
                    ) : (
                      <>
                        목표 <strong className="text-[#ffffff]">{fmtTime(targetSec)}</strong> 종료
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 2. Single Clean Current Pouring / Phase Instruction Banner (No Duplicate Timestamps or Grams) */}
          {isDrip && activeStep ? (
            <div
              className="py-2 px-3 rounded-xl border transition-colors"
              style={{
                borderColor: isDripAllFinished
                  ? 'rgba(60, 201, 130, 0.38)'
                  : hasStarted
                    ? 'var(--bn-accent-border)'
                    : 'var(--bn-border)',
                background: isDripAllFinished
                  ? 'var(--bn-sage-soft)'
                  : hasStarted
                    ? 'var(--bn-accent-soft)'
                    : 'var(--bn-subcard)'
              }}
            >
              {isDripAllFinished ? (
                <div className="text-xs sm:text-[13px] font-bold" style={{ color: 'var(--bn-sage)' }}>
                  ✓ 전체 푸어가 끝났습니다 · 아래에서 맛 피드백을 기록하세요
                </div>
              ) : (
                <div className="space-y-0.5">
                  <div className="text-[11.5px] font-extrabold" style={{ color: 'var(--bn-accent)' }}>
                    {hasStarted ? `${activeStepIdx + 1}단계 물 붓기` : '1단계 준비'} · {activeStep.label}
                  </div>
                  <div className="text-[13.5px] sm:text-sm font-bold text-[#f7f7f9] leading-snug break-words">
                    {activeStep.tip || '일정한 속도로 부드럽게 물을 부어주세요'}
                  </div>
                </div>
              )}
            </div>
          ) : (
            !isDrip && (
              <div
                className="py-2 px-3 rounded-xl border transition-colors"
                style={{
                  borderColor: isEspAllFinished
                    ? 'rgba(60, 201, 130, 0.38)'
                    : hasStarted
                      ? 'var(--bn-accent-border)'
                      : 'var(--bn-border)',
                  background: isEspAllFinished
                    ? 'var(--bn-sage-soft)'
                    : hasStarted
                      ? 'var(--bn-accent-soft)'
                      : 'var(--bn-subcard)'
                }}
              >
                <div
                  className="text-[11.5px] font-extrabold"
                  style={{ color: isEspAllFinished ? 'var(--bn-sage)' : 'var(--bn-accent)' }}
                >
                  {isEspAllFinished
                    ? '✓ 에스프레소 추출 완료'
                    : activeEspPhase
                      ? `${activeEspPhaseIdx + 1}구간 · ${activeEspPhase.label}`
                      : '에스프레소 추출 가이드'}
                </div>
                <div className="text-[13.5px] sm:text-sm font-bold text-[#f7f7f9] leading-snug mt-0.5">
                  {activeRecipe.pressureNote || `${activeMachine.pressureBar} bar 균일 압력 추출`}
                </div>
              </div>
            )
          )}

          {/* 3. High-Contrast, Large-Time Step Timeline Bar (Start Time + Pour Grams Only, Zero Clutter) */}
          {isDrip && sched && sched.steps.length > 0 ? (
            <div className="space-y-1.5 pt-0.5">
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${sched.steps.length}, minmax(0, 1fr))` }}
              >
                {sched.steps.map((st, idx) => {
                  const isDone = s.timerFinished || s.elapsedSec >= st.endSec;
                  const segPct = isDone
                    ? 100
                    : s.elapsedSec <= st.startSec
                      ? 0
                      : Math.min(100, ((s.elapsedSec - st.startSec) / Math.max(1, st.endSec - st.startSec)) * 100);
                  return (
                    <div
                      key={idx}
                      className="h-[6px] rounded-full overflow-hidden"
                      style={{ background: 'var(--bn-track-bg)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-linear"
                        style={{
                          width: `${segPct}%`,
                          background: isDone
                            ? 'var(--bn-sage)'
                            : 'linear-gradient(90deg, var(--bn-accent), color-mix(in srgb, var(--bn-accent) 75%, #ff9f43))'
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div
                className="grid tabular rounded-xl overflow-hidden border"
                style={{
                  gridTemplateColumns: `repeat(${sched.steps.length}, minmax(0, 1fr))`,
                  borderColor: 'var(--bn-border)',
                  background: 'var(--bn-subcard)'
                }}
              >
                {sched.steps.map((st, idx) => {
                  const isDone = s.timerFinished || s.elapsedSec >= st.endSec;
                  const isCur = !isDone && hasStarted && curDripStepIdx === idx;
                  const isNext = !isDone && hasStarted && curDripStepIdx >= 0 && idx === curDripStepIdx + 1;
                  const compact5 = sched.steps.length >= 5;
                  return (
                    <div
                      key={idx}
                      className={`px-1 py-2.5 text-center min-w-0 transition-colors ${idx > 0 ? 'border-l' : ''}`}
                      style={{
                        borderColor: 'var(--bn-border)',
                        background: isDone
                          ? 'var(--bn-sage-soft)'
                          : isCur
                            ? 'color-mix(in srgb, var(--bn-accent) 18%, var(--bn-surface))'
                            : isNext
                              ? 'var(--bn-surface)'
                              : 'transparent',
                        boxShadow: isCur
                          ? 'inset 0 2.5px 0 0 var(--bn-accent), inset 0 -2.5px 0 0 var(--bn-accent)'
                          : isNext
                            ? 'inset 0 2px 0 0 color-mix(in srgb, var(--bn-accent) 55%, transparent)'
                            : undefined
                      }}
                    >
                      <div
                        className={`${
                          compact5 ? 'text-[13.5px] sm:text-[14.5px]' : 'text-[15.5px] sm:text-[16.5px]'
                        } font-extrabold leading-none tracking-tight whitespace-nowrap`}
                        style={{
                          color: isDone ? 'var(--bn-sage)' : 'var(--bn-ink)',
                          opacity: !isDone && !isCur && !isNext ? 0.85 : 1
                        }}
                      >
                        {isDone ? `✓ ${fmtTime(st.startSec)}` : fmtTime(st.startSec)}
                      </div>
                      <div
                        className={`${
                          compact5 ? 'text-[12.5px] sm:text-[13.5px]' : 'text-[14px] sm:text-[15px]'
                        } font-extrabold leading-tight mt-1 tracking-tight whitespace-nowrap`}
                        style={{
                          color: isDone
                            ? 'var(--bn-sage)'
                            : isCur
                              ? 'var(--bn-accent)'
                              : 'var(--bn-muted)'
                        }}
                      >
                        {st.pourG > 0 ? `+${st.pourG}g` : '대기'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : !isDrip && espPhases.length > 0 ? (
            <div className="space-y-1.5 pt-0.5">
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${espPhases.length}, minmax(0, 1fr))` }}
              >
                {espPhases.map((p, idx) => {
                  const isDone = s.timerFinished || s.elapsedSec >= p.endSec;
                  const segPct = isDone
                    ? 100
                    : s.elapsedSec <= p.startSec
                      ? 0
                      : Math.min(100, ((s.elapsedSec - p.startSec) / Math.max(1, p.endSec - p.startSec)) * 100);
                  return (
                    <div
                      key={idx}
                      className="h-[6px] rounded-full overflow-hidden"
                      style={{ background: 'var(--bn-track-bg)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-linear"
                        style={{
                          width: `${segPct}%`,
                          background: isDone
                            ? 'var(--bn-sage)'
                            : 'linear-gradient(90deg, var(--bn-accent), color-mix(in srgb, var(--bn-accent) 75%, #ff9f43))'
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div
                className="grid tabular rounded-xl overflow-hidden border"
                style={{
                  gridTemplateColumns: `repeat(${espPhases.length}, minmax(0, 1fr))`,
                  borderColor: 'var(--bn-border)',
                  background: 'var(--bn-subcard)'
                }}
              >
                {espPhases.map((p, idx) => {
                  const isDone = s.timerFinished || s.elapsedSec >= p.endSec;
                  const isCur = !isDone && hasStarted && curEspPhaseIdx === idx;
                  const isNext = !isDone && hasStarted && curEspPhaseIdx >= 0 && idx === curEspPhaseIdx + 1;
                  return (
                    <div
                      key={idx}
                      className={`px-2 py-2.5 text-center min-w-0 transition-colors ${idx > 0 ? 'border-l' : ''}`}
                      style={{
                        borderColor: 'var(--bn-border)',
                        background: isDone
                          ? 'var(--bn-sage-soft)'
                          : isCur
                            ? 'color-mix(in srgb, var(--bn-accent) 18%, var(--bn-surface))'
                            : isNext
                              ? 'var(--bn-surface)'
                              : 'transparent',
                        boxShadow: isCur
                          ? 'inset 0 2.5px 0 0 var(--bn-accent), inset 0 -2.5px 0 0 var(--bn-accent)'
                          : undefined
                      }}
                    >
                      <div
                        className="text-[15px] sm:text-[16px] font-extrabold leading-none whitespace-nowrap"
                        style={{
                          color: isDone ? 'var(--bn-sage)' : 'var(--bn-ink)',
                          opacity: !isDone && !isCur && !isNext ? 0.85 : 1
                        }}
                      >
                        {isDone ? `✓ ${fmtTime(p.startSec)}` : fmtTime(p.startSec)}
                      </div>
                      <div
                        className="text-[12.5px] sm:text-[13.5px] font-extrabold leading-tight mt-1 truncate"
                        style={{
                          color: isDone
                            ? 'var(--bn-sage)'
                            : isCur
                              ? 'var(--bn-accent)'
                              : 'var(--bn-muted)'
                        }}
                      >
                        {p.pressure}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="relative h-2 rounded-full overflow-hidden" style={{ background: 'var(--bn-track-bg)' }}>
              <div
                className="h-full rounded-full transition-all duration-300 ease-linear"
                style={{
                  width: `${progress * 100}%`,
                  background: 'var(--bn-accent)'
                }}
              />
            </div>
          )}

          {/* 4. Tactile Controls */}
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={handleStartOrPause}
              className="bn-btn-accent flex-1 min-w-[120px] py-2.5 text-sm font-bold"
            >
              {s.timerRunning ? <IconPause size={15} /> : <IconPlay size={15} />}
              <span>{s.timerRunning ? '일시정지' : s.elapsedSec > 0 && !s.timerFinished ? '계속하기' : '추출 시작'}</span>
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
              onClick={handleReset}
              className="bn-btn-ghost px-2.5 py-2.5 text-xs shrink-0"
              title="타이머 초기화"
              aria-label="타이머 초기화"
            >
              <IconReset size={14} />
            </button>
          </div>
        </div>

        {/* Collapsible Full Drip Pour Timeline (Default Expanded, Auto-Collapsed on Start) */}
        {isDrip && sched && sched.steps.length > 0 && (
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setPourStepsExpanded((v) => !v)}
              aria-expanded={pourStepsExpanded}
              className="w-full flex items-center justify-between gap-2 py-1 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <span className="text-xs font-bold text-[#f5f5f7]">
                  전체 푸어 세부 단계 ({sched.steps.length}단계)
                </span>
                {s.isIced && sched.iceGrams > 0 && (
                  <span className="text-[11px] tabular font-semibold text-[#7dd3fc]">
                    얼음 {sched.iceGrams}g + 온수 {sched.hotWater}ml
                  </span>
                )}
              </div>
              <span className="bn-pill px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                {pourStepsExpanded ? '접기 ▲' : '펼치기 ▼'}
              </span>
            </button>

            {pourStepsExpanded && (
              <div className="divide-y mt-1.5 border-t min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
                {sched.steps.map((st, idx) => {
                  const isDone = s.timerFinished || s.elapsedSec >= st.endSec;
                  const isCur = !isDone && hasStarted && curDripStepIdx === idx;
                  const isNext = !isDone && hasStarted && curDripStepIdx >= 0 && idx === curDripStepIdx + 1;
                  return (
                    <div
                      key={idx}
                      className={`flex items-start justify-between gap-2.5 py-2 px-2 text-sm transition-all min-w-0 ${
                        isCur || isDone ? 'border-l-2' : ''
                      }`}
                      style={{
                        background: isDone
                          ? 'var(--bn-sage-soft)'
                          : isCur
                            ? 'var(--bn-accent-soft)'
                            : 'transparent',
                        borderColor: isDone
                          ? 'var(--bn-sage)'
                          : isCur
                            ? 'var(--bn-accent)'
                            : 'var(--bn-border)'
                      }}
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <span
                          className="text-[11px] font-extrabold tabular shrink-0 mt-0.5 w-5"
                          style={{
                            color: isDone ? 'var(--bn-sage)' : isCur ? 'var(--bn-accent)' : 'var(--bn-muted)'
                          }}
                        >
                          {isDone ? '✓' : `S${idx + 1}`}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs sm:text-[13px] tabular font-extrabold text-[var(--bn-ink)] shrink-0">
                              {fmtTime(st.startSec)}~{fmtTime(st.endSec)}
                            </span>
                            <span
                              className={`text-xs sm:text-sm font-bold break-words ${
                                isCur ? 'text-[#ffffff]' : 'text-[#f5f5f7]'
                              }`}
                            >
                              {st.label}
                            </span>
                            {isDone && (
                              <span
                                className="text-[10.5px] font-extrabold leading-none"
                                style={{ color: 'var(--bn-sage)' }}
                              >
                                · 완료
                              </span>
                            )}
                            {isCur && (
                              <span
                                className="text-[10.5px] font-extrabold leading-none"
                                style={{ color: 'var(--bn-accent)' }}
                              >
                                · 진행 중
                              </span>
                            )}
                            {isNext && (
                              <span className="text-[10.5px] font-bold leading-none text-[var(--bn-muted)]">
                                · 다음
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--bn-muted)] break-words leading-snug mt-0.5">{st.tip}</div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular">
                        {st.pourG > 0 ? (
                          <div
                            className="text-sm font-extrabold"
                            style={{
                              color: isDone
                                ? 'var(--bn-sage)'
                                : isCur
                                  ? 'var(--bn-accent)'
                                  : 'var(--bn-ink)'
                            }}
                          >
                            +{st.pourG}g
                          </div>
                        ) : (
                          <div className="text-xs text-[var(--bn-muted)]">대기</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Espresso Collapsible Phase Timeline & Info */}
        {!isDrip && (
          <div className="space-y-2.5 min-w-0">
            {espPhases.length > 0 && (
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setPourStepsExpanded((v) => !v)}
                  aria-expanded={pourStepsExpanded}
                  className="w-full flex items-center justify-between gap-2 py-1 text-left cursor-pointer"
                >
                  <span className="text-xs font-bold text-[#f5f5f7]">
                    전체 추출 세부 단계 ({espPhases.length}단계)
                  </span>
                  <span className="bn-pill px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                    {pourStepsExpanded ? '접기 ▲' : '펼치기 ▼'}
                  </span>
                </button>

                {pourStepsExpanded && (
                  <div className="divide-y mt-1.5 border-t min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
                    {espPhases.map((p, idx) => {
                      const isDone = s.timerFinished || s.elapsedSec >= p.endSec;
                      const isCur = !isDone && hasStarted && curEspPhaseIdx === idx;
                      return (
                        <div
                          key={idx}
                          className={`flex items-center justify-between gap-2 py-2 px-2 text-xs sm:text-sm transition min-w-0 ${
                            isCur || isDone ? 'border-l-2' : ''
                          }`}
                          style={{
                            background: isDone
                              ? 'var(--bn-sage-soft)'
                              : isCur
                                ? 'var(--bn-accent-soft)'
                                : 'transparent',
                            borderColor: isDone
                              ? 'var(--bn-sage)'
                              : isCur
                                ? 'var(--bn-accent)'
                                : 'var(--bn-border)'
                          }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="text-[11px] font-bold tabular shrink-0"
                              style={{
                                color: isDone ? 'var(--bn-sage)' : isCur ? 'var(--bn-accent)' : 'var(--bn-muted)'
                              }}
                            >
                              {isDone ? '✓' : `P${idx + 1}`}
                            </span>
                            <span className="text-[11px] tabular text-[#9a9aa6] shrink-0">
                              {p.startSec}~{p.endSec}초
                            </span>
                            <span className="font-bold truncate text-[#f5f5f3]">{p.label}</span>
                          </div>
                          <span
                            className="text-xs font-semibold tabular shrink-0"
                            style={{
                              color: isDone ? 'var(--bn-sage)' : isCur ? 'var(--bn-accent)' : 'var(--bn-ink)'
                            }}
                          >
                            {p.pressure}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {(s.preInfusionSec > 0 || bypassMl > 0) && (
              <div className="bn-subcard space-y-1.5 text-xs sm:text-sm">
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

            {/* Espresso Actual Yield */}
            <div className="bn-subcard flex items-center justify-between gap-2 flex-wrap">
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
