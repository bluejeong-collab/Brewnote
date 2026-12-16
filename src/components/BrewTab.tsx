import React, { useEffect, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIP_TIERS, ESP_TIERS } from '../data/equipment';
import {
  beanFreshness,
  buildLiveContextKey,
  computeDripSchedule,
  computeLiveAdaptSummary,
  computeRecommendedTempC,
  fmtNum,
  fmtTime,
  formatGrinderVal,
  getRecipeGrindSpec
} from '../utils/brewCalc';
import { generateRealtimeAiRecipe } from '../utils/geminiRecipe';
import { getBaristaSkillConfig } from '../utils/baristaSkill';
import { getSavedGeminiApiKey } from '../utils/geminiVision';
import type { BrewStep, SimMode } from '../types';
import {
  IconArrowUpDown,
  IconCompass,
  IconExternalLink,
  IconFlame,
  IconHand,
  IconSettings,
  IconSnowflake,
  IconSparkles,
  IconTent,
  IconZap
} from './Icons';
import { TimerPanel } from './TimerPanel';

const DRIP_TIER_LABELS: Record<string, string> = {
  official: '공식',
  beginner: '초보자',
  championship: '챔피언십'
};

const ESP_TIER_LABELS: Record<string, string> = {
  classic: '기본 샷',
  specialty: '스페셜티',
  drink: '베이스 음료'
};

const STEP_META: Array<{ id: BrewStep; num: string; short: string; title: string }> = [
  { id: 1, num: '01', short: '원두', title: '원두 선택' },
  { id: 2, num: '02', short: '장비·도징·분쇄', title: '모드 · 장비 · 도징 · 분쇄도' },
  { id: 3, num: '03', short: '레시피', title: '실시간 레시피 · 비율' },
  { id: 4, num: '04', short: '추출·기록', title: '타이머 · 맛 피드백' }
];

function useIsUnfolded(simMode: SimMode): boolean {
  const [viewportWide, setViewportWide] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 680 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 680px)');
    const onChange = () => setViewportWide(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (simMode === 'folded') return false;
  if (simMode === 'unfolded') return true;
  return viewportWide;
}

const StepNumBadge: React.FC<{ num: string }> = ({ num }) => (
  <span
    className="text-xs font-bold px-2 py-0.5 rounded-[2px] tabular shrink-0 border"
    style={{
      borderColor: 'var(--bn-accent)',
      background: 'var(--bn-accent-soft)',
      color: 'var(--bn-accent)'
    }}
  >
    {num}
  </span>
);

