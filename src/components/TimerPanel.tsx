import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { BROTH_LIQUID_PRESETS, DEFAULT_BROTH_LIQUID_COLOR } from '../data/defaults';
import { computeDripSchedule, fmtNum, fmtTime, formatGrinderVal } from '../utils/brewCalc';
import { normalizeHex } from '../utils/color';
import { DripperCarafeSvg, EditionCtaButton, RollingClock } from './EditionUi';
import { IconBell, IconBellOff, IconCheck, IconDroplet, IconPause, IconPlay, IconReset } from './Icons';
import { TastingCard } from './TastingCard';

const BROTH_BUBBLE_SPECS: Array<[number, number, number, number, number]> = [
  [10, 6, 2.2, 0.1, 7],
  [20, 8, 2.8, 0.6, -6],
  [31, 5, 2.0, 1.1, 5],
  [42, 9, 3.1, 0.3, -8],
  [53, 6, 2.4, 1.5, 6],
  [64, 7, 2.6, 0.8, -5],
  [74, 5, 2.1, 1.8, 7],
  [84, 8, 2.9, 0.4, -7],
  [91, 6, 2.3, 1.2, 5],
  [15, 5, 2.5, 1.9, -4],
  [48, 7, 2.7, 2.1, 8],
  [69, 6, 2.2, 1.4, -6]
];

const BrothWaveSvg: React.FC = () => (
  <>
    <svg viewBox="0 0 240 16" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,8 Q30,0 60,8 T120,8 T180,8 T240,8 L240,16 L0,16 Z" fill="currentColor" />
    </svg>
    <svg viewBox="0 0 240 16" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,8 Q30,0 60,8 T120,8 T180,8 T240,8 L240,16 L0,16 Z" fill="currentColor" />
    </svg>
  </>
);

interface UnifiedTimelineStep {
  idx: number;
  startSec: number;
  endSec: number;
  mainVal: string;
  shortLabel: string;
  tip: string;
  cumRatio: number;
  isDone: boolean;
  isCur: boolean;
  isNext: boolean;
  segPct: number;
}

interface GuideConveyorRowData {
  id: string;
  pillText?: string;
  titleText: string;
  tipText: string;
  waterMain: string;
  waterSub: string;
  emphasized: boolean;
  tone: 'accent' | 'warn' | 'sage' | 'muted';
  pulsePill?: boolean;
  spotlightBox?: boolean;
}

