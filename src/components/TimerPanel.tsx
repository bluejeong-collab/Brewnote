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
  const totalWater = Math.round(s.doseG * s.ratio);
  const targetYieldG = +(s.doseG * s.ratio).toFixed(1);
  const sched = isDrip ? computeDripSchedule(activeRecipe, totalWater, s.isIced, activeBean, s.doseG) : null;

  const targetSec = isDrip ? sched!.totalSec : activeRecipe.targetMaxSec || 32;
  const progress = Math.min(1, s.elapsedSec / Math.max(1, targetSec));
  const progressPct = Math.round(progress * 100);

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

  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  // 실시간 현재 누적 추출량 계산
  const currentDripWaterG = (() => {
    if (!isDrip || !sched) return 0;
    if (s.timerFinished || s.elapsedSec >= sched.totalSec) return sched.hotWater;
    if (s.elapsedSec <= 0) return 0;
    const idx = curDripStepIdx >= 0 ? curDripStepIdx : 0;
    const st = sched.steps[idx];
    if (!st) return 0;
    const prevCum = idx > 0 ? sched.steps[idx - 1].cumWater : 0;
    const stepRatio = Math.min(1, Math.max(0, (s.elapsedSec - st.startSec) / Math.max(1, st.endSec - st.startSec)));
    return Math.min(sched.hotWater, Math.round(prevCum + st.pourG * stepRatio));
  })();

  const currentEspYieldG = (() => {
    if (isDrip) return 0;
    if (s.timerFinished) return s.actualYieldG || targetYieldG;
    if (s.elapsedSec <= 0) return 0;
    if (s.elapsedSec >= targetSec) return targetYieldG;
    const piEnd =
      espPhases.length > 1 && /프리|pre/i.test(espPhases[0].label)
        ? espPhases[0].endSec
        : Math.min(7, Math.round(targetSec * 0.22));
    if (s.elapsedSec <= piEnd) {
      return +(targetYieldG * 0.08 * (s.elapsedSec / Math.max(1, piEnd))).toFixed(1);
    }
    const flowRatio = (s.elapsedSec - piEnd) / Math.max(1, targetSec - piEnd);
    return +(targetYieldG * (0.08 + 0.92 * Math.min(1, flowRatio))).toFixed(1);
  })();

  const shortActiveStepName = activeStep
    ? activeStep.label.replace(/^\d+차\s*/, '').split(/[(&]/)[0].trim() || activeStep.label.split(' ')[0]
    : '';

  return (
    <div className="space-y-2.5 min-w-0 max-w-full">
      <section
        id="step6-timer-card"
        className="bn-card p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full overflow-hidden"
      >
        {/* Sleek Header */}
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
                title="추출 중 화면이 꺼지지 않도록 유지하며 추출 종료 또는 최대 30분 경과 시 자동 해제됩니다"
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--bn-sage)' }} />
                <span>화면 켜짐 (최대 30분)</span>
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

        {/* Clean Divider-Structured Timer HUD Inside Liquid Glass Sheet */}
        <div className="border-t border-b py-3 space-y-2.5" style={{ borderColor: 'var(--bn-border)' }}>
          <div className="flex items-center justify-between gap-2 min-w-0">
            {/* Left + Center: Elapsed Time + Enlarged Total Target Time & Current/Total Extraction */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="text-[35px] font-extrabold leading-none tabular tracking-tight text-[#ffffff] shrink-0 drop-shadow-sm">
                {fmtTime(s.elapsedSec)}
              </div>
              <div className="tabular leading-tight min-w-0 pl-2.5 border-l" style={{ borderColor: 'var(--bn-border)' }}>
                <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                  <span className="text-[11px] font-medium text-[var(--bn-muted)]">목표</span>
                  <span className="text-[15.5px] font-extrabold text-[#f7f7f9]">
                    {isDrip
                      ? fmtTime(sched!.totalSec)
                      : `${activeRecipe.targetMinSec || 25}~${activeRecipe.targetMaxSec || 32}초`}
                  </span>
                </div>
                <div className="flex items-baseline gap-0.5 mt-1 whitespace-nowrap">
                  {isDrip ? (
                    <>
                      <span
                        className="text-[15.5px] font-extrabold"
                        style={{ color: 'var(--bn-gold, var(--bn-accent))' }}
                      >
                        {currentDripWaterG}g
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--bn-muted)]">
                        {' '}
                        / {sched!.hotWater}g
                      </span>
                    </>
                  ) : (
                    <>
                      <span
                        className="text-[15.5px] font-extrabold"
                        style={{ color: 'var(--bn-gold, var(--bn-accent))' }}
                      >
                        {fmtNum(currentEspYieldG, 1)}g
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--bn-muted)]">
                        {' '}
                        / {fmtNum(targetYieldG, 1)}g
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Active Stage Target (+g & Cumulative g) Separated by Etched Glass Hairline */}
            <div
              className="text-right shrink-0 tabular ml-auto max-w-[126px] pl-3 border-l"
              style={{ borderColor: 'var(--bn-border)' }}
            >
              {isDrip && activeStep ? (
                <>
                  <div
                    className="text-[11px] font-bold truncate"
                    style={{
                      color:
                        s.timerFinished || s.elapsedSec >= sched!.totalSec
                          ? 'var(--bn-sage)'
                          : 'var(--bn-gold, var(--bn-accent))'
                    }}
                  >
                    {s.timerFinished || s.elapsedSec >= sched!.totalSec
                      ? '✓ 추출 완료'
                      : `${curDripStepIdx >= 0 ? `S${curDripStepIdx + 1}` : 'S1'} · ${shortActiveStepName}`}
                  </div>
                  <div className="text-[15px] font-extrabold text-[#ffffff] leading-tight mt-0.5 whitespace-nowrap">
                    {activeStep.pourG > 0 ? (
                      <>
                        <span className="text-[10.5px] font-medium text-[var(--bn-muted)] mr-1">목표</span>
                        <span>+{activeStep.pourG}g</span>
                      </>
                    ) : (
                      <span>드롭 대기</span>
                    )}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--bn-muted)] leading-tight mt-0.5 whitespace-nowrap">
                    누적 <strong className="text-[#f7f7f9]">{activeStep.cumWater}g</strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-bold truncate" style={{ color: 'var(--bn-gold, var(--bn-accent))' }}>
                    {activeEspPhase ? `P${activeEspPhaseIdx + 1} · ${activeEspPhase.label}` : '진행률'}
                  </div>
                  <div className="text-[15px] font-extrabold text-[#ffffff] leading-tight mt-0.5 whitespace-nowrap">
                    목표 {fmtNum(targetYieldG, 1)}g
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--bn-muted)] leading-tight mt-0.5 whitespace-nowrap">
                    {bypassMl > 0 ? `+물 ${bypassMl}ml` : `진행 ${progressPct}%`}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Sleek Ribbon Progress Track + Hairline-Divided Step Extraction Columns */}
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
                    <div key={idx} className="h-[6px] rounded-full overflow-hidden" style={{ background: 'var(--bn-track-bg)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-linear"
                        style={{
                          width: `${segPct}%`,
                          background: isDone
                            ? 'linear-gradient(90deg, var(--bn-sage), color-mix(in srgb, var(--bn-sage) 72%, #ffffff))'
                            : 'linear-gradient(90deg, var(--bn-accent), var(--bn-gold, var(--bn-accent)))',
                          boxShadow:
                            segPct > 0
                              ? isDone
                                ? '0 0 8px rgba(56, 184, 124, 0.45)'
                                : '0 0 10px color-mix(in srgb, var(--bn-accent) 60%, transparent)'
                              : undefined
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div
                className="grid tabular"
                style={{ gridTemplateColumns: `repeat(${sched.steps.length}, minmax(0, 1fr))` }}
              >
                {sched.steps.map((st, idx) => {
                  const isDone = s.timerFinished || s.elapsedSec >= st.endSec;
                  const isCur = !isDone && curDripStepIdx === idx;
                  const compact5 = sched.steps.length >= 5;
                  return (
                    <div
                      key={idx}
                      className={`px-1 py-0.5 text-center min-w-0 ${idx > 0 ? 'border-l' : ''}`}
                      style={{ borderColor: 'var(--bn-border)' }}
                    >
                      <div className="flex items-center justify-center gap-0.5 leading-none">
                        {isDone && (
                          <span className="text-[9.5px] font-extrabold" style={{ color: 'var(--bn-sage)' }}>
                            ✓
                          </span>
                        )}
                        <span
                          className="text-[10px] font-bold"
                          style={{
                            color: isCur
                              ? 'var(--bn-gold, var(--bn-accent))'
                              : isDone
                                ? 'var(--bn-sage)'
                                : 'var(--bn-muted)'
                          }}
                        >
                          S{idx + 1}
                        </span>
                      </div>
                      <div
                        className="text-[12.5px] font-extrabold leading-tight mt-0.5 tracking-tight"
                        style={{ color: isCur ? 'var(--bn-gold, var(--bn-accent))' : 'var(--bn-ink)' }}
                      >
                        {st.pourG > 0 ? `+${st.pourG}g` : '대기'}
                      </div>
                      <div className="text-[9.5px] font-medium text-[var(--bn-muted)] leading-none mt-0.5 tracking-tight truncate">
                        {compact5 ? `${st.cumWater}g` : `누적 ${st.cumWater}g`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : !isDrip && espPhases.length > 0 ? (
            <div
              className="grid gap-1.5 pt-0.5"
              style={{ gridTemplateColumns: `repeat(${espPhases.length}, minmax(0, 1fr))` }}
            >
              {espPhases.map((p, idx) => {
                const isDone = s.timerFinished || s.elapsedSec >= p.endSec;
                const isCur = !isDone && curEspPhaseIdx === idx;
                const segPct = isDone
                  ? 100
                  : s.elapsedSec <= p.startSec
                    ? 0
                    : Math.min(100, ((s.elapsedSec - p.startSec) / Math.max(1, p.endSec - p.startSec)) * 100);
                const isLastPhase = idx === espPhases.length - 1;
                return (
                  <div key={idx} className="space-y-1 min-w-0 tabular">
                    <div className="h-[6px] rounded-full overflow-hidden bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-linear"
                        style={{
                          width: `${segPct}%`,
                          background: isDone
                            ? 'linear-gradient(90deg, var(--bn-sage), color-mix(in srgb, var(--bn-sage) 72%, #ffffff))'
                            : 'linear-gradient(90deg, var(--bn-accent), var(--bn-gold, var(--bn-accent)))'
                        }}
                      />
                    </div>
                    <div
                      className="rounded-[10px] px-2.5 py-1.5 border flex items-center justify-between gap-1"
                      style={{
                        background: isCur ? 'var(--bn-tile-active-bg)' : 'var(--bn-tile-bg)',
                        borderColor: isCur
                          ? 'var(--bn-accent-border)'
                          : isDone
                            ? 'rgba(56, 184, 124, 0.28)'
                            : 'var(--bn-tile-border)',
                        boxShadow: 'var(--bn-tile-rim)'
                      }}
                    >
                      <span
                        className="text-[10px] font-bold truncate"
                        style={{ color: isCur ? 'var(--bn-gold, var(--bn-accent))' : isDone ? 'var(--bn-sage)' : 'var(--bn-muted)' }}
                      >
                        {isDone ? '✓ ' : ''}P{idx + 1} · {p.label}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#ffffff] shrink-0">
                        {isLastPhase ? `${fmtNum(targetYieldG, 1)}g` : p.pressure}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="relative h-2 rounded-full overflow-hidden bg-white/[0.08]">
              <div
                className="h-full rounded-full transition-all duration-300 ease-linear"
                style={{
                  width: `${progress * 100}%`,
                  background: 'linear-gradient(90deg, var(--bn-accent), var(--bn-gold, var(--bn-accent)))'
                }}
              />
            </div>
          )}

          {/* Tactile Controls */}
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={startOrPauseTimer}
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
              onClick={resetTimer}
              className="bn-btn-ghost px-2.5 py-2.5 text-xs shrink-0"
              title="타이머 초기화"
              aria-label="타이머 초기화"
            >
              <IconReset size={14} />
            </button>
          </div>
          <div className="text-[11px] text-[var(--bn-muted)] leading-tight">
            <strong className="text-[#e2e4ec]">추출 시작</strong> 시 화면이 계속 켜져 있으며, 추출 종료 또는 최대 30분 경과 시 자동으로 해제됩니다
          </div>
        </div>

        {/* Full Drip Pour Timeline — Etched Glass Hairline List */}
        {isDrip && sched && sched.steps.length > 0 && (
          <div className="min-w-0">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--bn-muted)] tracking-wide pb-1.5">
              <span>전체 푸어 세부 단계 ({sched.steps.length}단계)</span>
              {s.isIced && sched.iceGrams > 0 && (
                <span className="tabular text-[#7dd3fc]">얼음 {sched.iceGrams}g + 온수 {sched.hotWater}ml</span>
              )}
            </div>
            <div className="divide-y min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
              {sched.steps.map((st, idx) => {
                const isDone = s.timerFinished || s.elapsedSec >= st.endSec;
                const isCur = !isDone && curDripStepIdx === idx;
                return (
                  <div
                    key={idx}
                    className={`flex items-start justify-between gap-2.5 py-2 text-sm transition-all min-w-0 ${
                      isCur ? 'pl-2.5 pr-1.5 border-l-2 rounded-r-lg' : ''
                    }`}
                    style={{
                      background: isCur ? 'var(--bn-accent-soft)' : 'transparent',
                      borderColor: idx === 0 && !isCur ? 'transparent' : isCur ? 'var(--bn-accent)' : 'var(--bn-border)'
                    }}
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <span
                        className="text-[11px] font-extrabold tabular shrink-0 mt-0.5 w-5"
                        style={{
                          color: isCur ? 'var(--bn-accent)' : isDone ? 'var(--bn-sage)' : 'var(--bn-muted)'
                        }}
                      >
                        {isDone ? '✓' : `S${idx + 1}`}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] tabular font-medium text-[var(--bn-muted)] shrink-0">
                            {fmtTime(st.startSec)}~{fmtTime(st.endSec)}
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-bold break-words ${
                              isCur ? 'text-[#ffffff]' : isDone ? 'text-[var(--bn-muted)]' : 'text-[#f5f5f7]'
                            }`}
                          >
                            {st.label}
                          </span>
                          {isCur && (
                            <span
                              className="text-[10px] font-extrabold leading-none"
                              style={{ color: 'var(--bn-gold, var(--bn-accent))' }}
                            >
                              · 진행 중
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--bn-muted)] break-words leading-snug mt-0.5">{st.tip}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular">
                      {st.pourG > 0 ? (
                        <>
                          <div
                            className="text-xs sm:text-sm font-extrabold"
                            style={{ color: isCur ? 'var(--bn-gold, var(--bn-accent))' : 'var(--bn-ink)' }}
                          >
                            +{st.pourG}g
                          </div>
                          <div className="text-[10.5px] text-[var(--bn-muted)]">누적 {st.cumWater}g</div>
                        </>
                      ) : (
                        <div className="text-[11px] text-[var(--bn-muted)]">대기/드롭</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Espresso Full Phase Timeline & Info */}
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
                            style={{ color: isCur ? 'var(--bn-accent)' : isDone ? 'var(--bn-sage)' : 'var(--bn-muted)' }}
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
                          style={{ color: isCur ? 'var(--bn-accent)' : 'var(--bn-ink)' }}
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