export const BrewTab: React.FC = () => {
  const {
    state,
    setModal,
    setTab,
    setBrewStep,
    showToast,
    activeBean,
    activeGrinder,
    activeMachine,
    activeDripper,
    activeRecipe,
    baseRecipe,
    activeDrippers,
    activePourMethods,
    activeGrinders,
    activeMachines,
    filteredSessionRecipes,
    selectBean,
    applyBeanDialInById,
    revertToRecipeDefaults,
    selectMode,
    selectDripper,
    selectPourMethod,
    selectDripTier,
    selectEspTier,
    selectMachine,
    setPopPressMedia,
    selectGrinder,
    setGrinderRpm,
    adjustGrinderVal,
    applyRecommendedGrind,
    applyRecommendedTemp,
    applyLiveAiRecipe,
    clearLiveAiRecipe,
    saveLiveAiRecipeToLibrary,
    selectRecipe,
    adjustDose,
    adjustRatio,
    adjustTemp,
    toggleIced,
    toggleEyCalc,
    setTdsPercent
  } = useBrew();

  const [showAllBeans, setShowAllBeans] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiStyleHint, setAiStyleHint] = useState('');

  const isUnfolded = useIsUnfolded(state.simMode);
  const step: BrewStep = state.brewStep || 1;
  const spread: 1 | 2 = step <= 2 ? 1 : 2;

  const goStep = (next: BrewStep) => {
    setBrewStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrev = () => {
    if (isUnfolded) {
      if (spread === 2) goStep(1);
    } else if (step > 1) {
      goStep((step - 1) as BrewStep);
    }
  };

  const handleNext = () => {
    if (isUnfolded) {
      if (spread === 1) goStep(3);
    } else if (step < 4) {
      goStep((step + 1) as BrewStep);
    }
  };

  const s = state.session;
  const isDrip = s.mode === 'drip';
  const visibleBeans = showAllBeans ? state.beans : state.beans.slice(0, 4);

  const grindSpec = getRecipeGrindSpec(
    activeGrinder,
    activeRecipe,
    isDrip ? null : activeMachine,
    activeBean,
    s.doseG
  );
  const fullRange = isDrip ? activeGrinder.dripRange : activeGrinder.espRange;
  const spanMin = Math.min(fullRange[0], grindSpec.min);
  const spanMax = Math.max(fullRange[1], grindSpec.max);
  const pad = Math.max((spanMax - spanMin) * 0.2, activeGrinder.stepSize * 2);
  const scaleMin = Math.max(0, spanMin - pad);
  const scaleMax = spanMax + pad;
  const toPct = (v: number) =>
    Math.max(0, Math.min(100, ((v - scaleMin) / Math.max(0.01, scaleMax - scaleMin)) * 100));
  const zoneLeftPct = toPct(grindSpec.min);
  const zoneWidthPct = Math.max(4, toPct(grindSpec.max) - zoneLeftPct);
  const startPct = toPct(grindSpec.start);
  const curPct = toPct(s.grinderValue);
  const inZone = s.grinderValue >= grindSpec.min && s.grinderValue <= grindSpec.max;

  const tempRec = computeRecommendedTempC(activeBean, s.mode, activeRecipe, isDrip ? null : activeMachine);
  const totalWaterMl = Math.round(s.doseG * s.ratio);
  const targetYieldG = +(s.doseG * s.ratio).toFixed(1);
  const dripSched = isDrip
    ? computeDripSchedule(activeRecipe, totalWaterMl, s.isIced, activeBean, s.doseG)
    : null;

  const hasSavedDose = isDrip
    ? state.prefs.dripDoseG != null
    : state.prefs.machineDoseMap[activeMachine.id] != null;

  const hasGeminiKey = Boolean(getSavedGeminiApiKey());
  const activeSkill = getBaristaSkillConfig();
  const currentContextKey = buildLiveContextKey({
    beanId: activeBean?.id,
    mode: s.mode,
    dripperId: activeDripper.id,
    pourMethod: s.pourMethod || 'kettle',
    machineId: activeMachine.id,
    grinderId: activeGrinder.id,
    doseG: s.doseG,
    isIced: s.isIced
  });
  const isAiActive = Boolean(activeRecipe.isAiGenerated);
  const isAiStale = Boolean(isAiActive && activeRecipe.aiContextKey && activeRecipe.aiContextKey !== currentContextKey);

  const liveAdapt = computeLiveAdaptSummary({
    bean: activeBean,
    doseG: s.doseG,
    mode: s.mode,
    dripper: activeDripper,
    pourMethod: s.pourMethod || 'kettle',
    machine: activeMachine,
    recipe: activeRecipe,
    tempRec,
    grindSpec
  });

  const handleGenerateAiRecipe = async () => {
    const key = getSavedGeminiApiKey();
    if (!key) {
      setTab('settings');
      showToast('설정 탭에서 무료 Gemini API 키를 등록해 주세요');
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await generateRealtimeAiRecipe(
        {
          bean: activeBean,
          mode: s.mode,
          dripper: activeDripper,
          pourMethod: s.pourMethod || 'kettle',
          machine: activeMachine,
          grinder: activeGrinder,
          doseG: s.doseG,
          isIced: s.isIced,
          isCampingMode: state.campingMode,
          baseRecipe,
          recentLogs: state.logs,
          styleHint: aiStyleHint.trim() || undefined
        },
        key
      );
      applyLiveAiRecipe(res.recipe);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : 'AI 맞춤 레시피 생성에 실패했습니다.');
    } finally {
      setAiLoading(false);
    }
  };

  const tdsNum = parseFloat(s.tdsPercent);
  const eyPercent =
    !Number.isNaN(tdsNum) && tdsNum > 0 && s.doseG > 0
      ? ((isDrip ? totalWaterMl * 0.88 : s.actualYieldG) * tdsNum) / s.doseG
      : null;

  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  // --- STEP 01: BEAN SELECTION ---
  const step1Card = (
    <section className="bn-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <StepNumBadge num="01" />
          <h2 className="text-lg font-bold text-[#f5f5f3]">원두 선택</h2>
          <span className="text-xs text-[#8e8e98] tabular">{state.beans.length}종</span>
        </div>
        <button
          type="button"
          onClick={() => setModal({ type: 'addBean' })}
          className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
        >
          + 원두 추가
        </button>
      </div>

      {state.beans.length === 0 ? (
        <div className="bn-subcard p-5 text-center text-sm text-[#8e8e98]">
          등록된 원두가 없습니다. 우측 상단 <strong>+ 원두 추가</strong>로 등록해 보세요.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2.5">
            {visibleBeans.map((bean) => {
              const selected = activeBean?.id === bean.id;
              const fresh = beanFreshness(bean);
              const remainPct = Math.max(
                0,
                Math.min(100, Math.round((bean.remainingGrams / Math.max(1, bean.totalGrams)) * 100))
              );
              return (
                <button
                  key={bean.id}
                  type="button"
                  onClick={() => selectBean(bean.id)}
                  className="text-left p-3.5 rounded transition cursor-pointer"
                  style={{
                    background: selected ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                    border: selected ? '1px solid var(--bn-accent)' : '1px solid var(--bn-border)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                      style={{
                        borderColor:
                          fresh.tone === 'sage'
                            ? 'rgba(99, 176, 125, 0.4)'
                            : fresh.tone === 'warn'
                              ? 'rgba(217, 131, 78, 0.4)'
                              : 'var(--bn-border)',
                        background:
                          fresh.tone === 'sage'
                            ? 'var(--bn-sage-soft)'
                            : fresh.tone === 'warn'
                              ? 'var(--bn-warn-soft)'
                              : 'transparent',
                        color:
                          fresh.tone === 'sage'
                            ? 'var(--bn-sage)'
                            : fresh.tone === 'warn'
                              ? 'var(--bn-warn)'
                              : 'var(--bn-muted)'
                      }}
                    >
                      {fresh.label}
                    </span>
                    <span className="text-xs tabular text-[#9a9aa6]">
                      {bean.remainingGrams}g / {bean.totalGrams}g
                    </span>
                  </div>
                  <div className="text-base font-bold text-[#f5f5f3]">{bean.name}</div>
                  <div className="text-sm text-[#9a9aa6] mt-0.5">
                    {bean.roastery || '로스터리 미입력'} · {bean.roastLevel} · {bean.process}
                  </div>
                  <div className="w-full h-1 bg-white/[0.07] rounded-[1px] mt-2.5 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${remainPct}%`,
                        background: selected ? 'var(--bn-accent)' : 'rgba(255,255,255,0.24)'
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {state.beans.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllBeans((v) => !v)}
              className="w-full bn-btn-ghost py-2 text-sm text-[#b4b4be]"
            >
              {showAllBeans ? '원두 목록 접기 ▲' : `나머지 ${state.beans.length - 4}종 더 보기 ▼`}
            </button>
          )}

          {/* Pure Taste Info Row */}
          {activeBean && (
            <div className="bn-subcard px-3.5 py-2.5 flex items-center gap-2.5 flex-wrap">
              <span className="text-sm font-bold shrink-0" style={{ color: 'var(--bn-accent)' }}>
                맛
              </span>
              {activeBean.flavorNotes && activeBean.flavorNotes.length > 0 ? (
                <div className="flex items-center gap-2 flex-wrap">
                  {activeBean.flavorNotes.map((note, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 text-xs font-medium rounded-[2px] border"
                      style={{ borderColor: 'var(--bn-border)', color: 'var(--bn-ink)' }}
                    >
                      #{note}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-sm text-[#787882]">등록된 컵노트가 없습니다</span>
              )}
            </div>
          )}

          {/* Previous Feedback Auto-Applied Banner */}
          {activeBean && s.appliedDialIn && s.appliedDialIn.beanId === activeBean.id && (
            <div
              className="px-3.5 py-3 rounded flex items-start justify-between gap-2.5 border"
              style={{
                background: 'var(--bn-accent-soft)',
                borderColor: 'var(--bn-accent-border)'
              }}
            >
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-bold text-[#f5f5f3]">✓ {s.appliedDialIn.feedbackLabel}</div>
                <div className="text-xs text-[#d8d8e0]">{s.appliedDialIn.changes.join(' · ')}</div>
              </div>
              <button
                type="button"
                onClick={revertToRecipeDefaults}
                className="bn-btn-ghost px-2.5 py-1.5 text-xs shrink-0"
              >
                기본값 복원
              </button>
            </div>
          )}

          {/* Saved dial-in available */}
          {activeBean &&
            activeBean.nextDialIn &&
            (!s.appliedDialIn || s.appliedDialIn.beanId !== activeBean.id) && (
              <div className="bn-subcard px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs">
                <span className="text-[#b0b0ba] truncate">
                  추천 세팅: {activeBean.nextDialInNote || activeBean.nextDialIn.feedbackLabel}
                </span>
                <button
                  type="button"
                  onClick={() => applyBeanDialInById(activeBean.id)}
                  className="bn-btn-accent px-3 py-1.5 text-xs shrink-0"
                >
                  세팅 적용
                </button>
              </div>
            )}
        </>
      )}
    </section>
  );

  // --- STEP 02: MODE, EQUIPMENT & GRINDER ---
  const step2Card = (
    <section className="bn-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <StepNumBadge num="02" />
          <h2 className="text-lg font-bold text-[#f5f5f3]">모드 · 장비 · 도징 · 분쇄</h2>
        </div>
        {state.campingMode && (
          <button
            type="button"
            onClick={() => setModal({ type: 'campingGear' })}
            className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold"
          >
            <IconTent size={13} />
            <span>장비 편집</span>
          </button>
        )}
      </div>

      {state.campingMode && (
        <div
          className="px-3.5 py-2.5 rounded text-xs flex items-center justify-between gap-2 border"
          style={{ background: 'var(--bn-accent-soft)', borderColor: 'var(--bn-accent-border)' }}
        >
          <span className="flex items-center gap-2 font-medium" style={{ color: 'var(--bn-accent)' }}>
            <IconTent size={14} />
            <span>캠핑 모드 ON · 자연 녹색 테마 &amp; 캠핑 장비만 표시 중</span>
          </span>
          <button
            type="button"
            onClick={() => setModal({ type: 'campingGear' })}
            className="underline font-bold text-[#f5f5f3] shrink-0 cursor-pointer"
          >
            변경
          </button>
        </div>
      )}

      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => selectMode('drip')}
          className={`py-3 text-sm font-bold ${isDrip ? 'bn-btn-accent' : 'bn-pill'}`}
        >
          핸드드립
        </button>
        <button
          type="button"
          onClick={() => selectMode('espresso')}
          className={`py-3 text-sm font-bold ${!isDrip ? 'bn-btn-accent' : 'bn-pill'}`}
        >
          에스프레소
        </button>
      </div>

      {/* Dripper + Pour Method OR Espresso Machine */}
      {isDrip ? (
        <div className="space-y-3.5">
          <div className="space-y-2">
            <div className="text-xs text-[#9a9aa6] font-semibold">드리퍼</div>
            {activeDrippers.length === 0 ? (
              <div className="bn-subcard p-3.5 text-sm text-[#9a9aa6] flex items-center justify-between">
                <span>선택된 캠핑 드리퍼가 없습니다.</span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'campingGear' })}
                  className="bn-btn-accent px-3 py-1.5 text-xs"
                >
                  장비 설정
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeDrippers.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectDripper(d.id)}
                    className={`bn-pill px-3.5 py-2 text-sm ${s.dripperId === d.id ? 'active' : ''}`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#9a9aa6] font-semibold">푸어 방식 (주수 도구)</span>
              {s.pourMethod === 'simpledrip' && (
                <span className="text-xs font-semibold" style={{ color: 'var(--bn-accent)' }}>
                  13홀 샤워 어시스트
                </span>
              )}
            </div>
            {activePourMethods.length === 0 ? (
              <div className="bn-subcard p-3 text-sm text-[#9a9aa6]">캠핑용 푸어 방식이 선택되지 않았습니다.</div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {activePourMethods.map((pm) => {
                  const active = (s.pourMethod || 'kettle') === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => selectPourMethod(pm.id)}
                      className={`bn-pill !justify-start px-3.5 py-2.5 text-left ${active ? 'active' : ''}`}
                    >
                      <div className="w-full">
                        <div className="text-sm font-bold">{pm.name}</div>
                        <div className={`text-xs mt-0.5 ${active ? 'opacity-85' : 'text-[#8e8e98]'}`}>{pm.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#9a9aa6] font-semibold">에스프레소 머신</span>
            <button
              type="button"
              onClick={() => setModal({ type: 'addMachine' })}
              className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] cursor-pointer"
            >
              + 머신 추가
            </button>
          </div>
          {activeMachines.length === 0 ? (
            <div className="bn-subcard p-3.5 text-sm text-[#9a9aa6] flex items-center justify-between">
              <span>선택된 캠핑 머신이 없습니다.</span>
              <button
                type="button"
                onClick={() => setModal({ type: 'campingGear' })}
                className="bn-btn-accent px-3 py-1.5 text-xs"
              >
                장비 설정
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {activeMachines.map((m) => {
                const active = activeMachine.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMachine(m.id)}
                    className="text-left p-3.5 rounded transition cursor-pointer"
                    style={{
                      background: active ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                      border: active ? '1px solid var(--bn-accent)' : '1px solid var(--bn-border)'
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold text-[#f5f5f3]">{m.name}</span>
                      <span className="text-xs tabular text-[#9a9aa6] shrink-0">
                        {m.portafilterMm}mm · {m.pressureBar}bar
                      </span>
                    </div>
                    <div className="text-xs text-[#8e8e98] mt-0.5">{m.subtitle}</div>
                  </button>
                );
              })}
            </div>
          )}

          {activeMachine.mediaModes && activeMachine.mediaModes.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-[#9a9aa6]">추출 방식:</span>
              {activeMachine.mediaModes.map((mm) => (
                <button
                  key={mm}
                  type="button"
                  onClick={() => setPopPressMedia(mm)}
                  className={`bn-pill px-3 py-1.5 text-xs ${s.popPressMedia === mm ? 'active' : ''}`}
                >
                  {mm}
                </button>
              ))}
            </div>
          )}

          {activeMachine.warmupNote && (
            <div className="bn-subcard text-xs text-[#b0b0ba] px-3 py-2 leading-relaxed">
              안내 · {activeMachine.warmupNote}
            </div>
          )}
        </div>
      )}

      {/* Dose (Bean Weight) Control — Right Above Grinder for Instant Calibration */}
      <div className="pt-3.5 border-t space-y-2.5" style={{ borderColor: 'var(--bn-border)' }}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#9a9aa6] font-semibold">
            원두량 (도징){hasSavedDose ? ' · 기본값 저장됨' : ''}
          </span>
          <span className="text-xs text-[#9a9aa6] tabular">
            {isDrip ? `목표 물량 ${totalWaterMl}ml` : `목표 샷 ${fmtNum(targetYieldG, 1)}g`}
          </span>
        </div>

        <div className="bn-subcard p-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="text-xs text-[#9a9aa6]">
              원두량을 바꾸면 아래 그라인더 눈금이 자동 보정됩니다
            </div>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {(isDrip ? [15, 18, 20, 24] : [15, 18, 20]).map((presetG) => {
                const active = Math.abs(s.doseG - presetG) < 0.05;
                const stepUnit = isDrip ? 1 : 0.5;
                return (
                  <button
                    key={presetG}
                    type="button"
                    onClick={() => {
                      const diffSteps = Math.round((presetG - s.doseG) / stepUnit);
                      if (diffSteps !== 0) adjustDose(diffSteps);
                    }}
                    className={`bn-pill px-2.5 py-1 text-xs tabular ${active ? 'active' : ''}`}
                  >
                    {presetG}g
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => adjustDose(-1)}
              className="bn-btn-ghost w-10 h-10 text-base font-bold"
              title="원두량 줄이기"
            >
              -
            </button>
            <div className="min-w-[68px] text-center font-bold text-lg tabular text-[#f5f5f3]">{s.doseG}g</div>
            <button
              type="button"
              onClick={() => adjustDose(1)}
              className="bn-btn-ghost w-10 h-10 text-base font-bold"
              title="원두량 늘리기"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Grinder + Proposal B Precision Ruler Gauge */}
      <div className="pt-3.5 border-t space-y-3" style={{ borderColor: 'var(--bn-border)' }}>
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#9a9aa6] font-semibold">그라인더 &amp; 정밀 분쇄도</span>
          <button
            type="button"
            onClick={() => setModal({ type: 'addGrinder' })}
            className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] cursor-pointer"
          >
            + 그라인더 추가
          </button>
        </div>

        {activeGrinders.length === 0 ? (
          <div className="bn-subcard p-3.5 text-sm text-[#9a9aa6] flex items-center justify-between">
            <span>선택된 캠핑 그라인더가 없습니다.</span>
            <button
              type="button"
              onClick={() => setModal({ type: 'campingGear' })}
              className="bn-btn-accent px-3 py-1.5 text-xs"
            >
              장비 설정
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeGrinders.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => selectGrinder(g.id)}
                className={`bn-pill px-3 py-2 text-sm ${activeGrinder.id === g.id ? 'active' : ''}`}
              >
                {g.type === 'manual' ? <IconHand size={13} /> : <IconZap size={13} />}
                <span>{g.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Precision Ruler Scale */}
        <div className="bn-subcard p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-[#f5f5f3]">{grindSpec.label}</span>
                <span
                  className="text-xs px-2 py-0.5 rounded-[2px] border tabular text-[#b4b4be]"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  {grindSpec.micron}
                </span>
              </div>
              <div className="text-xs text-[#9a9aa6] mt-1 tabular">
                권장 {formatGrinderVal(activeGrinder, grindSpec.min)} ~ {formatGrinderVal(activeGrinder, grindSpec.max)}{' '}
                · 시작{' '}
                <strong className="text-[#f5f5f3]">{formatGrinderVal(activeGrinder, grindSpec.start)}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={applyRecommendedGrind}
              className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold shrink-0"
            >
              시작값 맞추기
            </button>
          </div>

          {grindSpec.adjustments.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {grindSpec.adjustments.map((adj, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-[2px] border"
                  style={{
                    borderColor: 'var(--bn-accent-border)',
                    background: 'var(--bn-accent-soft)',
                    color: 'var(--bn-accent)'
                  }}
                >
                  {adj}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <div
              className="relative h-7 rounded-[2px] overflow-hidden bn-scale-ticks border"
              style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
            >
              <div
                className="absolute top-0 bottom-0"
                style={{
                  left: `${zoneLeftPct}%`,
                  width: `${zoneWidthPct}%`,
                  background: 'var(--bn-accent-soft)',
                  borderLeft: '1px solid var(--bn-accent-border)',
                  borderRight: '1px solid var(--bn-accent-border)'
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-[2px] bg-white/50"
                style={{ left: `${startPct}%` }}
                title={`권장 시작값 ${formatGrinderVal(activeGrinder, grindSpec.start)}`}
              />
              <div
                className="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 transition-all"
                style={{
                  left: `${curPct}%`,
                  background: inZone ? 'var(--bn-accent)' : 'var(--bn-warn)'
                }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#8e8e98] tabular">
              <span>곱게 ({formatGrinderVal(activeGrinder, scaleMin)})</span>
              <span className="font-semibold" style={{ color: inZone ? 'var(--bn-sage)' : 'var(--bn-warn)' }}>
                {inZone ? '● 권장 구간 내' : '▲ 권장 구간 이탈'}
              </span>
              <span>굵게 ({formatGrinderVal(activeGrinder, scaleMax)})</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="text-xs text-[#9a9aa6] truncate">{activeGrinder.burr}</div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => adjustGrinderVal(-1)}
                className="bn-btn-ghost w-10 h-10 text-base font-bold"
                title="곱게"
              >
                -
              </button>
              <div className="min-w-[96px] text-center font-bold text-lg tabular text-[#f5f5f3]">
                {formatGrinderVal(activeGrinder, s.grinderValue)}
              </div>
              <button
                type="button"
                onClick={() => adjustGrinderVal(1)}
                className="bn-btn-ghost w-10 h-10 text-base font-bold"
                title="굵게"
              >
                +
              </button>
            </div>
          </div>

          {activeGrinder.rpm != null && (
            <div
              className="flex items-center justify-between gap-2 pt-2.5 border-t"
              style={{ borderColor: 'var(--bn-border)' }}
            >
              <span className="text-xs text-[#9a9aa6] font-medium">가변 RPM</span>
              <div className="flex items-center gap-1.5">
                {[800, 900, 1100, 1400].map((rpm) => (
                  <button
                    key={rpm}
                    type="button"
                    onClick={() => setGrinderRpm(rpm)}
                    className={`bn-pill px-2.5 py-1 text-xs tabular ${s.grinderRpm === rpm ? 'active' : ''}`}
                  >
                    {rpm}
                  </button>
                ))}
              </div>
            </div>
          )}

          {grindSpec.basketTip && (
            <div
              className="text-xs px-3 py-2 rounded border"
              style={{ color: 'var(--bn-warn)', borderColor: 'rgba(217, 131, 78, 0.35)', background: 'var(--bn-warn-soft)' }}
            >
              보정 · {grindSpec.basketTip}
            </div>
          )}
        </div>
      </div>
    </section>
  );

  // --- STEP 03: REALTIME RECIPE & RATIO CALCULATOR ---
  const step3Card = (
    <section className="bn-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StepNumBadge num="03" />
          <h2 className="text-lg font-bold text-[#f5f5f3] whitespace-nowrap truncate">실시간 레시피 · 비율</h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isDrip && (
            <button
              type="button"
              onClick={() => setModal({ type: 'espressoManage' })}
              className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
            >
              <IconArrowUpDown size={13} />
              <span>순서·표시</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setModal({ type: 'addRecipe' })}
            className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
          >
            + 추가
          </button>
        </div>
      </div>

      {/* Realtime Context Adaptation + Gemini AI Live Recipe Box */}
      <div
        className="rounded p-3.5 space-y-3 border"
        style={{
          background: isAiActive ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
          borderColor: isAiActive ? 'var(--bn-accent)' : 'var(--bn-border-strong)'
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="text-xs font-bold inline-flex items-center gap-1"
                style={{ color: 'var(--bn-accent)' }}
              >
                <IconSparkles size={13} />
                <span>{isAiActive ? 'AI 실시간 맞춤 레시피 적용 중' : '실시간 원두·장비 맞춤 엔진'}</span>
              </span>
              {activeSkill.enabled && (
                <span
                  className="text-[11px] font-semibold px-1.5 py-0.5 rounded-[2px] border text-[#d6d6de]"
                  style={{ borderColor: 'var(--bn-accent-border)', background: 'var(--bn-surface)' }}
                >
                  스킬 · {activeSkill.name}
                </span>
              )}
              {isAiActive && activeRecipe.aiModel && (
                <span
                  className="text-[11px] px-1.5 py-0.5 rounded-[2px] border text-[#b4b4be]"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  {activeRecipe.aiModel}
                </span>
              )}
              {isAiStale && (
                <span
                  className="text-[11px] font-semibold px-1.5 py-0.5 rounded-[2px] border"
                  style={{
                    borderColor: 'rgba(217, 131, 78, 0.45)',
                    background: 'var(--bn-warn-soft)',
                    color: 'var(--bn-warn)'
                  }}
                >
                  설정 변경됨 · 재생성 권장
                </span>
              )}
            </div>
            <div className="text-xs text-[#d6d6de] font-medium truncate">{liveAdapt.headline}</div>
          </div>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className="bn-btn-ghost px-2 py-1 text-[11px] font-semibold shrink-0"
            title="설정에서 AI 바리스타 스킬 편집"
          >
            <IconSettings size={12} />
            <span>스킬 편집</span>
          </button>
        </div>

        {/* Live auto-adapted bullets */}
        {!isAiActive && liveAdapt.bullets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {liveAdapt.bullets.map((b, idx) => (
              <span
                key={idx}
                className="text-[11px] px-2 py-0.5 rounded-[2px] border text-[#c8c8d2]"
                style={{ borderColor: 'var(--bn-border)', background: 'var(--bn-surface)' }}
              >
                {b}
              </span>
            ))}
          </div>
        )}

        {/* Style Preference Chips for AI Generation */}
        {hasGeminiKey && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: activeSkill.enabled ? '스킬 기본 (바디·단맛)' : '균형 잡힌 맛', val: '' },
                { label: '화사한 산미', val: '화사한 산미와 플로럴 아로마 강조' },
                { label: '달콤·묵직하게', val: '풍부한 단맛과 묵직한 바디감 극대화' },
                { label: '깔끔·부드럽게', val: '쓴맛과 떫은맛을 줄이고 깔끔하고 부드럽게' }
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setAiStyleHint(opt.val)}
                  className={`bn-pill px-2.5 py-1 text-[11px] ${aiStyleHint === opt.val ? 'active' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleGenerateAiRecipe}
                className="bn-btn-accent flex-1 min-w-[200px] py-2.5 px-3.5 text-xs font-bold"
              >
                <IconSparkles size={14} />
                <span>
                  {aiLoading
                    ? '바리스타 스킬 기준으로 레시피 설계 중...'
                    : isAiActive
                      ? '현재 조건으로 AI 레시피 다시 생성'
                      : `${activeSkill.enabled ? `${activeSkill.name} ` : ''}AI 실시간 맞춤 레시피 생성`}
                </span>
              </button>

              {isAiActive && (
                <>
                  <button
                    type="button"
                    onClick={saveLiveAiRecipeToLibrary}
                    className="bn-btn-ghost px-3 py-2.5 text-xs font-semibold shrink-0"
                  >
                    보관함에 저장
                  </button>
                  <button
                    type="button"
                    onClick={clearLiveAiRecipe}
                    className="bn-btn-ghost px-3 py-2.5 text-xs shrink-0"
                  >
                    프리셋 복귀
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {!hasGeminiKey && (
          <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
            <span className="text-xs text-[#9a9aa6]">
              설정에서 무료 Gemini API 키를 등록하면 <strong>{activeSkill.name}</strong> 스킬 기준으로 실시간 맞춤 레시피를 바로 생성할 수 있습니다.
            </span>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold shrink-0"
            >
              <IconSettings size={13} />
              <span>설정에서 Gemini 연동 →</span>
            </button>
          </div>
        )}

        {aiError && (
          <div
            className="text-xs px-3 py-2 rounded border"
            style={{ color: 'var(--bn-warn)', borderColor: 'rgba(217, 131, 78, 0.35)', background: 'var(--bn-warn-soft)' }}
          >
            {aiError}
          </div>
        )}

        {/* AI Barista Strategy, Tips & Troubleshooting */}
        {isAiActive && (
          <div
            className="p-3 rounded border space-y-2 text-xs"
            style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
          >
            {activeRecipe.aiGrindAdvice && (
              <div className="text-[#d6d6de]">
                <span className="font-bold" style={{ color: 'var(--bn-accent)' }}>
                  분쇄도 조언 ·{' '}
                </span>
                {activeRecipe.aiGrindAdvice}
              </div>
            )}
            {activeRecipe.aiBaristaTips && activeRecipe.aiBaristaTips.length > 0 && (
              <ul className="space-y-1 text-[#b4b4be] list-disc pl-4">
                {activeRecipe.aiBaristaTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            )}
            {(activeRecipe.aiTroubleshootBitter || activeRecipe.aiTroubleshootSour) && (
              <div
                className="pt-2 border-t space-y-1 text-[11px] text-[#b4b4be]"
                style={{ borderColor: 'var(--bn-border)' }}
              >
                <div className="font-bold text-[#d6d6de]">바리스타 조정 팁 (트러블슈팅)</div>
                {activeRecipe.aiTroubleshootBitter && (
                  <div>
                    <span className="text-[#9a9aa6] font-semibold">쓰거나 떫을 때: </span>
                    {activeRecipe.aiTroubleshootBitter}
                  </div>
                )}
                {activeRecipe.aiTroubleshootSour && (
                  <div>
                    <span className="text-[#9a9aa6] font-semibold">산미가 튀거나 밍밍할 때: </span>
                    {activeRecipe.aiTroubleshootSour}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tier Filter Pills & Preset Recipes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#9a9aa6] font-semibold">
            베이스 프리셋 레시피 (원두·도징 실시간 자동 보정)
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {isDrip
            ? DRIP_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectDripTier(t.id)}
                  className={`bn-pill px-3 py-1.5 text-xs shrink-0 ${s.dripTier === t.id ? 'active' : ''}`}
                >
                  {t.name}
                </button>
              ))
            : ESP_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectEspTier(t.id)}
                  className={`bn-pill px-3 py-1.5 text-xs shrink-0 ${s.espTier === t.id ? 'active' : ''}`}
                >
                  {t.name}
                </button>
              ))}
        </div>

        {filteredSessionRecipes.length === 0 ? (
          <div className="bn-subcard p-5 text-center text-sm text-[#9a9aa6] space-y-2.5">
            <div>현재 필터 조건에 표시할 레시피가 없습니다.</div>
            {!isDrip && (
              <button
                type="button"
                onClick={() => setModal({ type: 'espressoManage' })}
                className="bn-btn-accent px-3.5 py-2 text-xs"
              >
                에스프레소 순서·표시 설정 열기
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {filteredSessionRecipes.map((rec) => {
              const active = !isAiActive && activeRecipe.id === rec.id;
              const badgeText = isDrip
                ? DRIP_TIER_LABELS[rec.dripTier || 'official'] || '레시피'
                : ESP_TIER_LABELS[rec.espTier || 'classic'] || '샷';
              const recTemp = computeRecommendedTempC(activeBean, rec.category, rec, isDrip ? null : activeMachine).tempC;
              const recTime = isDrip
                ? fmtTime(computeDripSchedule(rec, Math.round(s.doseG * rec.ratio), s.isIced, activeBean, s.doseG).totalSec)
                : `${rec.targetMinSec || 25}~${rec.targetMaxSec || 32}s`;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => selectRecipe(rec.id)}
                  className="text-left p-3.5 rounded transition cursor-pointer"
                  style={{
                    background: active ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                    border: active ? '1px solid var(--bn-accent)' : '1px solid var(--bn-border)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                      style={{
                        borderColor: active ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                        color: active ? 'var(--bn-accent)' : 'var(--bn-muted)'
                      }}
                    >
                      {badgeText}
                    </span>
                    <span className="text-xs text-[#9a9aa6] tabular">
                      1:{rec.ratio} · {recTemp}°C · {recTime}
                    </span>
                  </div>
                  <div className="text-base font-bold text-[#f5f5f3]">{rec.title}</div>
                  <div className="text-xs text-[#9a9aa6] line-clamp-1 mt-0.5">{rec.desc}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Recipe Detail & Live Ratio Calculator */}
      <div className="bn-subcard p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="text-base font-bold text-[#f5f5f3]">{activeRecipe.title}</div>
              {isAiActive && (
                <span
                  className="text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] border"
                  style={{
                    borderColor: 'var(--bn-accent)',
                    color: 'var(--bn-accent)',
                    background: 'var(--bn-accent-soft)'
                  }}
                >
                  AI 맞춤
                </span>
              )}
            </div>
            <div className="text-xs text-[#9a9aa6] mt-1 leading-relaxed">{activeRecipe.desc}</div>
          </div>
          {!isAiActive && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setModal({ type: 'pourGuide', recipeId: activeRecipe.id })}
                className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold"
              >
                <IconCompass size={13} />
                <span>도해</span>
              </button>
              {activeRecipe.guideUrl && (
                <a
                  href={activeRecipe.guideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bn-btn-ghost px-2.5 py-1.5 text-xs no-underline"
                >
                  <IconExternalLink size={12} />
                  <span>설명</span>
                </a>
              )}
            </div>
          )}
        </div>

        {isDrip && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#9a9aa6] font-semibold">추출 스타일</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleIced(false)}
                className={`bn-pill px-3 py-1.5 text-xs ${!s.isIced ? 'active' : ''}`}
              >
                <IconFlame size={13} />
                <span>HOT</span>
              </button>
              <button
                type="button"
                onClick={() => toggleIced(true)}
                className={`bn-pill px-3 py-1.5 text-xs ${s.isIced ? 'active' : ''}`}
              >
                <IconSnowflake size={13} />
                <span>ICE 급랭</span>
              </button>
            </div>
          </div>
        )}

        {/* 3 Big Steppers (Dose syncs grinder live, Temp shows bean recommendation) */}
        <div className="grid grid-cols-3 gap-2">
          <div
            className="p-2.5 rounded border text-center space-y-1.5"
            style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
          >
            <div className="text-xs text-[#9a9aa6]">원두 도징{hasSavedDose ? ' · 기본' : ''}</div>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => adjustDose(-1)} className="bn-btn-ghost w-8 h-8 text-sm font-bold">
                -
              </button>
              <span className="text-base font-bold tabular text-[#f5f5f3]">{s.doseG}g</span>
              <button type="button" onClick={() => adjustDose(1)} className="bn-btn-ghost w-8 h-8 text-sm font-bold">
                +
              </button>
            </div>
          </div>

          <div
            className="p-2.5 rounded border text-center space-y-1.5"
            style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
          >
            <div className="text-xs text-[#9a9aa6]">추출 비율</div>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => adjustRatio(-1)} className="bn-btn-ghost w-8 h-8 text-sm font-bold">
                -
              </button>
              <span className="text-base font-bold tabular text-[#f5f5f3]">1:{fmtNum(s.ratio, 1)}</span>
              <button type="button" onClick={() => adjustRatio(1)} className="bn-btn-ghost w-8 h-8 text-sm font-bold">
                +
              </button>
            </div>
          </div>

          <div
            className="p-2.5 rounded border text-center space-y-1.5"
            style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
          >
            <div className="text-xs text-[#9a9aa6]">추출 수온</div>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => adjustTemp(-1)} className="bn-btn-ghost w-8 h-8 text-sm font-bold">
                -
              </button>
              <span className="text-base font-bold tabular text-[#f5f5f3]">{s.tempC}°C</span>
              <button type="button" onClick={() => adjustTemp(1)} className="bn-btn-ghost w-8 h-8 text-sm font-bold">
                +
              </button>
            </div>
          </div>
        </div>

        {/* Live Bean Temperature & Grinder Sync Bar */}
        <div
          className="px-3 py-2.5 rounded border space-y-1.5 text-xs"
          style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[#9a9aa6]">
              원두 권장 수온 ·{' '}
              <strong className="text-[#f5f5f3] tabular">{tempRec.tempC}°C</strong>{' '}
              <span className="text-[#8e8e98]">({tempRec.reason})</span>
            </span>
            {s.tempC !== tempRec.tempC && !isAiActive ? (
              <button
                type="button"
                onClick={applyRecommendedTemp}
                className="bn-btn-ghost px-2 py-0.5 text-[11px] font-semibold"
              >
                {tempRec.tempC}°C 맞추기
              </button>
            ) : (
              <span className="font-semibold" style={{ color: 'var(--bn-sage)' }}>
                ● 적정 수온 적용됨
              </span>
            )}
          </div>
          <div
            className="flex items-center justify-between gap-2 pt-1.5 border-t flex-wrap"
            style={{ borderColor: 'var(--bn-border)' }}
          >
            <span className="text-[#9a9aa6]">
              연동 분쇄도 ·{' '}
              <strong className="text-[#f5f5f3] tabular">
                {activeGrinder.name} {formatGrinderVal(activeGrinder, s.grinderValue)}
              </strong>
            </span>
            <span className="text-[#8e8e98] tabular">
              권장 {formatGrinderVal(activeGrinder, grindSpec.min)}~{formatGrinderVal(activeGrinder, grindSpec.max)}
            </span>
          </div>
        </div>

        {/* Target Water / Yield & Appropriate Bypass */}
        <div
          className="px-3.5 py-3 rounded border space-y-2 text-sm"
          style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
        >
          {isDrip ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[#9a9aa6]">총 목표 물량</span>
                <span className="font-bold text-base tabular" style={{ color: 'var(--bn-accent)' }}>
                  {totalWaterMl}ml
                </span>
              </div>
              {s.isIced && dripSched && (
                <div className="flex items-center justify-between text-xs text-[#b0b0ba]">
                  <span>급랭 분할 (60% / 40%)</span>
                  <span className="tabular font-semibold text-[#f5f5f3]">
                    뜨거운 물 {dripSched.hotWater}ml + 얼음 {dripSched.iceGrams}g
                  </span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[#9a9aa6]">목표 샷 추출량</span>
                <span className="font-bold text-base tabular" style={{ color: 'var(--bn-accent)' }}>
                  {fmtNum(targetYieldG, 1)}g
                </span>
              </div>
              {bypassMl > 0 && (
                <div
                  className="flex items-center justify-between text-xs pt-2 border-t gap-2"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  <span className="text-[#9a9aa6] shrink-0">
                    {activeRecipe.waterOrder === 'milk_after' ? '권장 스팀 밀크' : '적정 가수량'}
                  </span>
                  <span className="font-semibold tabular text-[#f5f5f3] text-right">
                    {bypassMl}ml ·{' '}
                    <span className="text-[#a6a6b2] font-normal">
                      {activeRecipe.waterOrder === 'water_first'
                        ? '온수 먼저 → 위에 샷 추출'
                        : activeRecipe.waterOrder === 'shot_first'
                          ? '샷 먼저 → 온수/냉수 추가'
                          : '샷 추출 후 스팀 밀크 푸어'}
                    </span>
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Live Adapted Step Schedule Preview */}
        {isDrip && dripSched && dripSched.steps.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9a9aa6] font-semibold">실시간 단계별 주수 가이드</span>
              <span className="text-[#8e8e98] tabular">총 예상 {fmtTime(dripSched.totalSec)}</span>
            </div>
            <div className="space-y-1.5">
              {dripSched.steps.map((st) => (
                <div
                  key={st.idx}
                  className="px-3 py-2 rounded border text-xs space-y-0.5"
                  style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#f5f5f3]">
                      {st.idx + 1}. {st.label}
                    </span>
                    <span className="tabular font-semibold" style={{ color: 'var(--bn-accent)' }}>
                      {fmtTime(st.startSec)}~{fmtTime(st.endSec)} · +{st.pourG}g (누적 {st.cumWater}g)
                    </span>
                  </div>
                  <div className="text-[#9a9aa6] leading-relaxed">{st.tip}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EY% Calculator */}
        <div>
          <button
            type="button"
            onClick={toggleEyCalc}
            className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] cursor-pointer"
          >
            {s.showEyCalc ? '▼ EY% 수율 계산기 접기' : '▶ EY% 추출 수율 계산기 (TDS 입력)'}
          </button>
          {s.showEyCalc && (
            <div
              className="mt-2 flex items-center justify-between gap-2 px-3 py-2.5 rounded border"
              style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#9a9aa6]">TDS (%)</span>
                <input
                  type="number"
                  step="0.01"
                  placeholder={isDrip ? '1.35' : '9.50'}
                  value={s.tdsPercent}
                  onChange={(e) => setTdsPercent(e.target.value)}
                  className="bn-input w-24 px-2.5 py-1.5 text-sm tabular"
                />
              </div>
              <div className="text-sm tabular">
                <span className="text-[#9a9aa6] mr-1.5">추정 EY</span>
                <span className="font-bold" style={{ color: 'var(--bn-accent)' }}>
                  {eyPercent != null ? `${eyPercent.toFixed(1)}%` : '--'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  // --- STEP 04: TIMER & TASTING ---
  const step4Card = <TimerPanel />;

  const summaryPill = [
    activeBean?.name || '원두',
    `${s.doseG}g`,
    `${s.tempC}°C`,
    isDrip
      ? `${activeDripper.name}${s.pourMethod === 'simpledrip' ? '+SimpleDrip' : ''}`
      : activeMachine.name,
    `${activeGrinder.name} ${formatGrinderVal(activeGrinder, s.grinderValue)}`
  ].join(' · ');

  return (
    <div className="space-y-4">
      {/* Top 4-Step Progress Bar (Minimal Line Style) */}
      <div className="bn-card p-3 space-y-2">
        <div className="grid grid-cols-4 gap-1.5">
          {STEP_META.map((item) => {
            const isActive = isUnfolded
              ? spread === 1
                ? item.id <= 2
                : item.id >= 3
              : step === item.id;
            const isPast = isUnfolded ? spread === 2 && item.id <= 2 : item.id < step;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goStep(item.id)}
                className="px-2 py-2.5 rounded text-center transition cursor-pointer border"
                style={{
                  borderColor: isActive ? 'var(--bn-accent)' : 'var(--bn-border)',
                  background: isActive ? 'var(--bn-accent-soft)' : 'transparent',
                  color: isActive ? 'var(--bn-accent)' : isPast ? 'var(--bn-ink)' : 'var(--bn-muted)'
                }}
              >
                <div className="text-xs font-bold tabular leading-none">{item.num}</div>
                <div className="text-xs font-semibold mt-1 truncate leading-tight">{item.short}</div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-[#9a9aa6] px-1">
          <span className="truncate">{summaryPill}</span>
          <span className="shrink-0 font-semibold" style={{ color: 'var(--bn-accent)' }}>
            {isUnfolded
              ? spread === 1
                ? '펼침 2단계 · 1~2단계'
                : '펼침 2단계 · 3~4단계'
              : `${step} / 4단계`}
          </span>
        </div>
      </div>

      {/* Main Step Area */}
      <div className="bn-step-spread">
        {isUnfolded ? (
          spread === 1 ? (
            <>
              {step1Card}
              {step2Card}
            </>
          ) : (
            <>
              {step3Card}
              {step4Card}
            </>
          )
        ) : (
          <>
            {step === 1 && step1Card}
            {step === 2 && step2Card}
            {step === 3 && step3Card}
            {step === 4 && step4Card}
          </>
        )}
      </div>

      {/* Previous / Next Step Navigation Footer */}
      <div className="bn-card p-3.5 flex items-center justify-between gap-3">
        {isUnfolded ? (
          <>
            <button
              type="button"
              disabled={spread === 1}
              onClick={handlePrev}
              className="bn-btn-ghost px-4 py-3 text-sm font-bold disabled:opacity-35"
            >
              ← 이전 (01 원두 · 02 장비)
            </button>
            {spread === 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="bn-btn-accent px-5 py-3 text-sm font-bold"
              >
                다음: 03 레시피 · 04 추출 →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goStep(1)}
                className="bn-btn-ghost px-4 py-3 text-sm font-bold"
              >
                ↺ 새 추출 시작 (01 원두)
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={step === 1}
              onClick={handlePrev}
              className="bn-btn-ghost flex-1 py-3 text-sm font-bold disabled:opacity-35"
            >
              ← 이전{step > 1 ? ` (${STEP_META[step - 2].short})` : ''}
            </button>
            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="bn-btn-accent flex-[1.4] py-3 text-sm font-bold"
              >
                다음: {STEP_META[step].short} →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goStep(1)}
                className="bn-btn-accent flex-[1.4] py-3 text-sm font-bold"
              >
                ↺ 새 추출 (01 원두)
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