const renderGuideConveyorRow = (
  row: GuideConveyorRowData,
  animateWaterPop = false,
  animateSpotlight = false
) => {
  const toneColor =
    row.tone === 'sage'
      ? 'var(--bn-sage)'
      : row.tone === 'warn'
        ? 'var(--bn-warn)'
        : row.tone === 'accent'
          ? 'var(--bn-accent)'
          : 'var(--bn-muted)';

  const pillBg =
    row.tone === 'sage'
      ? 'var(--bn-sage-soft)'
      : row.tone === 'warn'
        ? 'var(--bn-warn-soft)'
        : row.emphasized
          ? 'var(--bn-accent-soft)'
          : 'var(--bn-surface)';

  return (
    <div
      className={`bn-guide-morph-row flex items-start justify-between gap-3 rounded-xl ${
        row.spotlightBox ? 'px-2.5 py-2 border' : 'px-0 py-0 border border-transparent'
      } ${animateSpotlight ? 'bn-guide-spotlight-enter' : ''}`}
      style={
        row.spotlightBox
          ? {
              background:
                'linear-gradient(135deg, color-mix(in srgb, var(--bn-warn) 13%, transparent), color-mix(in srgb, var(--bn-accent) 10%, transparent))',
              borderColor: 'color-mix(in srgb, var(--bn-warn) 42%, var(--bn-border))',
              boxShadow: '0 8px 20px -10px color-mix(in srgb, var(--bn-warn) 38%, transparent)'
            }
          : undefined
      }
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          {row.pillText && (
            <span
              className={`bn-guide-morph-text font-extrabold rounded-full tabular ${
                row.emphasized ? 'text-[11px] px-2 py-0.5' : 'text-[10px] px-1.5 py-0.5'
              } ${row.pulsePill ? 'animate-pulse' : ''}`}
              style={{
                background: pillBg,
                color: toneColor
              }}
            >
              {row.pillText}
            </span>
          )}
          <span
            className={`bn-guide-morph-text ${
              row.emphasized ? 'text-[13px] sm:text-sm font-extrabold' : 'text-[11px] font-semibold truncate'
            }`}
            style={{ color: toneColor }}
          >
            {row.titleText}
          </span>
        </div>
        <div
          className={`bn-guide-morph-text leading-snug break-words ${
            row.emphasized
              ? 'text-[14.5px] sm:text-[15.5px] font-extrabold text-[var(--bn-ink)] mt-1'
              : 'text-xs font-normal text-[var(--bn-muted)] mt-0.5'
          }`}
        >
          {row.tipText}
        </div>
      </div>
      {row.waterMain && (
        <div className={`shrink-0 text-right tabular pl-1 ${animateWaterPop ? 'bn-conveyor-water-pop' : ''}`}>
          <div
            className={`bn-guide-morph-text leading-none ${
              row.emphasized ? 'text-[17px] sm:text-lg font-black' : 'text-xs font-semibold leading-tight'
            }`}
            style={{ color: toneColor }}
          >
            {row.waterMain}
          </div>
          {row.waterSub && (
            <div
              className={`bn-guide-morph-text leading-tight ${
                row.emphasized
                  ? 'text-[11px] font-bold text-[var(--bn-muted)] mt-1'
                  : 'text-[10px] text-[var(--bn-dim)] mt-0.5'
              }`}
            >
              {row.waterSub}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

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
  const edition = state.designEdition || 'lumina';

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

  const isAllFinished = isDrip ? isDripAllFinished : isEspAllFinished;
  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  // 단계별(Step) 합산 현재 추출량 (시간에 따라 매초 증가하지 않음)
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
  const dripSoonThresholdSec = activeStep
    ? Math.min(10, Math.max(4, activeStep.endSec - activeStep.startSec - 4))
    : 10;
  const isDripNextSoon = Boolean(
    isDrip &&
      hasStarted &&
      !isDripAllFinished &&
      curDripStepRemainingSec > 0 &&
      curDripStepRemainingSec <= dripSoonThresholdSec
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
  const espPhaseDurSec = activeEspPhase ? activeEspPhase.endSec - activeEspPhase.startSec : targetSec;
  const espSoonThresholdSec = espPhaseDurSec <= 12 ? Math.max(3, Math.floor(espPhaseDurSec / 2)) : 10;
  const isEspNextSoon = Boolean(
    !isDrip &&
      hasStarted &&
      !isEspAllFinished &&
      curEspPhaseRemainingSec > 0 &&
      curEspPhaseRemainingSec <= espSoonThresholdSec
  );

  const curRemainingSec = isDrip ? curDripStepRemainingSec : curEspPhaseRemainingSec;
  const isNextSoon = isDrip ? isDripNextSoon : isEspNextSoon;

  const curStepProgress = (() => {
    if (isAllFinished) return 1;
    if (isDrip && activeStep) {
      if (!hasStarted) return 0;
      return Math.min(1, Math.max(0, (s.elapsedSec - activeStep.startSec) / Math.max(1, activeStep.endSec - activeStep.startSec)));
    }
    if (!isDrip && activeEspPhase) {
      if (!hasStarted) return 0;
      return Math.min(1, Math.max(0, (s.elapsedSec - activeEspPhase.startSec) / Math.max(1, activeEspPhase.endSec - activeEspPhase.startSec)));
    }
    return progress;
  })();

  const timelineItems: UnifiedTimelineStep[] = isDrip && sched
    ? sched.steps.map((st, idx) => {
        const isDone = s.timerFinished || s.elapsedSec >= st.endSec;
        const isCur = !isDone && hasStarted && curDripStepIdx === idx;
        const isNext = !isDone && hasStarted && curDripStepIdx >= 0 && idx === curDripStepIdx + 1;
        const rawPct =
          !hasStarted || s.elapsedSec < st.startSec
            ? 0
            : ((s.elapsedSec - st.startSec) / Math.max(1, st.endSec - st.startSec)) * 100;
        const segPct = isDone ? 100 : isCur ? Math.min(100, Math.max(s.timerRunning ? 5 : 0, rawPct)) : 0;
        return {
          idx,
          startSec: st.startSec,
          endSec: st.endSec,
          mainVal: st.pourG > 0 ? `+${st.pourG}g` : '대기',
          shortLabel: st.label,
          tip: st.tip || '일정한 속도로 부드럽게 물을 부어주세요',
          cumRatio: st.cumWater / Math.max(1, sched.hotWater),
          isDone,
          isCur,
          isNext,
          segPct
        };
      })
    : espPhases.map((p, idx) => {
        const isDone = s.timerFinished || s.elapsedSec >= p.endSec;
        const isCur = !isDone && hasStarted && curEspPhaseIdx === idx;
        const isNext = !isDone && hasStarted && curEspPhaseIdx >= 0 && idx === curEspPhaseIdx + 1;
        const rawPct =
          !hasStarted || s.elapsedSec < p.startSec
            ? 0
            : ((s.elapsedSec - p.startSec) / Math.max(1, p.endSec - p.startSec)) * 100;
        const segPct = isDone ? 100 : isCur ? Math.min(100, Math.max(s.timerRunning ? 5 : 0, rawPct)) : 0;
        return {
          idx,
          startSec: p.startSec,
          endSec: p.endSec,
          mainVal: p.pressure,
          shortLabel: p.label,
          tip: activeRecipe.pressureNote || `${activeMachine.pressureBar} bar 균일 압력 추출`,
          cumRatio: (idx + 1) / Math.max(1, espPhases.length),
          isDone,
          isCur,
          isNext,
          segPct
        };
      });

  const targetTimeText = isDrip ? fmtTime(sched!.totalSec) : `${activeRecipe.targetMinSec || 25}~${targetSec}초`;
  const currentVolumeNum = isDrip ? `${stepSummedDripWaterG}g` : `${fmtNum(stepSummedEspYieldG, 1)}g`;
  const totalVolumeNum = isDrip ? `${sched!.hotWater}g` : `${fmtNum(targetYieldG, 1)}g`;
  const activePhaseHeading = isAllFinished
    ? '✓ 전체 추출 완료'
    : isDrip && activeStep
      ? `${hasStarted ? `${activeStepIdx + 1}단계 진행` : '1단계 준비'} · ${activeStep.label}`
      : activeEspPhase
        ? `${activeEspPhaseIdx + 1}구간 · ${activeEspPhase.label}`
        : '에스프레소 추출 가이드';
  const activePhaseTip = isAllFinished
    ? '추출이 완료되었습니다 · 아래에서 맛 피드백을 기록하세요'
    : isDrip && activeStep
      ? activeStep.tip || '일정한 속도로 부드럽게 물을 부어주세요'
      : activeRecipe.pressureNote || `${activeMachine.pressureBar} bar 균일 압력 추출`;

  const nextStartHeadline = isAllFinished
    ? '✓ 모든 단계 완료'
    : isDrip && sched
      ? nextDripStep
        ? `다음 ${fmtTime(nextDripStep.startSec)} · ${nextDripStep.pourG > 0 ? `+${nextDripStep.pourG}g` : '배수'}`
        : `${fmtTime(sched.totalSec)} 종료 대기`
      : nextEspPhase
        ? `다음 ${fmtTime(nextEspPhase.startSec)} · ${nextEspPhase.pressure}`
        : `목표 ${fmtTime(targetSec)} 종료`;

  const hasNextPhaseOrStep = isDrip ? Boolean(nextDripStep) : Boolean(nextEspPhase);
  const curStageIdx = isAllFinished ? 999 : isDrip ? Math.max(0, activeStepIdx) : Math.max(0, activeEspPhaseIdx);
  // 다음 단계 전환 10초 전(`곧 전환`)이 켜지면 하단 다음 단계가 메인으로 화면 전환됨
  const isNextSpotlightActive = Boolean(!isAllFinished && hasNextPhaseOrStep && isNextSoon);

  // 우측 끝 물 용량(현재 단계 / 다음 단계) 표시 데이터
  const curStepWaterMain = isAllFinished
    ? totalVolumeNum
    : isDrip && activeStep
      ? activeStep.pourG > 0
        ? `+${activeStep.pourG}g`
        : '배수 대기'
      : activeEspPhase
        ? activeEspPhase.pressure
        : totalVolumeNum;

  const curStepWaterSub = isAllFinished
    ? '추출 완료'
    : isDrip && activeStep
      ? `누적 ${activeStep.cumWater}g`
      : `목표 ${totalVolumeNum}`;

  const nextStepStartSec =
    isDrip && nextDripStep ? nextDripStep.startSec : nextEspPhase ? nextEspPhase.startSec : 0;

  const nextStepTitleLabel =
    isDrip && nextDripStep
      ? `${nextDripStepIdx + 1}단계 · ${nextDripStep.label}`
      : nextEspPhase
        ? `${nextEspPhaseIdx + 1}구간 · ${nextEspPhase.label}`
        : '';

  const nextPhaseTip =
    isDrip && nextDripStep
      ? nextDripStep.tip || '일정한 속도로 부드럽게 물을 부어주세요'
      : nextEspPhase
        ? `${nextEspPhase.pressure} · ${activeRecipe.pressureNote || `${activeMachine.pressureBar} bar 균일 압력 추출`}`
        : '';

  const nextStepWaterMain =
    isDrip && nextDripStep
      ? nextDripStep.pourG > 0
        ? `+${nextDripStep.pourG}g`
        : '배수 대기'
      : nextEspPhase
        ? nextEspPhase.pressure
        : null;

  const nextStepWaterSub =
    isDrip && nextDripStep
      ? `누적 ${nextDripStep.cumWater}g`
      : nextEspPhase
        ? `${fmtTime(nextEspPhase.startSec)} 구간`
        : null;

  // 단계별 상단(현재 단계) / 하단(다음 단계) 슬롯 구성:
  // - 평소(시작 전 & 단계 진행 중 종료 10초 전 이전): 상단 현재 단계가 메인 강조(크고 볼드), 하단 다음 단계는 보조 미리보기
  // - 전환 10초 전(`곧 전환` 표시 시점): 상단 현재 단계는 작게 축소되고, 하단 다음 단계가 메인(크고 볼드 + 스포트라이트)으로 화면 전환
  // - 실제 다음 단계 시작 시점(00:00 도달): 방금 메인으로 커져 있던 하단 단계가 메인 크기 그대로 상단으로 승격되고, 새 다음 단계가 하단에 미리보기로 진입
  const curStepDisplayTitle =
    isDrip && activeStep
      ? `${activeStepIdx + 1}단계 · ${activeStep.label}`
      : activeEspPhase
        ? `${activeEspPhaseIdx + 1}구간 · ${activeEspPhase.label}`
        : activePhaseHeading;

  const topGuideRow: GuideConveyorRowData = isAllFinished
    ? {
        id: 'done',
        pillText: '추출 완료',
        titleText: '전체 추출 세션 종료',
        tipText: activePhaseTip,
        waterMain: curStepWaterMain,
        waterSub: curStepWaterSub,
        emphasized: true,
        tone: 'sage'
      }
    : isNextSpotlightActive
      ? {
          id: `step-${curStageIdx}`,
          titleText: `현재 · ${activePhaseHeading}`,
          tipText: activePhaseTip,
          waterMain: curStepWaterMain,
          waterSub: curStepWaterSub,
          emphasized: false,
          tone: 'muted'
        }
      : {
          id: `step-${curStageIdx}`,
          pillText: !hasStarted
            ? '첫 단계 준비'
            : !hasNextPhaseOrStep
              ? '마지막 단계'
              : isDrip
                ? `${curStageIdx + 1}단계 진행 중`
                : `${curStageIdx + 1}구간 진행 중`,
          titleText: curStepDisplayTitle,
          tipText: activePhaseTip,
          waterMain: curStepWaterMain,
          waterSub: curStepWaterSub,
          emphasized: true,
          tone: !hasNextPhaseOrStep && isNextSoon ? 'warn' : 'accent',
          pulsePill: !hasNextPhaseOrStep && isNextSoon && s.timerRunning
        };

  const bottomGuideRow: GuideConveyorRowData | null = isAllFinished
    ? null
    : hasNextPhaseOrStep
      ? {
          id: `step-${curStageIdx + 1}`,
          pillText: isNextSpotlightActive
            ? `곧 전환 · ${fmtTime(curRemainingSec)}`
            : `다음 ${fmtTime(nextStepStartSec)}`,
          titleText: nextStepTitleLabel,
          tipText: nextPhaseTip,
          waterMain: nextStepWaterMain || '',
          waterSub: nextStepWaterSub || '',
          emphasized: isNextSpotlightActive,
          tone: isNextSpotlightActive ? 'warn' : 'muted',
          pulsePill: isNextSpotlightActive && s.timerRunning,
          spotlightBox: isNextSpotlightActive
        }
      : timelineItems.length > 1
        ? {
            id: 'finish-wait',
            pillText: isNextSoon ? `곧 종료 · ${fmtTime(curRemainingSec)}` : `종료 ${fmtTime(targetSec)}`,
            titleText: isDrip ? '드로우다운 & 추출 마무리' : '목표 추출 종료 대기',
            tipText: '추출이 마무리되면 아래에서 맛 피드백을 기록하세요',
            waterMain: `총 ${totalVolumeNum}`,
            waterSub: '목표 추출량',
            emphasized: false,
            tone: isNextSoon ? 'warn' : 'muted',
            pulsePill: isNextSoon && s.timerRunning
          }
        : null;

  // 단계 전환(3D 컨베이어) 및 10초 전 곧 전환(스포트라이트 메인 포커스 전환) 애니메이션 상태
  const stageIdentity = `${activeRecipe.id}:${s.mode}`;
  const prevIdentityRef = useRef<string>(stageIdentity);
  const prevStageIdxRef = useRef<number>(curStageIdx);
  const prevSpotlightRef = useRef<boolean>(isNextSpotlightActive);
  const prevTopSnapshotRef = useRef<GuideConveyorRowData>(topGuideRow);
  const conveyorTimerRef = useRef<number | null>(null);

  const [exitingTopRow, setExitingTopRow] = useState<GuideConveyorRowData | null>(null);
  const [conveyorTick, setConveyorTick] = useState<number>(0);
  const [spotlightTick, setSpotlightTick] = useState<number>(0);
  const [conveyorGlaring, setConveyorGlaring] = useState<boolean>(false);

  useLayoutEffect(() => {
    if (prevIdentityRef.current !== stageIdentity) {
      prevIdentityRef.current = stageIdentity;
      prevStageIdxRef.current = curStageIdx;
      prevSpotlightRef.current = isNextSpotlightActive;
      prevTopSnapshotRef.current = topGuideRow;
      if (conveyorTimerRef.current !== null) {
        window.clearTimeout(conveyorTimerRef.current);
        conveyorTimerRef.current = null;
      }
      setExitingTopRow(null);
      setConveyorTick(0);
      setSpotlightTick(0);
      setConveyorGlaring(false);
      return;
    }

    if (curStageIdx > prevStageIdxRef.current) {
      // 다음 단계 시작(00:00): 직전 상단은 위로 퇴장, 직전 하단(이미 메인 크기)은 그대로 상단으로 승격, 새 다음 단계가 하단 진입
      setExitingTopRow(prevTopSnapshotRef.current);
      setConveyorTick((n) => n + 1);
      setConveyorGlaring(true);
      if (conveyorTimerRef.current !== null) {
        window.clearTimeout(conveyorTimerRef.current);
      }
      conveyorTimerRef.current = window.setTimeout(() => {
        conveyorTimerRef.current = null;
        setExitingTopRow(null);
        setConveyorGlaring(false);
      }, 620);
    } else if (curStageIdx < prevStageIdxRef.current) {
      // 초기화(Reset) 시 즉시 정돈
      if (conveyorTimerRef.current !== null) {
        window.clearTimeout(conveyorTimerRef.current);
        conveyorTimerRef.current = null;
      }
      setExitingTopRow(null);
      setConveyorTick(0);
      setSpotlightTick(0);
      setConveyorGlaring(false);
    } else if (!prevSpotlightRef.current && isNextSpotlightActive) {
      // 종료 10초 전(`곧 전환`) 진입 시: 하단 다음 단계가 메인으로 부각되며 글레어 & 탄성 팝 실행
      setSpotlightTick((n) => n + 1);
      setConveyorGlaring(true);
      if (conveyorTimerRef.current !== null) {
        window.clearTimeout(conveyorTimerRef.current);
      }
      conveyorTimerRef.current = window.setTimeout(() => {
        conveyorTimerRef.current = null;
        setConveyorGlaring(false);
      }, 620);
    }

    prevStageIdxRef.current = curStageIdx;
    prevSpotlightRef.current = isNextSpotlightActive;
    prevTopSnapshotRef.current = topGuideRow;
  }, [stageIdentity, curStageIdx, isNextSpotlightActive, topGuideRow]);

  useEffect(() => {
    return () => {
      if (conveyorTimerRef.current !== null) {
        window.clearTimeout(conveyorTimerRef.current);
      }
    };
  }, []);

  const isAnimatingStepShift = conveyorTick > 0 && exitingTopRow !== null;

  // 2번 브루잉 방법 가이드 영역 (평소 현재 단계 메인 -> 10초 전 곧 전환 시 다음 단계 메인 모핑 -> 단계 전환 시 3D 컨베이어 승격)
  const brewingMethodContent = (
    <div className="bn-conveyor-stage">
      {exitingTopRow && (
        <div key={`exit-${conveyorTick}`} aria-hidden="true" className="bn-conveyor-exit-up">
          {renderGuideConveyorRow(exitingTopRow, false, false)}
        </div>
      )}

      <div className="space-y-2">
        <div
          key={`top-${topGuideRow.id}-${conveyorTick}`}
          className={conveyorTick > 0 ? 'bn-conveyor-promote-up' : undefined}
        >
          {renderGuideConveyorRow(topGuideRow, conveyorTick > 0 && topGuideRow.emphasized, false)}
        </div>

        {bottomGuideRow && (
          <>
            <div
              key={`div-${conveyorTick}`}
              className={`border-t ${conveyorTick > 0 ? 'bn-conveyor-divider-wipe' : ''}`}
              style={{ borderColor: 'var(--bn-border)' }}
            />
            <div
              key={`bot-${bottomGuideRow.id}-${conveyorTick}`}
              className={conveyorTick > 0 ? 'bn-conveyor-enter-bottom' : undefined}
            >
              {renderGuideConveyorRow(
                bottomGuideRow,
                (conveyorTick > 0 && bottomGuideRow.emphasized) ||
                  (spotlightTick > 0 && isNextSpotlightActive),
                spotlightTick > 0 && isNextSpotlightActive
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const startBtnLabel = s.timerRunning
    ? '일시정지'
    : s.elapsedSec > 0 && !s.timerFinished
      ? '계속하기'
      : '추출 시작';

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

  // Header status badges (Wake Lock + Sound)
  const statusPills = (
    <div className="flex items-center gap-1.5 shrink-0">
      {(wakeLockActive || (s.timerRunning && wakeLockSupported)) && (
        <span
          className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-1 rounded-full border"
          style={{
            borderColor: 'rgba(60, 201, 130, 0.45)',
            background: 'var(--bn-sage-soft)',
            color: 'var(--bn-sage)'
          }}
          title="추출·기록 단계 화면 켜짐 유지 중"
        >
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--bn-sage)' }} />
          <span>화면 켜짐</span>
        </span>
      )}
      <button
        type="button"
        onClick={toggleSound}
        title={state.soundOn ? '단계 알림음 켜짐' : '단계 알림음 꺼짐'}
        className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold shrink-0"
      >
        {state.soundOn ? <IconBell size={13} /> : <IconBellOff size={13} />}
        <span>{state.soundOn ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );

  // Secondary Tactile Buttons (PI / Finish / Reset)
  const secondaryActionButtons = (
    <div className="flex items-center gap-1.5 shrink-0">
      {!isDrip && s.timerRunning && (
        <button
          type="button"
          onClick={markPreInfusion}
          className="bn-btn-ghost px-2.5 py-2 text-xs font-semibold"
          title="첫 방울(PI) 시점 기록"
        >
          <IconDroplet size={14} />
          <span>PI</span>
        </button>
      )}
      <button
        type="button"
        onClick={finishBrew}
        className={`px-3 py-2 text-xs font-bold ${
          s.timerFinished && !s.timerRunning ? 'bn-pill active' : 'bn-btn-ghost'
        }`}
        title="타이머만 종료하고 맛 피드백 작성"
      >
        <IconCheck size={14} />
        <span>{s.timerFinished && !s.timerRunning ? '완료됨' : '추출 완료'}</span>
      </button>
      <button
        type="button"
        onClick={handleReset}
        className="bn-btn-ghost px-2.5 py-2 text-xs"
        title="타이머 초기화"
        aria-label="타이머 초기화"
      >
        <IconReset size={14} />
      </button>
    </div>
  );

  // Shared Collapsible Detailed Steps & Espresso Yield Controls
  const collapsibleDetailsAndEspressoExtras = (
    <>
      {timelineItems.length > 0 && (
        <div className="pt-2.5 border-t min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
          <button
            type="button"
            onClick={() => setPourStepsExpanded((v) => !v)}
            aria-expanded={pourStepsExpanded}
            className="w-full flex items-center justify-between gap-2 py-1 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="text-xs font-bold text-[var(--bn-ink)]">
                {isDrip ? `전체 푸어 세부 단계 (${timelineItems.length}단계)` : `전체 추출 세부 단계 (${timelineItems.length}구간)`}
              </span>
              {isDrip && sched && s.isIced && sched.iceGrams > 0 && (
                <span className="text-[11px] tabular font-semibold" style={{ color: 'var(--bn-accent)' }}>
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
              {timelineItems.map((item) => (
                <div
                  key={item.idx}
                  className={`flex items-start justify-between gap-2.5 py-2 px-2 text-sm transition-all min-w-0 ${
                    item.isCur || item.isDone ? 'border-l-2' : ''
                  }`}
                  style={{
                    background: item.isDone
                      ? 'var(--bn-sage-soft)'
                      : item.isCur
                        ? 'var(--bn-accent-soft)'
                        : 'transparent',
                    borderColor: item.isDone
                      ? 'var(--bn-sage)'
                      : item.isCur
                        ? 'var(--bn-accent)'
                        : 'var(--bn-border)'
                  }}
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <span
                      className="text-[11px] font-extrabold tabular shrink-0 mt-0.5 w-5"
                      style={{
                        color: item.isDone ? 'var(--bn-sage)' : item.isCur ? 'var(--bn-accent)' : 'var(--bn-muted)'
                      }}
                    >
                      {item.isDone ? '✓' : `S${item.idx + 1}`}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-[13px] tabular font-extrabold text-[var(--bn-ink)] shrink-0">
                          {fmtTime(item.startSec)}~{fmtTime(item.endSec)}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-[var(--bn-ink)] break-words">
                          {item.shortLabel}
                        </span>
                        {item.isDone && (
                          <span className="text-[10.5px] font-extrabold" style={{ color: 'var(--bn-sage)' }}>
                            · 완료
                          </span>
                        )}
                        {item.isCur && (
                          <span className="text-[10.5px] font-extrabold" style={{ color: 'var(--bn-accent)' }}>
                            · 진행 중
                          </span>
                        )}
                        {item.isNext && (
                          <span className="text-[10.5px] font-bold text-[var(--bn-muted)]">· 다음</span>
                        )}
                      </div>
                      {isDrip && (
                        <div className="text-xs text-[var(--bn-muted)] break-words leading-snug mt-0.5">{item.tip}</div>
                      )}
                    </div>
                  </div>
                  <div
                    className="text-sm font-extrabold tabular shrink-0"
                    style={{
                      color: item.isDone ? 'var(--bn-sage)' : item.isCur ? 'var(--bn-accent)' : 'var(--bn-ink)'
                    }}
                  >
                    {item.mainVal}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!isDrip && (
        <div className="space-y-2.5 pt-2 border-t min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
          {(s.preInfusionSec > 0 || bypassMl > 0) && (
            <div className="space-y-1.5 text-xs sm:text-sm">
              {s.preInfusionSec > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--bn-muted)]">기록된 첫 방울 (PI)</span>
                  <span className="font-bold tabular" style={{ color: 'var(--bn-accent)' }}>
                    {s.preInfusionSec}초
                  </span>
                </div>
              )}
              {bypassMl > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--bn-muted)]">
                    {activeRecipe.waterOrder === 'milk_after' ? '권장 스팀 밀크' : '적정 가수량'}
                  </span>
                  <span className="font-semibold tabular text-[var(--bn-ink)] text-right">
                    {bypassMl}ml (
                    {activeRecipe.waterOrder === 'water_first'
                      ? '물 먼저 → 샷 위'
                      : activeRecipe.waterOrder === 'shot_first'
                        ? '샷 먼저 → 물 추가'
                        : '샷 후 우유'}
                    )
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-semibold text-[var(--bn-ink)]">실제 추출량 (Yield)</div>
              <div className="text-xs text-[var(--bn-muted)]">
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
              <span className="text-xs text-[var(--bn-muted)]">g</span>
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
    </>
  );

  const equipmentLine = `${activeBean?.name || '원두 미선택'} · ${s.doseG}g · ${s.isIced ? 'ICE' : 'HOT'} · ${s.tempC}°C · ${
    isDrip ? `${activeDripper.name}${s.pourMethod === 'simpledrip' ? ' + SimpleDrip' : ''}` : activeMachine.name
  } · ${formatGrinderVal(activeGrinder, s.grinderValue)}`;

  // =========================================================================
  // LAYOUT 1: LUMINA IRIDESCENCE (DEFAULT — PROPOSAL C)
  // Circular Prism Dial Ring + Brewing Method Preview Card + Floating Step Cards + Halo Rim CTA
  // =========================================================================
  if (edition === 'lumina') {
    const ringR = 78;
    const ringCirc = 2 * Math.PI * ringR;
    const ringOffset = ringCirc * (1 - progress);
    const totalTickCount = 48;
    const litTicks = Math.round(progress * totalTickCount);

    return (
      <div className="space-y-2.5 min-w-0 max-w-full">
        <section id="step6-timer-card" className="bn-card p-4 sm:p-5 space-y-3.5 min-w-0 max-w-full">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full tabular border shrink-0"
                  style={{
                    borderColor: 'var(--bn-accent-border)',
                    background: 'var(--bn-accent-soft)',
                    color: 'var(--bn-accent)'
                  }}
                >
                  06 · PRISM STAGE
                </span>
                <h2 className="text-base font-extrabold text-[var(--bn-ink)] truncate">{activeRecipe.title}</h2>
              </div>
              <div className="text-xs text-[var(--bn-muted)] mt-1 truncate">{equipmentLine}</div>
            </div>
            {statusPills}
          </div>

          {/* Centerpiece: Circular Iridescent Prism Chrono Ring + Brewing Method Guide Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            {/* Circular Prism Chrono Dial */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center py-0.5">
              <div className="relative w-[206px] h-[206px] flex items-center justify-center">
                {/* Ambient Prism Halo Glow Behind Ring */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3 rounded-full blur-xl opacity-45"
                  style={{
                    background: 'conic-gradient(from 180deg, #06b6d4, #4f46e5, #9333ea, #ec4899, #06b6d4)'
                  }}
                />
                <svg viewBox="0 0 206 206" className="w-full h-full relative z-10">
                  <defs>
                    <linearGradient id="bnLuminaDialGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#06b6d4" />
                      <stop offset="48%" stopColor="#4f46e5" />
                      <stop offset="100%" stopColor="#ec4899" />
                    </linearGradient>
                  </defs>

                  {/* Outer 48 Radial Watch Ticks */}
                  {Array.from({ length: totalTickCount }).map((_, i) => {
                    const deg = (i / totalTickCount) * 360 - 90;
                    const rad = (deg * Math.PI) / 180;
                    const isMajor = i % 4 === 0;
                    const r1 = isMajor ? 92 : 94;
                    const r2 = 99;
                    const x1 = 103 + r1 * Math.cos(rad);
                    const y1 = 103 + r1 * Math.sin(rad);
                    const x2 = 103 + r2 * Math.cos(rad);
                    const y2 = 103 + r2 * Math.sin(rad);
                    const lit = i <= litTicks && hasStarted;
                    return (
                      <line
                        key={i}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={lit ? '#6366f1' : 'var(--bn-border)'}
                        strokeWidth={isMajor ? 1.8 : 1.1}
                        strokeLinecap="round"
                        opacity={lit ? 0.95 : 0.7}
                      />
                    );
                  })}

                  {/* Inner Frosted Dial Plate */}
                  <circle
                    cx="103"
                    cy="103"
                    r={ringR}
                    fill="var(--bn-subcard)"
                    stroke="var(--bn-border)"
                    strokeWidth="7"
                  />

                  {/* Glowing Iridescent Progress Arc */}
                  <circle
                    cx="103"
                    cy="103"
                    r={ringR}
                    fill="none"
                    stroke="url(#bnLuminaDialGrad)"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 103 103)"
                    className="transition-[stroke-dashoffset] duration-700 ease-linear"
                  />
                </svg>

                {/* Dial Center Readout */}
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-5 tabular">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--bn-muted)]">
                    목표 {targetTimeText}
                  </span>
                  <div className="bn-hero-clock text-[38px] font-black leading-none tracking-tight text-[var(--bn-ink)] mt-1">
                    {fmtTime(s.elapsedSec)}
                  </div>
                  <div
                    className={`text-xs font-extrabold mt-1.5 truncate max-w-[140px] ${
                      isNextSoon ? 'animate-pulse' : ''
                    }`}
                    style={{
                      color: isAllFinished
                        ? 'var(--bn-sage)'
                        : isNextSoon
                          ? 'var(--bn-warn)'
                          : 'var(--bn-accent)'
                    }}
                  >
                    {isAllFinished ? '✓ 추출 완료' : `남은 ${fmtTime(curRemainingSec)}`}
                  </div>
                  <div className="text-[11.5px] font-bold text-[var(--bn-muted)] mt-0.5">
                    <strong style={{ color: 'var(--bn-ink)' }}>{currentVolumeNum}</strong> / {totalVolumeNum}
                  </div>
                </div>
              </div>
            </div>

            {/* 2번: 브루잉 방법 가이드 카드 (Live Pour Graph 제거로 공간 확보 + 3D 컨베이어 단계 전환 & 우측 끝 물 용량) */}
            <div
              className={`lg:col-span-7 rounded-2xl px-3.5 py-3 border transition-all duration-300 ${
                conveyorGlaring ? 'bn-conveyor-glare' : ''
              }`}
              style={{
                background: 'var(--bn-subcard)',
                borderColor: isAnimatingStepShift || hasStarted ? 'var(--bn-accent-border)' : 'var(--bn-border-strong)',
                boxShadow: isAnimatingStepShift
                  ? '0 12px 28px -10px color-mix(in srgb, var(--bn-accent) 42%, transparent)'
                  : undefined
              }}
            >
              {brewingMethodContent}
            </div>
          </div>

          {/* Separated Floating Crystal Prism Step Cards (Matches Proposal C Bottom Step Row) */}
          {timelineItems.length > 0 && (
            <div
              className="grid gap-2 tabular"
              style={{
                gridTemplateColumns: `repeat(${timelineItems.length}, minmax(0, 1fr))`
              }}
            >
              {timelineItems.map((it) => (
                <div
                  key={it.idx}
                  className="relative overflow-hidden rounded-2xl px-2 py-2.5 border text-left transition-all min-w-0"
                  style={{
                    borderColor: it.isCur ? 'var(--bn-accent-border)' : 'var(--bn-border-strong)',
                    background: 'var(--bn-subcard)',
                    boxShadow: it.isCur ? '0 8px 20px -8px rgba(99, 102, 241, 0.32)' : undefined
                  }}
                >
                  {it.segPct > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-700 ease-linear"
                      style={{
                        width: `${it.segPct}%`,
                        background: it.isDone
                          ? 'linear-gradient(90deg, color-mix(in srgb, var(--bn-sage) 18%, transparent), color-mix(in srgb, var(--bn-sage) 28%, transparent))'
                          : 'linear-gradient(90deg, rgba(79,70,229,0.20) 0%, rgba(236,72,153,0.28) 100%)',
                        borderRight: it.isCur && it.segPct < 99.5 ? '2px solid #ec4899' : undefined
                      }}
                    />
                  )}
                  <div className="relative z-10 min-w-0 text-center">
                    <div
                      className="bn-step-clock text-sm sm:text-[15px] font-black leading-none whitespace-nowrap"
                      style={{ color: it.isDone ? 'var(--bn-sage)' : 'var(--bn-ink)' }}
                    >
                      {it.isDone ? `✓ ${fmtTime(it.startSec)}` : fmtTime(it.startSec)}
                    </div>
                    <div
                      className="text-xs font-extrabold whitespace-nowrap mt-1"
                      style={{
                        color: it.isDone ? 'var(--bn-sage)' : it.isCur ? 'var(--bn-accent)' : 'var(--bn-muted)'
                      }}
                    >
                      {it.mainVal}
                    </div>
                    <div className="text-[10.5px] text-[var(--bn-muted)] font-medium truncate mt-0.5">
                      {it.shortLabel}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Centered Iridescent Halo Rim CTA Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
            <EditionCtaButton onClick={handleStartOrPause} size="lg" className="flex-1 min-w-[160px]">
              <span
                className="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0"
                style={{
                  background: 'linear-gradient(135deg, #4f46e5, #ec4899)',
                  color: '#ffffff'
                }}
              >
                {s.timerRunning ? <IconPause size={12} /> : <IconPlay size={12} />}
              </span>
              <span>{s.timerRunning ? '세션 일시정지' : s.elapsedSec > 0 && !s.timerFinished ? '세션 계속하기' : '푸어 세션 시작'}</span>
            </EditionCtaButton>
            {secondaryActionButtons}
          </div>

          {collapsibleDetailsAndEspressoExtras}
        </section>

        <TastingCard />
      </div>
    );
  }

  // =========================================================================
  // LAYOUT 2: ATELIER ROASTERY (PROPOSAL A)
  // 0.5px Magazine Hairline Spread + Editorial Serif Clocks + Vertical Rising Bar Columns + Split-Arrow CTA
  // =========================================================================
  if (edition === 'atelier') {
    return (
      <div className="space-y-2.5 min-w-0 max-w-full">
        <section id="step6-timer-card" className="bn-card !p-0 overflow-hidden min-w-0 max-w-full">
          {/* Editorial Top Masthead Rule */}
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--bn-border)' }}
          >
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.18em]" style={{ color: 'var(--bn-accent)' }}>
                EDITION N°06 · {isDrip ? activeDripper.name : activeMachine.name} · {s.tempC}°C
              </div>
              <h2 className="text-lg font-bold text-[var(--bn-ink)] truncate mt-0.5">{activeRecipe.title}</h2>
            </div>
            {statusPills}
          </div>

          {/* 0.5px Asymmetric Book Spread: Left Clocks & Sketch | Right Rising Vertical Column Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Editorial Page */}
            <div
              className="lg:col-span-6 p-4 space-y-3 border-b lg:border-b-0 lg:border-r flex flex-col justify-between"
              style={{ borderColor: 'var(--bn-border)' }}
            >
              <div className="space-y-2.5">
                <div className="flex items-end justify-between gap-3 tabular">
                  <div>
                    <div className="text-[11px] font-medium text-[var(--bn-muted)]">
                      전체 경과 · 목표 {targetTimeText}
                    </div>
                    <div className="bn-hero-clock text-[46px] sm:text-[52px] font-bold leading-none text-[var(--bn-ink)] mt-0.5">
                      {fmtTime(s.elapsedSec)}
                    </div>
                  </div>
                  <div className="text-right pb-0.5">
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: isNextSoon ? 'var(--bn-warn)' : 'var(--bn-muted)' }}
                    >
                      {isAllFinished ? '추출 상태' : nextStartHeadline}
                    </div>
                    <div
                      className={`bn-hero-countdown text-[34px] sm:text-[38px] font-bold leading-none mt-1 ${
                        isNextSoon ? 'animate-pulse' : ''
                      }`}
                      style={{
                        color: isAllFinished ? 'var(--bn-sage)' : 'var(--bn-accent)'
                      }}
                    >
                      {isAllFinished ? '완료' : fmtTime(curRemainingSec)}
                    </div>
                  </div>
                </div>

                {/* Botanical Green Ratio Pill (Matches Proposal A's `1:15 RATIO · 20g / 300g` Pill) */}
                <div>
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase"
                    style={{
                      background: 'var(--bn-sage)',
                      color: '#fbf8f2'
                    }}
                  >
                    1:{s.ratio} RATIO · {currentVolumeNum} / {totalVolumeNum}
                  </span>
                </div>
              </div>

              {/* Lower-Left Editorial Dripper Line-Art Sketch + Active Pouring Instruction */}
              <div
                className="pt-3 border-t flex items-start gap-3"
                style={{ borderColor: 'var(--bn-border)' }}
              >
                <div
                  className="w-12 h-14 rounded-[4px] border flex items-center justify-center shrink-0 mt-0.5"
                  style={{
                    background: 'var(--bn-surface)',
                    borderColor: 'var(--bn-border)',
                    color: 'var(--bn-ink)'
                  }}
                >
                  <DripperCarafeSvg className="w-9 h-11" />
                </div>
                <div className="min-w-0 flex-1">{brewingMethodContent}</div>
              </div>
            </div>

            {/* Right Editorial Page: Vertical Rising Water-Level Column Chart (Matches Proposal A 1:1) */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              {timelineItems.length > 0 && (
                <div
                  className="grid divide-x flex-1 min-h-[168px]"
                  style={{
                    gridTemplateColumns: `repeat(${timelineItems.length}, minmax(0, 1fr))`,
                    borderColor: 'var(--bn-border)'
                  }}
                >
                  {timelineItems.map((it) => {
                    // Ascending column maximum height (46% -> 100%) just like Proposal A's cumulative bar chart
                    const maxColPct = Math.round(38 + it.cumRatio * 62);
                    const filledPct = Math.round((maxColPct * (it.isDone ? 100 : it.isCur ? Math.max(18, it.segPct) : 14)) / 100);
                    return (
                      <div
                        key={it.idx}
                        className="px-2 pt-3 pb-2.5 flex flex-col justify-between items-center text-center min-w-0"
                        style={{ borderColor: 'var(--bn-border)' }}
                      >
                        {/* Vertical Rising Bar Column */}
                        <div className="w-full max-w-[46px] h-[94px] flex items-end justify-center mx-auto">
                          <div
                            className="w-full rounded-t-[3px] relative overflow-hidden transition-all duration-700"
                            style={{
                              height: `${maxColPct}%`,
                              background: 'var(--bn-surface)',
                              border: '1px solid var(--bn-border)'
                            }}
                          >
                            <div
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 transition-[height] duration-700 ease-linear"
                              style={{
                                height: `${it.isDone ? 100 : it.isCur ? it.segPct : 0}%`,
                                background: it.isDone
                                  ? 'color-mix(in srgb, var(--bn-sage) 24%, transparent)'
                                  : 'color-mix(in srgb, var(--bn-accent) 26%, transparent)'
                              }}
                            />
                            {/* Terracotta Meniscus Top Cap Bar */}
                            <div
                              aria-hidden="true"
                              className="absolute inset-x-0 top-0 h-[4px]"
                              style={{
                                background: it.isDone
                                  ? 'var(--bn-sage)'
                                  : it.isCur || filledPct > 0
                                    ? 'var(--bn-accent)'
                                    : 'var(--bn-border-strong)',
                                opacity: it.isDone || it.isCur ? 1 : 0.45
                              }}
                            />
                          </div>
                        </div>

                        {/* Serif Timestamp & Gram Caption Below Column */}
                        <div className="mt-2 tabular">
                          <div
                            className="bn-step-clock text-[16px] sm:text-[17px] font-bold leading-none"
                            style={{
                              color: it.isDone
                                ? 'var(--bn-sage)'
                                : it.isCur
                                  ? 'var(--bn-accent)'
                                  : 'var(--bn-ink)'
                            }}
                          >
                            {fmtTime(it.startSec)}
                          </div>
                          <div
                            className="text-xs font-bold mt-1"
                            style={{
                              color: it.isDone
                                ? 'var(--bn-sage)'
                                : it.isCur
                                  ? 'var(--bn-accent)'
                                  : 'var(--bn-muted)'
                            }}
                          >
                            {it.mainVal}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Editorial Action Strip with Detached Split-Arrow CTA */}
              <div
                className="px-4 py-3 border-t flex items-center justify-between gap-2 flex-wrap"
                style={{ borderColor: 'var(--bn-border)', background: 'var(--bn-subcard)' }}
              >
                <EditionCtaButton
                  onClick={handleStartOrPause}
                  size="md"
                  trailingSymbol={s.timerRunning ? 'II' : '→'}
                >
                  <span>{startBtnLabel}</span>
                </EditionCtaButton>
                {secondaryActionButtons}
              </div>
            </div>
          </div>

          <div className="px-4 pb-3.5">{collapsibleDetailsAndEspressoExtras}</div>
        </section>

        <TastingCard />
      </div>
    );
  }

  // =========================================================================
  // LAYOUT 3A: SOFT PUCK (EDITION D — from kids-time-manager)
  // Neumorphic 3D Bevel Wells + Raised Puck Progress Thumb + Orange LED Step Tiles
  // =========================================================================
  if (edition === 'puck') {
    const pct = Math.min(100, Math.max(0, isAllFinished ? 100 : progress * 100));

    return (
      <div className="space-y-2.5 min-w-0 max-w-full bn-panel-enter">
        <section id="step6-timer-card" className="bn-card p-4 sm:p-5 space-y-3.5 min-w-0 max-w-full">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--bn-muted)]">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    background: 'var(--bn-puck-led, #ff6a2b)',
                    boxShadow: '0 0 7px var(--bn-puck-led, #ff6a2b)'
                  }}
                />
                <span>06 · SOFT PUCK TIMER</span>
              </div>
              <h2 className="text-base font-extrabold text-[var(--bn-ink)] truncate mt-0.5">{activeRecipe.title}</h2>
              <div className="text-[11.5px] text-[var(--bn-muted)] truncate">{equipmentLine}</div>
            </div>
            {statusPills}
          </div>

          {/* Inset 3D Bevel Hero Display Well */}
          <div className="bn-puck-well p-4 space-y-3.5 tabular">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--bn-muted)]">
                  목표 {targetTimeText} · {formatGrinderVal(activeGrinder, s.grinderValue)}
                </div>
                <div className="bn-hero-clock text-[42px] sm:text-[48px] font-black leading-none tracking-tight text-[var(--bn-ink)] mt-1">
                  {fmtTime(s.elapsedSec)}
                </div>
              </div>
              <div className="text-right min-w-0">
                <div
                  className={`text-sm font-extrabold ${isNextSoon ? 'animate-pulse' : ''}`}
                  style={{
                    color: isAllFinished
                      ? 'var(--bn-sage)'
                      : isNextSoon
                        ? 'var(--bn-warn)'
                        : 'var(--bn-puck-led, #ff6a2b)'
                  }}
                >
                  {isAllFinished ? '✓ 추출 완료' : `남은 ${fmtTime(curRemainingSec)}`}
                </div>
                <div className="text-xs font-bold text-[var(--bn-muted)] mt-1">
                  <strong style={{ color: 'var(--bn-ink)' }}>{currentVolumeNum}</strong> / {totalVolumeNum}
                </div>
                <div className="text-[11px] font-semibold text-[var(--bn-dim)] mt-0.5">
                  {Math.round(pct)}% 진행
                </div>
              </div>
            </div>

            {/* Soft Puck Progress Bar with Circular Raised Thumb Cap */}
            <div className="bn-puck-progress-track">
              <div className="bn-puck-progress-fill" style={{ width: `${Math.max(hasStarted ? 4 : 0, pct)}%` }} />
            </div>
          </div>

          {/* Active Pour / Extraction Guide Well */}
          <div className="bn-puck-well px-3.5 py-3">{brewingMethodContent}</div>

          {/* Bevel Step Tiles (Inset when Active/Done, Raised when Pending) */}
          {timelineItems.length > 0 && (
            <div
              className="grid gap-2 tabular"
              style={{ gridTemplateColumns: `repeat(${timelineItems.length}, minmax(0, 1fr))` }}
            >
              {timelineItems.map((it) => (
                <div
                  key={it.idx}
                  className="rounded-2xl px-1.5 py-2.5 text-center transition-all min-w-0 border"
                  style={{
                    background: it.isCur || it.isDone ? 'var(--bn-subcard)' : 'var(--bn-surface)',
                    borderColor: it.isCur
                      ? 'var(--bn-puck-led, #ff6a2b)'
                      : it.isDone
                        ? 'var(--bn-sage)'
                        : 'var(--bn-border)',
                    boxShadow: it.isCur || it.isDone ? 'var(--bn-puck-inset)' : 'var(--bn-puck-raised)'
                  }}
                >
                  <div className="flex items-center justify-center gap-1">
                    {it.isCur && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          background: 'var(--bn-puck-led, #ff6a2b)',
                          boxShadow: '0 0 6px var(--bn-puck-led, #ff6a2b)'
                        }}
                      />
                    )}
                    <span
                      className="bn-step-clock text-xs sm:text-[13.5px] font-black leading-none whitespace-nowrap"
                      style={{ color: it.isDone ? 'var(--bn-sage)' : 'var(--bn-ink)' }}
                    >
                      {it.isDone ? `✓${fmtTime(it.startSec)}` : fmtTime(it.startSec)}
                    </span>
                  </div>
                  <div
                    className="text-[11px] font-extrabold whitespace-nowrap mt-1"
                    style={{
                      color: it.isDone
                        ? 'var(--bn-sage)'
                        : it.isCur
                          ? 'var(--bn-puck-led, #ff6a2b)'
                          : 'var(--bn-muted)'
                    }}
                  >
                    {it.mainVal}
                  </div>
                  <div className="text-[10px] text-[var(--bn-muted)] font-medium truncate mt-0.5">{it.shortLabel}</div>
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <EditionCtaButton
              onClick={handleStartOrPause}
              size="lg"
              activePulse={s.timerRunning}
              className="flex-1 min-w-[156px]"
            >
              {s.timerRunning ? <IconPause size={14} /> : <IconPlay size={14} />}
              <span>{startBtnLabel}</span>
            </EditionCtaButton>
            {secondaryActionButtons}
          </div>

          {collapsibleDetailsAndEspressoExtras}
        </section>

        <TastingCard />
      </div>
    );
  }

  // =========================================================================
  // LAYOUT 3B: SMOKED BROTH (EDITION E — from kids-time-manager brothTimer.js)
  // Smoked Glass Coffee Liquid Vessel (Waves + Bubbles + Steam) + Rolling Counter Digits
  // =========================================================================
  if (edition === 'broth') {
    const liqHex = normalizeHex(state.brothLiquidColor) || DEFAULT_BROTH_LIQUID_COLOR;
    const liqMeta = BROTH_LIQUID_PRESETS.find((p) => p.hex.toUpperCase() === liqHex);
    const liqLabel = liqMeta?.label || liqHex;
    const rawPct = isAllFinished ? 100 : progress * 100;
    // Keep top meniscus wave visible even at 0% idle and 100% finished
    const vesselFillPct = hasStarted ? Math.min(94, Math.max(12, 12 + rawPct * 0.82)) : 14;

    return (
      <div className="space-y-2.5 min-w-0 max-w-full bn-panel-enter">
        <section id="step6-timer-card" className="bn-card p-3.5 sm:p-5 space-y-3.5 min-w-0 max-w-full">
          {/* Smoked Glass Coffee Liquid Vessel */}
          <div className={`broth-vessel ${s.timerRunning ? 'is-running' : ''}`}>
            {/* Rising Coffee Liquid Layer with Dual SVG Waves & Bubbles */}
            <div className="broth-liquid" style={{ '--broth-level': `${vesselFillPct.toFixed(1)}%` } as React.CSSProperties}>
              <div className="broth-wave-track is-back">
                <BrothWaveSvg />
              </div>
              <div className="broth-wave-track">
                <BrothWaveSvg />
              </div>
              {BROTH_BUBBLE_SPECS.map(([bx, bs, bd, bdelay, bsway], idx) => (
                <span
                  key={idx}
                  className="broth-bubble"
                  style={
                    {
                      '--bx': `${bx}%`,
                      '--bs': `${bs}px`,
                      '--bd': `${bd}s`,
                      '--bdelay': `${bdelay}s`,
                      '--bsway': `${bsway}px`
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            {/* Warm Rising Steam Wisps */}
            <span className="broth-steam" style={{ '--sx': '20%', '--sdelay': '0s' } as React.CSSProperties} />
            <span className="broth-steam" style={{ '--sx': '54%', '--sdelay': '1.2s' } as React.CSSProperties} />
            <span className="broth-steam" style={{ '--sx': '80%', '--sdelay': '2.1s' } as React.CSSProperties} />

            {/* Foreground Readouts & Controls */}
            <div className="relative z-10 space-y-3.5">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="broth-tag-pill">
                      {isDrip ? activeDripper.name : activeMachine.name} · {liqLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-white/80 tabular">
                      {s.tempC}°C · {formatGrinderVal(activeGrinder, s.grinderValue)}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white truncate mt-1 drop-shadow">
                    {activeRecipe.title}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(wakeLockActive || (s.timerRunning && wakeLockSupported)) && (
                    <span
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-1 rounded-full border border-emerald-300/40 bg-emerald-950/60 text-emerald-300"
                      title="추출·기록 단계 화면 켜짐 유지 중"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>켜짐</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={toggleSound}
                    className="broth-glass-btn !py-1 !px-2.5 inline-flex items-center gap-1 text-xs"
                    aria-label="단계 알림음 전환"
                  >
                    {state.soundOn ? <IconBell size={13} /> : <IconBellOff size={13} />}
                    <span>{state.soundOn ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              {/* Hero Rolling Counter Clock + Fill % & Volume */}
              <div className="flex items-end justify-between gap-3 flex-wrap pt-1 tabular">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/75">
                    목표 {targetTimeText} · {nextStartHeadline}
                  </div>
                  <RollingClock
                    value={fmtTime(s.elapsedSec)}
                    className="bn-hero-clock text-[44px] sm:text-[52px] font-black tracking-tight text-white mt-1 [text-shadow:0_2px_12px_rgba(0,0,0,0.48)]"
                  />
                </div>
                <div className="text-right">
                  <div
                    className={`text-sm font-extrabold drop-shadow ${isNextSoon ? 'animate-pulse' : ''}`}
                    style={{
                      color: isAllFinished ? '#6ee7b7' : isNextSoon ? '#fde047' : 'var(--liq-top)'
                    }}
                  >
                    {isAllFinished ? '✓ 추출 완료' : `남은 ${fmtTime(curRemainingSec)}`}
                  </div>
                  <div className="text-xs font-bold text-white/90 mt-1 [text-shadow:0_1px_4px_rgba(0,0,0,0.5)]">
                    <strong className="text-white">{currentVolumeNum}</strong> / {totalVolumeNum}
                  </div>
                  <div className="text-[11px] font-semibold text-white/75 mt-0.5 [text-shadow:0_1px_4px_rgba(0,0,0,0.5)]">
                    {Math.round(rawPct)}% 채워짐
                  </div>
                </div>
              </div>

              {/* Primary Liquid CTA + Frosted Glass Controls */}
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <EditionCtaButton
                  onClick={handleStartOrPause}
                  size="lg"
                  activePulse={s.timerRunning}
                  className="flex-1 min-w-[150px]"
                >
                  {s.timerRunning ? <IconPause size={14} /> : <IconPlay size={14} />}
                  <span>{startBtnLabel}</span>
                </EditionCtaButton>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!isDrip && s.timerRunning && (
                    <button
                      type="button"
                      onClick={markPreInfusion}
                      className="broth-glass-btn inline-flex items-center gap-1"
                      title="첫 방울(PI) 시점 기록"
                    >
                      <IconDroplet size={14} />
                      <span>PI</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={finishBrew}
                    className={`broth-glass-btn inline-flex items-center gap-1 ${
                      s.timerFinished && !s.timerRunning ? 'is-active' : ''
                    }`}
                    title="타이머만 종료하고 맛 피드백 작성"
                  >
                    <IconCheck size={14} />
                    <span>{s.timerFinished && !s.timerRunning ? '완료됨' : '추출 완료'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="broth-glass-btn inline-flex items-center justify-center !px-2.5"
                    title="타이머 초기화"
                    aria-label="타이머 초기화"
                  >
                    <IconReset size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* High-Contrast Brewing Guide Strip Outside Liquid Vessel */}
          <div className="bn-subcard px-3.5 py-3">{brewingMethodContent}</div>

          {/* Liquid-Filled Horizontal Step Progress Cards */}
          {timelineItems.length > 0 && (
            <div
              className="grid gap-2 tabular"
              style={{ gridTemplateColumns: `repeat(${timelineItems.length}, minmax(0, 1fr))` }}
            >
              {timelineItems.map((it) => (
                <div
                  key={it.idx}
                  className="relative overflow-hidden rounded-2xl px-1.5 py-2.5 border text-center transition-all min-w-0"
                  style={{
                    borderColor: it.isCur
                      ? 'var(--bn-accent-border)'
                      : it.isDone
                        ? 'color-mix(in srgb, var(--bn-sage) 48%, transparent)'
                        : 'var(--bn-border)',
                    background: 'var(--bn-subcard)'
                  }}
                >
                  {it.segPct > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-700 ease-linear"
                      style={{
                        width: `${it.segPct}%`,
                        background: it.isDone
                          ? 'linear-gradient(90deg, color-mix(in srgb, var(--bn-sage) 18%, transparent), color-mix(in srgb, var(--bn-sage) 30%, transparent))'
                          : 'linear-gradient(90deg, color-mix(in srgb, var(--liq-base) 20%, transparent), color-mix(in srgb, var(--liq-top) 36%, transparent))',
                        borderRight: it.isCur && it.segPct < 99.5 ? '2px solid var(--liq-base)' : undefined
                      }}
                    />
                  )}
                  <div className="relative z-10 min-w-0">
                    <div
                      className="bn-step-clock text-xs sm:text-[13.5px] font-black leading-none whitespace-nowrap"
                      style={{ color: it.isDone ? 'var(--bn-sage)' : 'var(--bn-ink)' }}
                    >
                      {it.isDone ? `✓${fmtTime(it.startSec)}` : fmtTime(it.startSec)}
                    </div>
                    <div
                      className="text-[11px] font-extrabold whitespace-nowrap mt-1"
                      style={{
                        color: it.isDone ? 'var(--bn-sage)' : it.isCur ? 'var(--bn-accent)' : 'var(--bn-muted)'
                      }}
                    >
                      {it.mainVal}
                    </div>
                    <div className="text-[10px] text-[var(--bn-muted)] font-medium truncate mt-0.5">{it.shortLabel}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {collapsibleDetailsAndEspressoExtras}
        </section>

        <TastingCard />
      </div>
    );
  }

  // =========================================================================
  // LAYOUT 4: CHRONO INSTRUMENT (PROPOSAL B-1)
  // Anodized Dark Cockpit + Dual Digital Chronograph + 2x2 Recessed Gauge Cells + Machined Bevel Trigger
  // =========================================================================
  if (edition === 'chrono') {
    const ledSegments = 28;
    const litLeds = Math.round(progress * ledSegments);

    return (
      <div className="space-y-2.5 min-w-0 max-w-full">
        <section id="step6-timer-card" className="bn-card p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full">
          {/* Telemetry Cockpit Header */}
          <div
            className="pb-2.5 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--bn-border)' }}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    background: s.timerRunning ? 'var(--bn-accent)' : 'var(--bn-sage)',
                    boxShadow: `0 0 8px ${s.timerRunning ? 'var(--bn-accent)' : 'var(--bn-sage)'}`
                  }}
                />
                <span className="text-[11px] font-mono font-bold tracking-[0.16em]" style={{ color: 'var(--bn-accent)' }}>
                  CH-06 // TELEMETRY
                </span>
              </div>
              <h2 className="text-[15.5px] font-bold text-[var(--bn-ink)] truncate mt-0.5">{activeRecipe.title}</h2>
              <div className="text-[11.5px] text-[var(--bn-muted)] truncate mt-0.5">{equipmentLine}</div>
            </div>
            {statusPills}
          </div>

          {/* Cockpit Bento: Top Dual Chronograph Readout + Bottom 2x2 / 4-Col Recessed Hardware Gauge Modules */}
          <div className="space-y-2.5">
            <div
              className="rounded-[10px] p-3.5 border flex flex-col justify-between space-y-2.5"
              style={{
                background: 'var(--bn-subcard)',
                borderColor: 'var(--bn-border)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)'
              }}
            >
              <div className="grid grid-cols-2 gap-2 tabular">
                <div className="pr-2 min-w-0">
                  <div className="text-[10.5px] font-mono uppercase text-[var(--bn-muted)] truncate">
                    ELAPSED / {targetTimeText}
                  </div>
                  <div className="bn-hero-clock text-[34px] sm:text-[38px] font-extrabold leading-none text-[var(--bn-ink)] mt-1">
                    {fmtTime(s.elapsedSec)}
                  </div>
                </div>
                <div className="pl-3 border-l text-right min-w-0" style={{ borderColor: 'var(--bn-border)' }}>
                  <div
                    className="text-[10.5px] font-mono uppercase truncate"
                    style={{ color: isNextSoon ? 'var(--bn-warn)' : 'var(--bn-gold, #e2b979)' }}
                  >
                    {nextStartHeadline}
                  </div>
                  <div
                    className={`bn-hero-countdown text-[34px] sm:text-[38px] font-extrabold leading-none mt-1 ${
                      isNextSoon ? 'animate-pulse' : ''
                    }`}
                    style={{
                      color: isAllFinished ? 'var(--bn-sage)' : 'var(--bn-accent)',
                      textShadow: hasStarted && !isAllFinished ? '0 0 18px rgba(255,90,38,0.35)' : undefined
                    }}
                  >
                    {isAllFinished ? 'DONE' : fmtTime(curRemainingSec)}
                  </div>
                </div>
              </div>

              {/* 28-Segment Hardware LED VU Progress Strip */}
              <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${ledSegments}, minmax(0, 1fr))` }}>
                {Array.from({ length: ledSegments }).map((_, i) => {
                  const lit = hasStarted && i < litLeds;
                  return (
                    <span
                      key={i}
                      className="h-1.5 rounded-[1px]"
                      style={{
                        background: lit
                          ? isAllFinished
                            ? 'var(--bn-sage)'
                            : 'var(--bn-accent)'
                          : 'var(--bn-border)',
                        boxShadow: lit && !isAllFinished ? '0 0 6px rgba(255,90,38,0.55)' : undefined
                      }}
                    />
                  );
                })}
              </div>

              <div
                className="pt-2.5 border-t"
                style={{ borderColor: 'var(--bn-border)' }}
              >
                {brewingMethodContent}
              </div>
            </div>

            {/* 2x2 Recessed Hardware Gauge Cells — Full Column Width so Numbers Never Clip */}
            {timelineItems.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 tabular">
                {timelineItems.map((it) => (
                  <div
                    key={it.idx}
                    className="relative overflow-hidden rounded-[9px] p-2.5 border min-w-0 flex flex-col justify-between"
                    style={{
                      background: 'var(--bn-subcard)',
                      borderColor: it.isCur
                        ? 'var(--bn-accent)'
                        : it.isDone
                          ? 'var(--bn-sage)'
                          : 'var(--bn-border)'
                    }}
                  >
                    {it.segPct > 0 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-700 ease-linear"
                        style={{
                          width: `${it.segPct}%`,
                          background: it.isDone
                            ? 'rgba(44, 229, 155, 0.16)'
                            : 'linear-gradient(90deg, rgba(255,90,38,0.12), rgba(255,90,38,0.34))',
                          borderRight: it.isCur && it.segPct < 99.5 ? '2px solid #ff5a26' : undefined
                        }}
                      />
                    )}
                    <div className="relative z-10 flex items-baseline justify-between gap-1">
                      <span className="bn-step-clock text-sm sm:text-[15px] font-extrabold text-[var(--bn-ink)]">
                        {fmtTime(it.startSec)}
                      </span>
                      <span
                        className="text-xs font-extrabold"
                        style={{
                          color: it.isDone ? 'var(--bn-sage)' : it.isCur ? 'var(--bn-accent)' : 'var(--bn-muted)'
                        }}
                      >
                        {it.mainVal}
                      </span>
                    </div>
                    <div className="relative z-10 text-[11px] text-[var(--bn-muted)] truncate mt-1">
                      S{it.idx + 1} · {it.shortLabel}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Machined Bevel Trigger Switch Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <EditionCtaButton
              onClick={handleStartOrPause}
              size="md"
              activePulse={s.timerRunning}
              className="flex-1 min-w-[150px]"
            >
              <span>{s.timerRunning ? 'PAUSE · 일시정지' : s.elapsedSec > 0 && !s.timerFinished ? 'RESUME · 재개' : 'ENGAGE · 추출 시작'}</span>
            </EditionCtaButton>
            {secondaryActionButtons}
          </div>

          {collapsibleDetailsAndEspressoExtras}
        </section>

        <TastingCard />
      </div>
    );
  }

  // =========================================================================
  // LAYOUT 5: KINETIC COFFEE LAB (PROPOSAL C-1)
  // Zero-Margin Exposed Swiss Architectural Blueprint Grid + Acid-Matcha Wipe + Offset Block CTA
  // =========================================================================
  return (
    <div className="space-y-2.5 min-w-0 max-w-full">
      <section id="step6-timer-card" className="bn-card !p-0 overflow-hidden min-w-0 max-w-full">
        {/* Row 1: Exposed Architectural Spec Bar */}
        <div
          className="px-3.5 py-2.5 border-b-2 flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--bn-border-strong)', background: 'var(--bn-surface)' }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="px-1.5 py-0.5 text-[11px] font-mono font-black shrink-0"
                style={{ background: '#0a0c10', color: '#b8f33b' }}
              >
                06
              </span>
              <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-[var(--bn-ink)] truncate">
                {activeRecipe.title}
              </h2>
            </div>
            <div className="text-[11.5px] font-medium text-[var(--bn-muted)] truncate mt-0.5">{equipmentLine}</div>
          </div>
          {statusPills}
        </div>

        {/* Row 2: Zero-Margin 50/50 Split Hero Clocks (Matches Proposal C-1 1:1) */}
        <div className="grid grid-cols-2 border-b-2 tabular" style={{ borderColor: 'var(--bn-border-strong)' }}>
          <div className="p-3.5 border-r-2 min-w-0" style={{ borderColor: 'var(--bn-border-strong)' }}>
            <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-bold text-[var(--bn-muted)]">
              <span>ELAPSED</span>
              <span className="truncate">
                {currentVolumeNum}/{totalVolumeNum}
              </span>
            </div>
            <div className="bn-hero-clock text-[38px] sm:text-[44px] font-black tracking-tighter leading-none text-[var(--bn-ink)] mt-1">
              {fmtTime(s.elapsedSec)}
            </div>
          </div>

          <div
            className="p-3.5 min-w-0"
            style={{ background: 'var(--bn-accent-soft)' }}
          >
            <div
              className="text-[11px] font-mono font-extrabold truncate"
              style={{ color: isNextSoon ? 'var(--bn-warn)' : 'var(--bn-accent)' }}
            >
              {nextStartHeadline}
            </div>
            <div
              className={`bn-hero-countdown text-[38px] sm:text-[44px] font-black tracking-tighter leading-none mt-1 ${
                isNextSoon ? 'animate-pulse' : ''
              }`}
              style={{
                color: isAllFinished ? 'var(--bn-sage)' : isNextSoon ? 'var(--bn-warn)' : 'var(--bn-accent)'
              }}
            >
              {isAllFinished ? 'DONE' : fmtTime(curRemainingSec)}
            </div>
          </div>
        </div>

        {/* Row 3: Active Orthogonal Instruction Strip */}
        <div
          className="px-3.5 py-2.5 border-b-2"
          style={{ borderColor: 'var(--bn-border-strong)' }}
        >
          {brewingMethodContent}
        </div>

        {/* Row 4: Flush Acid-Matcha Wipe Step Grid */}
        {timelineItems.length > 0 && (
          <div
            className="grid border-b-2 tabular"
            style={{
              gridTemplateColumns: `repeat(${timelineItems.length}, minmax(0, 1fr))`,
              borderColor: 'var(--bn-border-strong)'
            }}
          >
            {timelineItems.map((it) => (
              <div
                key={it.idx}
                className={`relative overflow-hidden py-2.5 px-1.5 text-center min-w-0 ${
                  it.idx > 0 ? 'border-l' : ''
                }`}
                style={{ borderColor: 'var(--bn-border)' }}
              >
                {it.segPct > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-700 ease-linear"
                    style={{
                      width: `${it.segPct}%`,
                      background: 'rgba(184, 243, 59, 0.55)',
                      borderRight: it.isCur && it.segPct < 99.5 ? '2px solid var(--bn-border-strong)' : undefined
                    }}
                  />
                )}
                <div className="relative z-10">
                  <div className="bn-step-clock text-[15px] sm:text-base font-black leading-none text-[var(--bn-ink)]">
                    {it.isDone ? `✓${fmtTime(it.startSec)}` : fmtTime(it.startSec)}
                  </div>
                  <div className="text-xs font-extrabold font-mono text-[var(--bn-ink)] mt-1">{it.mainVal}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Row 5: High-Contrast Architectural Block CTA Row */}
        <div className="p-3 flex items-center justify-between gap-2 flex-wrap">
          <EditionCtaButton
            onClick={handleStartOrPause}
            size="md"
            trailingSymbol={s.timerRunning ? 'HOLD' : 'RUN →'}
            className="flex-1 min-w-[148px]"
          >
            <span>{startBtnLabel}</span>
          </EditionCtaButton>
          {secondaryActionButtons}
        </div>

        <div className="px-3.5 pb-3.5">{collapsibleDetailsAndEspressoExtras}</div>
      </section>

      <TastingCard />
    </div>
  );
};
