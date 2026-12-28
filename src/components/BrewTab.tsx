import React, { useEffect, useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIP_TIERS, ESP_TIERS } from '../data/equipment';
import {
  beanFreshness,
  buildLiveContextKey,
  computeDripSchedule,
  computeEquipmentDoseGuide,
  computeLiveAdaptSummary,
  computeRecipeDoseGuide,
  computeRecommendedTempC,
  fmtDoseG,
  fmtNum,
  fmtTime,
  formatGrinderVal,
  getRecipeGrindSpec
} from '../utils/brewCalc';
import {
  generateRealtimeAiRecipe,
  getCachedRealtimeAiRecipe,
  prefetchRealtimeAiRecipe
} from '../utils/geminiRecipe';
import { getBaristaSkillConfig } from '../utils/baristaSkill';
import {
  getAutoAiRecipeEnabled,
  getSavedGeminiApiKey,
  saveAutoAiRecipeEnabled,
  saveGeminiApiKey
} from '../utils/geminiVision';
import { markLocalStateUpdated } from '../utils/gistSync';
import { useFoldViewport } from '../utils/foldViewport';
import type { BrewStep } from '../types';
import {
  IconArrowUpDown,
  IconClipboard,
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
import { EditionCtaButton, EditionMasthead } from './EditionUi';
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

const STEP_META: Array<{ id: BrewStep; num: string; short: string }> = [
  { id: 1, num: '01', short: '원두·용량' },
  { id: 2, num: '02', short: '모드·온도' },
  { id: 3, num: '03', short: '장비' },
  { id: 4, num: '04', short: '레시피' },
  { id: 5, num: '05', short: '추출세팅' },
  { id: 6, num: '06', short: '추출·기록' }
];

function compactGearName(name: string): string {
  return name
    .replace(/^1Zpresso\s+/i, '')
    .replace(/^말코닉\s+/, '')
    .replace(/^타임모어\s+/, '')
    .replace(/^킹그라인더\s+/, '')
    .replace(/^브레빌\s+/, '브레빌')
    .replace(/\s*Ver\.?\s*2/i, '')
    .trim();
}

function compactBeanName(name?: string): string {
  if (!name) return '미선택';
  const clean = name.replace(/\s*(워시드|내추럴|허니|애너로빅|블렌드)$/g, '').trim();
  return clean.length > 9 ? `${clean.slice(0, 8)}…` : clean || name;
}

const StepNumBadge: React.FC<{ num: string }> = ({ num }) => {
  const { state } = useBrew();
  const edition = state.designEdition || 'lumina';

  if (edition === 'atelier') {
    return (
      <span
        className="bn-serif italic text-sm font-bold pr-2 border-r shrink-0"
        style={{
          borderColor: 'var(--bn-border-strong)',
          color: 'var(--bn-accent)'
        }}
      >
        N°{num}
      </span>
    );
  }

  if (edition === 'kinetic') {
    return (
      <span
        className="px-1.5 py-0.5 text-[11px] font-mono font-black leading-none shrink-0"
        style={{
          background: '#0a0c10',
          color: '#b8f33b'
        }}
      >
        {num}
      </span>
    );
  }

  if (edition === 'chrono') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10.5px] font-mono font-bold border shrink-0"
        style={{
          borderColor: 'var(--bn-accent-border)',
          background: 'var(--bn-subcard)',
          color: 'var(--bn-accent)'
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--bn-accent)' }} />
        CH-{num}
      </span>
    );
  }

  return (
    <span
      className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full tabular shrink-0 border"
      style={{
        borderColor: 'var(--bn-accent-border)',
        background: 'var(--bn-accent-soft)',
        color: 'var(--bn-accent)'
      }}
    >
      {num}
    </span>
  );
};

export const BrewTab: React.FC = () => {
  const {
    state,
    setModal,
    openSettings,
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
    setDoseG,
    adjustRatio,
    adjustTemp,
    toggleIced,
    toggleEyCalc,
    setTdsPercent,
    completeBrewAndReset,
    skillSyncRevision,
    scheduleAutoSync
  } = useBrew();

  const [showAllBeans, setShowAllBeans] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiStyleHint, setAiStyleHint] = useState('');
  const [lastAiMeta, setLastAiMeta] = useState<{ fromCache: boolean; elapsedMs: number } | null>(null);
  const [autoAiEnabled, setAutoAiEnabled] = useState<boolean>(() => getAutoAiRecipeEnabled());
  const [inlineApiKey, setInlineApiKey] = useState('');
  const [keyVersion, setKeyVersion] = useState(0);
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const lastAutoAiContextRef = useRef<string>('');
  const aiReqSeqRef = useRef<number>(0);

  // Section refs for guided scroll-down within each step
  const doseSectionRef = useRef<HTMLDivElement | null>(null);
  const step2CardRef = useRef<HTMLElement | null>(null);
  const tempStyleSectionRef = useRef<HTMLDivElement | null>(null);
  const pourMethodSectionRef = useRef<HTMLDivElement | null>(null);
  const grinderSectionRef = useRef<HTMLDivElement | null>(null);
  const step4CardRef = useRef<HTMLElement | null>(null);
  const autoNavTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (skillSyncRevision === 0) return;
    setAutoAiEnabled(getAutoAiRecipeEnabled());
    setKeyVersion((v) => v + 1);
  }, [skillSyncRevision]);

  const { isUnfoldedLayout: isUnfolded } = useFoldViewport(state.simMode);
  const step: BrewStep = state.brewStep || 1;
  const spread: 1 | 2 | 3 = step <= 2 ? 1 : step <= 4 ? 2 : 3;

  const scrollViewportToTop = (behavior: ScrollBehavior = 'smooth') => {
    const vp = document.querySelector('.bn-viewport') as HTMLElement | null;
    if (vp) {
      const vpOverflow = window.getComputedStyle(vp).overflowY;
      if (vpOverflow === 'auto' || vpOverflow === 'scroll') {
        vp.scrollTo({ top: 0, behavior });
      }
    }
    window.scrollTo({ top: 0, behavior });
  };

  const scrollStep6IntoFullView = (behavior: ScrollBehavior = 'smooth') => {
    const el = document.getElementById('step6-timer-card');
    if (!el) return;
    const headerEl = document.querySelector('.bn-viewport > header') as HTMLElement | null;
    const headerH = headerEl ? headerEl.offsetHeight : 60;
    const topGap = 8;
    const vp = document.querySelector('.bn-viewport') as HTMLElement | null;
    if (vp) {
      const vpOverflow = window.getComputedStyle(vp).overflowY;
      if (vpOverflow === 'auto' || vpOverflow === 'scroll') {
        const vpRect = vp.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const rawTarget = Math.max(0, vp.scrollTop + (elRect.top - vpRect.top) - topGap);
        const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
        // 스크롤 이동 후 top > 10이면 상단 헤더가 자동으로 숨겨지므로 불필요한 상단 공백 없이 정렬
        const targetTop = Math.min(rawTarget, maxScroll) > 10 ? rawTarget : Math.max(0, rawTarget - headerH);
        vp.scrollTo({ top: targetTop, behavior });
        return;
      }
    }
    const elRect = el.getBoundingClientRect();
    const rawTarget = Math.max(0, window.scrollY + elRect.top - topGap);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const targetTop = Math.min(rawTarget, maxScroll) > 10 ? rawTarget : Math.max(0, rawTarget - headerH);
    window.scrollTo({ top: targetTop, behavior });
  };

  const goStep = (next: BrewStep) => {
    if (autoNavTimerRef.current) {
      window.clearTimeout(autoNavTimerRef.current);
      autoNavTimerRef.current = null;
    }
    setBrewStep(next);
    setStepsExpanded(false);
    if (next !== 6) {
      scrollViewportToTop('smooth');
    }
  };

  const scrollToRef = (ref: React.RefObject<HTMLElement | null>) => {
    window.requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const scheduleStepAdvance = (next: BrewStep) => {
    if (autoNavTimerRef.current) window.clearTimeout(autoNavTimerRef.current);
    autoNavTimerRef.current = window.setTimeout(() => {
      autoNavTimerRef.current = null;
      setBrewStep(next);
      if (next !== 6) {
        scrollViewportToTop('smooth');
      }
    }, 180);
  };

  // 06 추출 단계 진입 시 상단 진행바 아래가 아닌 '06 레시피 제목'부터 전체 세부 단계가 한눈에 보이도록 스크롤 정렬
  useEffect(() => {
    if (step !== 6) return;
    const raf = window.requestAnimationFrame(() => {
      scrollStep6IntoFullView('smooth');
    });
    const followUp = window.setTimeout(() => {
      scrollStep6IntoFullView('smooth');
    }, 90);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(followUp);
    };
  }, [step, isUnfolded]);

  const handlePrev = () => {
    if (isUnfolded) {
      if (spread === 2) goStep(1);
      else if (spread === 3) goStep(3);
    } else if (step > 1) {
      goStep((step - 1) as BrewStep);
    }
  };

  const handleNext = () => {
    if (isUnfolded) {
      if (spread === 1) goStep(3);
      else if (spread === 2) goStep(5);
    } else if (step < 6) {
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

  const hasGeminiKey = Boolean(getSavedGeminiApiKey()) || keyVersion < 0;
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

  const equipDoseGuide = computeEquipmentDoseGuide({
    mode: s.mode,
    dripperId: activeDripper.id,
    dripperName: activeDripper.name,
    pourMethod: s.pourMethod || 'kettle',
    machine: isDrip ? null : activeMachine,
    bean: activeBean,
    currentDoseG: s.doseG
  });

  const activeRecipeDoseGuide = computeRecipeDoseGuide({
    recipe: activeRecipe,
    mode: s.mode,
    dripperId: activeDripper.id,
    pourMethod: s.pourMethod || 'kettle',
    machine: isDrip ? null : activeMachine,
    bean: activeBean,
    currentDoseG: s.doseG
  });

  // Guided step selection handlers (scroll down to next option / auto-advance on last option)
  const handleSelectBeanGuided = (beanId: string) => {
    selectBean(beanId);
    scrollToRef(doseSectionRef);
  };

  const handleSelectDosePresetGuided = (presetG: number) => {
    setDoseG(presetG, true);
    if (isUnfolded) {
      scrollToRef(step2CardRef);
    } else {
      scheduleStepAdvance(2);
    }
  };

  const handleApplyRecommendedDose = (targetG: number, keepCurrentRecipeMode = true) => {
    if (keepCurrentRecipeMode) {
      const nextCtx = buildLiveContextKey({
        beanId: activeBean?.id,
        mode: s.mode,
        dripperId: activeDripper.id,
        pourMethod: s.pourMethod || 'kettle',
        machineId: activeMachine.id,
        grinderId: activeGrinder.id,
        doseG: targetG,
        isIced: s.isIced
      });
      lastAutoAiContextRef.current = `${nextCtx}|${state.campingMode ? 'camp' : 'home'}|${aiStyleHint.trim()}`;
    }
    setDoseG(targetG);
  };

  const handleSelectModeGuided = (mode: 'drip' | 'espresso') => {
    selectMode(mode);
    scrollToRef(tempStyleSectionRef);
  };

  const handleSelectTempStyleGuided = (isIced: boolean) => {
    toggleIced(isIced);
    scheduleStepAdvance(3);
  };

  const handleSelectDripperGuided = (dripperId: string) => {
    selectDripper(dripperId);
    scrollToRef(pourMethodSectionRef);
  };

  const handleSelectPourMethodGuided = (methodId: 'kettle' | 'simpledrip') => {
    selectPourMethod(methodId);
    scrollToRef(grinderSectionRef);
  };

  const handleSelectMachineGuided = (machineId: string) => {
    selectMachine(machineId);
    scrollToRef(grinderSectionRef);
  };

  const handleSelectGrinderGuided = (grinderId: string) => {
    selectGrinder(grinderId);
    if (isUnfolded) {
      setBrewStep(4);
      scrollToRef(step4CardRef);
    } else {
      scheduleStepAdvance(4);
    }
  };

  const handleSelectPresetRecipe = (recipeId: string) => {
    if (!recipeId || recipeId === '__ai_active__') return;
    // 진행 중인 자동 AI 요청이 프리셋 선택을 덮어쓰지 않도록 시퀀스 갱신 후 현재 페이지(04단계) 유지
    aiReqSeqRef.current += 1;
    setAiLoading(false);
    lastAutoAiContextRef.current = fullAutoContextKey;
    selectRecipe(recipeId);
  };

  const handleSwitchToPreset = () => {
    aiReqSeqRef.current += 1;
    setAiLoading(false);
    lastAutoAiContextRef.current = fullAutoContextKey;
    clearLiveAiRecipe();
  };

  const buildCurrentAiInput = () => ({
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
  });

  const fullAutoContextKey = `${currentContextKey}|${state.campingMode ? 'camp' : 'home'}|${aiStyleHint.trim()}`;
  const isStep4Visible = step === 4 || (isUnfolded && step === 3);

  const runGenerateAiRecipe = async (advanceOnComplete: boolean, forceRefresh = false) => {
    const key = getSavedGeminiApiKey();
    if (!key) {
      if (advanceOnComplete) {
        openSettings('integrations');
        showToast('설정 탭에서 무료 Gemini API 키를 등록해 주세요');
      }
      return;
    }

    const inputPayload = buildCurrentAiInput();

    // 이미 캐시된 조건 조합이고 강제 재생성이 아니면 스피너 없이 0ms 즉시 적용
    if (!forceRefresh) {
      const cached = getCachedRealtimeAiRecipe(inputPayload);
      if (cached) {
        aiReqSeqRef.current += 1;
        setAiLoading(false);
        setAiError('');
        setLastAiMeta({ fromCache: true, elapsedMs: 0 });
        applyLiveAiRecipe(cached.recipe);
        if (advanceOnComplete) {
          scheduleStepAdvance(5);
        }
        return;
      }
    }

    const reqSeq = ++aiReqSeqRef.current;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await generateRealtimeAiRecipe(inputPayload, key, { forceRefresh });
      if (reqSeq !== aiReqSeqRef.current) return;
      setLastAiMeta({ fromCache: Boolean(res.fromCache), elapsedMs: res.elapsedMs ?? 0 });
      applyLiveAiRecipe(res.recipe);
      if (advanceOnComplete) {
        scheduleStepAdvance(5);
      }
    } catch (e) {
      if (reqSeq !== aiReqSeqRef.current) return;
      setAiError(e instanceof Error ? e.message : 'AI 맞춤 레시피 생성에 실패했습니다.');
    } finally {
      if (reqSeq === aiReqSeqRef.current) {
        setAiLoading(false);
      }
    }
  };

  const handleGenerateAiRecipe = () => {
    const shouldForceRefresh = isAiActive && !isAiStale;
    void runGenerateAiRecipe(true, shouldForceRefresh);
  };

  useEffect(() => {
    return () => {
      if (autoNavTimerRef.current) window.clearTimeout(autoNavTimerRef.current);
    };
  }, []);

  const handleToggleAutoAi = () => {
    const next = !autoAiEnabled;
    setAutoAiEnabled(next);
    saveAutoAiRecipeEnabled(next);
    markLocalStateUpdated();
    scheduleAutoSync();
    if (next) {
      lastAutoAiContextRef.current = '';
    }
    showToast(
      next
        ? '04 레시피 단계 진입 시 실시간 Gemini 맞춤 레시피를 자동 생성합니다'
        : '자동 AI 레시피 생성을 껐습니다 (버튼 클릭 시 생성)'
    );
  };

  const handleSaveInlineApiKey = () => {
    const clean = inlineApiKey.trim();
    if (!clean) {
      showToast('Gemini API 키를 입력해 주세요');
      return;
    }
    saveGeminiApiKey(clean);
    markLocalStateUpdated();
    scheduleAutoSync();
    setInlineApiKey('');
    setKeyVersion((v) => v + 1);
    lastAutoAiContextRef.current = '';
    showToast('Gemini API 키가 등록되었습니다 · 실시간 맞춤 레시피를 생성합니다');
  };

  // 01·02단계로 초기화/복귀 시 다음 추출 세션에서도 동일 기본 조건의 AI 레시피가 자동 적용되도록 컨텍스트 추적 초기화
  useEffect(() => {
    if (step <= 2 && !isAiActive) {
      lastAutoAiContextRef.current = '';
    }
  }, [step, isAiActive]);

  // 접힘 화면 03 장비 선택 단계에서 백그라운드로 미리 AI 레시피를 준비(Prefetch)해 04 진입 시 대기시간 제거
  useEffect(() => {
    if (step !== 3 || isUnfolded) return;
    if (!autoAiEnabled || !hasGeminiKey) return;
    const timer = window.setTimeout(() => {
      prefetchRealtimeAiRecipe(buildCurrentAiInput());
    }, 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isUnfolded, autoAiEnabled, hasGeminiKey, fullAutoContextKey]);

  // 04 레시피 카드 노출 시(접힘 04단계 또는 펼침 03·04 화면) 실시간 Gemini 레시피 즉시/디바운스 생성
  useEffect(() => {
    if (!isStep4Visible) return;
    if (!autoAiEnabled || !hasGeminiKey) return;
    if (isAiActive && !isAiStale && lastAutoAiContextRef.current === fullAutoContextKey) return;
    if (lastAutoAiContextRef.current === fullAutoContextKey) return;

    // 캐시에 이미 준비된 조합이면 딜레이(0ms) 없이 즉시 반영
    if (getCachedRealtimeAiRecipe(buildCurrentAiInput())) {
      lastAutoAiContextRef.current = fullAutoContextKey;
      void runGenerateAiRecipe(false, false);
      return;
    }

    const timer = window.setTimeout(() => {
      lastAutoAiContextRef.current = fullAutoContextKey;
      void runGenerateAiRecipe(false, false);
    }, 150);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStep4Visible, autoAiEnabled, hasGeminiKey, fullAutoContextKey, isAiActive, isAiStale]);

  const tdsNum = parseFloat(s.tdsPercent);
  const eyPercent =
    !Number.isNaN(tdsNum) && tdsNum > 0 && s.doseG > 0
      ? ((isDrip ? totalWaterMl * 0.88 : s.actualYieldG) * tdsNum) / s.doseG
      : null;

  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  const handleCopyRecipeSummary = async () => {
    const equipText = isDrip
      ? `${activeDripper.name}${s.pourMethod === 'simpledrip' ? ' + SimpleDrip' : ''}`
      : activeMachine.name;
    const lines = [
      `[BREWNOTE 추출 레시피] ${activeRecipe.title}`,
      `- 원두: ${activeBean?.name || '미지정'} (${activeBean?.roastLevel || ''} · ${activeBean?.process || ''})`,
      `- 모드/온도: ${isDrip ? '브루잉(핸드드립)' : '에스프레소'} · ${s.isIced ? 'ICE' : 'HOT'}`,
      `- 장비: ${equipText} + ${activeGrinder.name}`,
      `- 그라인딩 눈금: ${formatGrinderVal(activeGrinder, s.grinderValue)} (권장 ${formatGrinderVal(activeGrinder, grindSpec.min)}~${formatGrinderVal(activeGrinder, grindSpec.max)})`,
      `- 원두량 / 비율 / 물온도: ${s.doseG}g (스윗스팟 ${fmtDoseG(activeRecipeDoseGuide.rangeG[0])}~${fmtDoseG(activeRecipeDoseGuide.rangeG[1])}g · 권장 ${fmtDoseG(activeRecipeDoseGuide.recommendedG)}g) / 1:${fmtNum(s.ratio, 1)} / ${s.tempC}°C`
    ];
    if (isDrip && dripSched) {
      lines.push(
        s.isIced
          ? `- 목표 물량: 총 ${totalWaterMl}ml (뜨거운 물 ${dripSched.hotWater}ml + 얼음 ${dripSched.iceGrams}g)`
          : `- 목표 물량: ${totalWaterMl}ml (예상 ${fmtTime(dripSched.totalSec)})`
      );
      dripSched.steps.forEach((st) => {
        lines.push(`  ${st.idx + 1}. ${fmtTime(st.startSec)}~${fmtTime(st.endSec)} ${st.label}: +${st.pourG}g (누적 ${st.cumWater}g) - ${st.tip}`);
      });
    } else {
      lines.push(`- 목표 샷: ${fmtNum(targetYieldG, 1)}g (${activeRecipe.targetMinSec || 25}~${activeRecipe.targetMaxSec || 32}초)${bypassMl > 0 ? ` · 가수 ${bypassMl}ml` : ''}`);
    }
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('추출 레시피가 클립보드에 복사되었습니다');
    } catch {
      showToast('클립보드 복사를 지원하지 않는 브라우저입니다');
    }
  };

  // Clear, high-contrast selected values displayed inside the top 6 step buttons
  const stepSelectedDisplay: Record<BrewStep, { main: string; sub?: string }> = {
    1: { main: compactBeanName(activeBean?.name), sub: `${s.doseG}g` },
    2: { main: isDrip ? '브루잉' : '에스프레소', sub: s.isIced ? 'ICE' : 'HOT' },
    3: {
      main: isDrip ? activeDripper.name : compactGearName(activeMachine.name),
      sub: compactGearName(activeGrinder.name)
    },
    4: {
      main: isAiActive ? 'AI 실시간 맞춤' : activeRecipe.title,
      sub: `1:${fmtNum(s.ratio, 1)}`
    },
    5: {
      main: `${s.tempC}°C`,
      sub: formatGrinderVal(activeGrinder, s.grinderValue)
    },
    6: {
      main: s.timerRunning
        ? fmtTime(s.elapsedSec)
        : isDrip
          ? `${totalWaterMl}ml`
          : `${fmtNum(targetYieldG, 0)}g`,
      sub: isDrip && dripSched ? fmtTime(dripSched.totalSec) : `${activeRecipe.targetMinSec || 25}~${activeRecipe.targetMaxSec || 32}s`
    }
  };

  // --- STEP 01: BEAN & DOSE SELECTION ---
  const step1Card = (
    <section className="bn-card p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <StepNumBadge num="01" />
          <h2 className="text-lg font-bold text-[#f5f5f3] truncate">원두 · 원두 용량</h2>
          <span className="text-xs text-[#8e8e98] tabular shrink-0">{state.beans.length}종</span>
        </div>
        <button
          type="button"
          onClick={() => setModal({ type: 'addBean' })}
          className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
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
                <div
                  key={bean.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectBeanGuided(bean.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectBeanGuided(bean.id);
                    }
                  }}
                  className={`bn-glass-option text-left p-3.5 ${selected ? 'active' : ''}`}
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
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs tabular text-[#9a9aa6]">
                        {bean.remainingGrams}g / {bean.totalGrams}g
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModal({ type: 'editBean', beanId: bean.id });
                        }}
                        className="bn-btn-ghost px-2 py-0.5 text-[11px] font-semibold"
                      >
                        수정
                      </button>
                    </div>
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
                </div>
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

          {/* Pure Taste Info Row + Auto Water Temp & Grind Preview */}
          {activeBean && (
            <div className="space-y-2">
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

              <div className="bn-subcard px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
                <span className="text-[#c8c8d2]">
                  원두 적정 물 온도{' '}
                  <strong className="tabular text-[#f5f5f3]" style={{ color: 'var(--bn-accent)' }}>
                    {s.tempC}°C
                  </strong>{' '}
                  <span className="text-[#8e8e98]">({tempRec.reason})</span>
                </span>
                <span className="text-[#9a9aa6] tabular">
                  {s.doseG}g 권장 분쇄 <strong className="text-[#f5f5f3]">{formatGrinderVal(activeGrinder, grindSpec.start)}</strong>
                </span>
              </div>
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

      {/* Bean Dose Control right inside Step 01 */}
      <div
        ref={doseSectionRef}
        className="pt-3.5 border-t space-y-2.5"
        style={{ borderColor: 'var(--bn-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#9a9aa6] font-semibold">
            원두 용량 (도징){hasSavedDose ? ' · 기본값 저장됨' : ''}
          </span>
          <span className="text-xs text-[#8e8e98]">프리셋 선택 시 다음 단계로 이동</span>
        </div>

        <div className="bn-subcard p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(isDrip ? [15, 18, 20, 24] : [14, 15, 18, 20]).map((presetG) => {
                const active = Math.abs(s.doseG - presetG) < 0.05;
                return (
                  <button
                    key={presetG}
                    type="button"
                    onClick={() => handleSelectDosePresetGuided(presetG)}
                    className={`bn-pill px-3 py-1.5 text-xs tabular ${active ? 'active' : ''}`}
                  >
                    {presetG}g
                  </button>
                );
              })}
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
              <div className="min-w-[68px] text-center font-bold text-xl tabular text-[#f5f5f3]">{s.doseG}g</div>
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

          <div
            className="pt-2.5 border-t space-y-1 text-xs"
            style={{ borderColor: 'var(--bn-border)' }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[#c8c8d2] tabular">
                {equipDoseGuide.sourceLabel} ·{' '}
                <strong style={{ color: 'var(--bn-accent)' }}>
                  권장 {fmtDoseG(equipDoseGuide.recommendedG)}g
                </strong>{' '}
                <span className="text-[#8e8e98]">
                  (스윗스팟 {fmtDoseG(equipDoseGuide.rangeG[0])}~{fmtDoseG(equipDoseGuide.rangeG[1])}g)
                </span>
              </span>
              {equipDoseGuide.isExactMatch ? (
                <span className="font-semibold shrink-0" style={{ color: 'var(--bn-sage)' }}>
                  ● 최적 적용됨
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleApplyRecommendedDose(equipDoseGuide.recommendedG, false)}
                  className="bn-btn-ghost px-2.5 py-1 text-[11px] font-semibold shrink-0"
                >
                  권장 {fmtDoseG(equipDoseGuide.recommendedG)}g 맞추기
                </button>
              )}
            </div>
            <div className="text-[11px] text-[#8e8e98] leading-relaxed">
              {equipDoseGuide.cautionNote || equipDoseGuide.reason}
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  // --- STEP 02: MODE (BREWING / ESPRESSO) & HOT / ICE ---
  const step2Card = (
    <section
      ref={step2CardRef}
      className="bn-card p-4 sm:p-5 space-y-5 min-w-0 max-w-full overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <StepNumBadge num="02" />
          <h2 className="text-lg font-bold text-[#f5f5f3] truncate">모드 · HOT / ICE</h2>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="space-y-2.5">
        <div className="text-xs text-[#9a9aa6] font-semibold">추출 모드 선택</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectModeGuided('drip')}
            className={`bn-glass-option text-left p-3.5 space-y-1.5 ${isDrip ? 'active' : ''}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-bold text-[#f5f5f3]">브루잉 (핸드드립)</span>
              {isDrip && (
                <span className="text-xs font-bold" style={{ color: 'var(--bn-gold, var(--bn-accent))' }}>
                  선택됨
                </span>
              )}
            </div>
            <div className="text-xs text-[var(--bn-muted)] leading-relaxed">
              V60 · 블루보틀 · 칼리타 웨이브 · SimpleDrip 등 필터 브루잉 추출
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectModeGuided('espresso')}
            className={`bn-glass-option text-left p-3.5 space-y-1.5 ${!isDrip ? 'active' : ''}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-bold text-[#f5f5f3]">에스프레소</span>
              {!isDrip && (
                <span className="text-xs font-bold" style={{ color: 'var(--bn-gold, var(--bn-accent))' }}>
                  선택됨
                </span>
              )}
            </div>
            <div className="text-xs text-[var(--bn-muted)] leading-relaxed">
              브레빌 920 · 팝앤프레스 Ver.2 고압 샷 · 아메리카노 · 롱블랙 · 라떼
            </div>
          </button>
        </div>
      </div>

      {/* HOT / ICE Selection (Last option of Step 02 → auto-advance to Step 03) */}
      <div
        ref={tempStyleSectionRef}
        className="pt-4 border-t space-y-2.5"
        style={{ borderColor: 'var(--bn-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#9a9aa6] font-semibold">음용 스타일 (HOT / ICE)</span>
          <span className="text-xs text-[#8e8e98]">선택 시 장비 단계로 자동 이동</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectTempStyleGuided(false)}
            className={`bn-glass-option text-left p-3.5 space-y-1.5 ${!s.isIced ? 'active' : ''}`}
          >
            <div className="flex items-center gap-2">
              <IconFlame size={16} />
              <span className="text-base font-bold text-[#f5f5f3]">HOT</span>
            </div>
            <div className="text-xs text-[var(--bn-muted)] leading-relaxed">
              {isDrip ? '표준 비율 온수 추출' : '따뜻한 샷 · 롱블랙 · 아메리카노'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTempStyleGuided(true)}
            className={`bn-glass-option text-left p-3.5 space-y-1.5 ${s.isIced ? 'active' : ''}`}
          >
            <div className="flex items-center gap-2">
              <IconSnowflake size={16} />
              <span className="text-base font-bold text-[#f5f5f3]">ICE</span>
            </div>
            <div className="text-xs text-[var(--bn-muted)] leading-relaxed">
              {isDrip ? '급랭 분할 (뜨거운 물 60% + 얼음 40%)' : '아이스 아메리카노 · 리스트레토 샷'}
            </div>
          </button>
        </div>
      </div>

      {/* Bean-Matched Optimal Water Temperature Control inside Step 02 */}
      <div className="pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--bn-border)' }}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-[#9a9aa6] font-semibold">
            원두 맞춤 추출 물 온도 ({tempRec.reason})
          </span>
          {s.tempC !== tempRec.tempC ? (
            <button
              type="button"
              onClick={applyRecommendedTemp}
              className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold"
            >
              권장 {tempRec.tempC}°C 맞추기
            </button>
          ) : (
            <span className="text-xs font-semibold" style={{ color: 'var(--bn-sage)' }}>
              ● 원두 적정 온도 자동 적용됨
            </span>
          )}
        </div>
        <div className="bn-subcard p-3 flex items-center justify-between gap-3">
          <div className="text-xs text-[#b0b0ba]">
            {activeBean?.name || '선택 원두'} · 권장 <strong className="text-[#f5f5f3] tabular">{tempRec.tempC}°C</strong>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => adjustTemp(-1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              title="물 온도 낮추기"
            >
              -
            </button>
            <div className="min-w-[68px] text-center font-bold text-lg tabular text-[#f5f5f3]">
              {s.tempC}°C
            </div>
            <button
              type="button"
              onClick={() => adjustTemp(1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              title="물 온도 높이기"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </section>
  );

  // --- STEP 03: EQUIPMENT SELECTION (BREWER/MACHINE + GRINDER) ---
  const step3Card = (
    <section className="bn-card p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <StepNumBadge num="03" />
          <h2 className="text-lg font-bold text-[#f5f5f3] truncate">장비 선택</h2>
        </div>
        {state.campingMode && (
          <button
            type="button"
            onClick={() => setModal({ type: 'campingGear' })}
            className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold shrink-0"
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
            <span>캠핑 모드 ON · 캠핑 장비만 표시 중</span>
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

      {/* Dripper + Pour Method OR Espresso Machine */}
      {isDrip ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs text-[#9a9aa6] font-semibold">드리퍼 선택</div>
            {activeDrippers.length === 0 ? (
              <div className="bn-subcard p-3.5 text-sm text-[#9a9aa6] flex items-center justify-between gap-2">
                <span>선택된 캠핑 드리퍼가 없습니다.</span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'campingGear' })}
                  className="bn-btn-accent px-3 py-1.5 text-xs shrink-0"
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
                    onClick={() => handleSelectDripperGuided(d.id)}
                    className={`bn-pill px-3.5 py-2 text-sm ${s.dripperId === d.id ? 'active' : ''}`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            )}
            <div className="text-xs text-[#8e8e98]">{activeDripper.desc}</div>
          </div>

          <div ref={pourMethodSectionRef} className="space-y-2">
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
                      onClick={() => handleSelectPourMethodGuided(pm.id)}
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
            <span className="text-xs text-[#9a9aa6] font-semibold">에스프레소 머신 선택</span>
            <button
              type="button"
              onClick={() => setModal({ type: 'addMachine' })}
              className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] cursor-pointer"
            >
              + 머신 추가
            </button>
          </div>
          {activeMachines.length === 0 ? (
            <div className="bn-subcard p-3.5 text-sm text-[#9a9aa6] flex items-center justify-between gap-2">
              <span>선택된 캠핑 머신이 없습니다.</span>
              <button
                type="button"
                onClick={() => setModal({ type: 'campingGear' })}
                className="bn-btn-accent px-3 py-1.5 text-xs shrink-0"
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
                    onClick={() => handleSelectMachineGuided(m.id)}
                    className={`bn-glass-option text-left p-3.5 ${active ? 'active' : ''}`}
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

      {/* Selected Equipment Optimal Bean Dose Guide & One-Tap Align */}
      <div
        className="pt-3 border-t space-y-1.5 text-xs"
        style={{ borderColor: 'var(--bn-border)' }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0 tabular text-[#c8c8d2]">
            <span className="font-semibold text-[#f5f5f3]">{equipDoseGuide.sourceLabel}</span> ·{' '}
            <strong style={{ color: 'var(--bn-accent)' }}>
              권장 {fmtDoseG(equipDoseGuide.recommendedG)}g
            </strong>{' '}
            <span className="text-[#8e8e98]">
              ({fmtDoseG(equipDoseGuide.rangeG[0])}~{fmtDoseG(equipDoseGuide.rangeG[1])}g · 현재 {fmtDoseG(s.doseG)}g)
            </span>
          </div>
          {equipDoseGuide.isExactMatch ? (
            <span className="font-semibold shrink-0" style={{ color: 'var(--bn-sage)' }}>
              ● 최적 원두량 일치
            </span>
          ) : (
            <button
              type="button"
              onClick={() => handleApplyRecommendedDose(equipDoseGuide.recommendedG, false)}
              className={`${
                equipDoseGuide.inSweetSpot ? 'bn-btn-ghost font-semibold' : 'bn-btn-accent font-bold'
              } px-2.5 py-1 text-[11px] shrink-0`}
            >
              권장 {fmtDoseG(equipDoseGuide.recommendedG)}g 적용
            </button>
          )}
        </div>
        <div className="text-[11px] text-[#9a9aa6] leading-relaxed">{equipDoseGuide.reason}</div>
        {equipDoseGuide.cautionNote && (
          <div className="text-[11px] font-medium leading-relaxed" style={{ color: 'var(--bn-warn)' }}>
            참고 · {equipDoseGuide.cautionNote}
          </div>
        )}
      </div>

      {/* Grinder Selection (Last option of Step 03 → auto-advance to Step 04) */}
      <div
        ref={grinderSectionRef}
        className="pt-3.5 border-t space-y-3"
        style={{ borderColor: 'var(--bn-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#9a9aa6] font-semibold">그라인더 선택</span>
          <div className="flex items-center gap-2.5">
            <span className="text-xs text-[#8e8e98]">선택 시 레시피 단계로 이동</span>
            <button
              type="button"
              onClick={() => setModal({ type: 'addGrinder' })}
              className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] cursor-pointer"
            >
              + 추가
            </button>
          </div>
        </div>

        {activeGrinders.length === 0 ? (
          <div className="bn-subcard p-3.5 text-sm text-[#9a9aa6] flex items-center justify-between gap-2">
            <span>선택된 캠핑 그라인더가 없습니다.</span>
            <button
              type="button"
              onClick={() => setModal({ type: 'campingGear' })}
              className="bn-btn-accent px-3 py-1.5 text-xs shrink-0"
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
                onClick={() => handleSelectGrinderGuided(g.id)}
                className={`bn-pill px-3 py-2 text-sm ${activeGrinder.id === g.id ? 'active' : ''}`}
              >
                {g.type === 'manual' ? <IconHand size={13} /> : <IconZap size={13} />}
                <span>{g.name}</span>
              </button>
            ))}
          </div>
        )}

        <div className="bn-subcard p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#f5f5f3]">{activeGrinder.name}</span>
            <span className="text-[#9a9aa6]">{activeGrinder.burr}</span>
          </div>
          <div className="text-[#c8c8d2] tabular">
            현재 {activeBean?.name || '원두'} · <strong>{s.doseG}g</strong> 기준 권장 눈금:{' '}
            <strong style={{ color: 'var(--bn-accent)' }}>
              {formatGrinderVal(activeGrinder, grindSpec.start)}
            </strong>{' '}
            <span className="text-[#8e8e98]">
              (권장 {formatGrinderVal(activeGrinder, grindSpec.min)}~{formatGrinderVal(activeGrinder, grindSpec.max)})
            </span>
          </div>
        </div>
      </div>
    </section>
  );

  // --- STEP 04: RECIPE SELECTION (REALTIME AI + COMPACT PRESET LIST WITH TOGGLEABLE DESC) ---
  const step4Card = (
    <section
      ref={step4CardRef}
      className="bn-card p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StepNumBadge num="04" />
          <h2 className="text-lg font-bold text-[#f5f5f3] whitespace-nowrap truncate">레시피 선택</h2>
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

      {/* 1. Realtime Gemini AI Recipe Option (Hairline Divider Section) */}
      <div
        className={`pt-3 border-t space-y-3 ${isAiActive ? 'pl-3 border-l-2' : ''}`}
        style={{
          borderColor: 'var(--bn-border)',
          borderLeftColor: isAiActive ? 'var(--bn-accent)' : undefined
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="text-xs font-bold inline-flex items-center gap-1" style={{ color: 'var(--bn-accent)' }}>
              <IconSparkles size={13} />
              <span>{isAiActive ? '실시간 AI 레시피 선택됨' : '실시간 AI 맞춤 레시피'}</span>
            </span>
            {activeSkill.enabled && (
              <span
                className="text-[11px] font-semibold px-1.5 py-0.5 rounded-[2px] border text-[#d6d6de]"
                style={{ borderColor: 'var(--bn-accent-border)', background: 'var(--bn-surface)' }}
              >
                스킬 · {activeSkill.name}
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
                재생성 권장
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasGeminiKey && (
              <button
                type="button"
                onClick={handleToggleAutoAi}
                className={`px-2 py-1 text-[11px] font-bold rounded-[2px] cursor-pointer ${
                  autoAiEnabled ? 'bn-btn-accent' : 'bn-btn-ghost'
                }`}
                title="04 단계 진입 시 원두·원두량·추출방식에 맞춰 실시간 Gemini 레시피를 자동 생성합니다"
              >
                자동생성 {autoAiEnabled ? 'ON' : 'OFF'}
              </button>
            )}
            <button
              type="button"
              onClick={() => openSettings('integrations')}
              className="bn-btn-ghost px-2 py-1 text-[11px] font-semibold shrink-0"
              title="설정에서 AI 바리스타 스킬 편집"
            >
              <IconSettings size={12} />
              <span>스킬 편집</span>
            </button>
          </div>
        </div>

        {hasGeminiKey ? (
          <div className="space-y-2.5">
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
                className="bn-btn-accent flex-1 min-w-[190px] py-2.5 px-3.5 text-xs font-bold"
              >
                <IconSparkles size={14} />
                <span>
                  {aiLoading
                    ? '바리스타 스킬 기준으로 실시간 레시피 생성 중...'
                    : isAiActive
                      ? '현재 조건으로 AI 레시피 다시 생성'
                      : 'AI 실시간 맞춤 레시피 생성'}
                </span>
              </button>

              {isAiActive && (
                <button
                  type="button"
                  onClick={handleSwitchToPreset}
                  className="bn-btn-ghost px-3 py-2.5 text-xs shrink-0"
                >
                  프리셋 선택
                </button>
              )}
            </div>

            {isAiActive && (
              <div
                className="px-3 py-2.5 rounded border text-xs space-y-2"
                style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-accent-border)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <div className="font-bold text-[#f5f5f3] truncate">{activeRecipe.title}</div>
                    <div className="text-[11px] text-[#9a9aa6] tabular mt-0.5">
                      현재 {fmtDoseG(s.doseG)}g · 1:{fmtNum(activeRecipe.ratio, 1)} · {activeRecipe.tempC}°C · {activeRecipe.aiModel || 'Gemini'}
                      {lastAiMeta
                        ? lastAiMeta.fromCache
                          ? ' · 캐시 즉시'
                          : lastAiMeta.elapsedMs > 0
                            ? ` · ${(lastAiMeta.elapsedMs / 1000).toFixed(1)}초`
                            : ''
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goStep(5)}
                    className="bn-btn-accent px-2.5 py-1 text-[11px] font-bold shrink-0"
                  >
                    05 세팅 보기 →
                  </button>
                </div>

                <div
                  className="pt-2 border-t space-y-1"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] text-[#c8c8d2] tabular">
                      {activeRecipeDoseGuide.sourceLabel} ·{' '}
                      <strong style={{ color: 'var(--bn-accent)' }}>
                        권장 {fmtDoseG(activeRecipeDoseGuide.recommendedG)}g
                      </strong>{' '}
                      <span className="text-[#8e8e98]">
                        (스윗스팟 {fmtDoseG(activeRecipeDoseGuide.rangeG[0])}~{fmtDoseG(activeRecipeDoseGuide.rangeG[1])}g)
                      </span>
                    </span>
                    {activeRecipeDoseGuide.isExactMatch ? (
                      <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--bn-sage)' }}>
                        ● 최적 도징 적용됨
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleApplyRecommendedDose(activeRecipeDoseGuide.recommendedG, true)}
                        className="bn-btn-ghost px-2.5 py-0.5 text-[11px] font-semibold shrink-0"
                      >
                        AI 추천 {fmtDoseG(activeRecipeDoseGuide.recommendedG)}g 맞추기
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-[#9a9aa6] leading-relaxed">
                    {activeRecipeDoseGuide.reason}
                  </div>
                  {activeRecipeDoseGuide.cautionNote && (
                    <div className="text-[11px] font-medium leading-relaxed" style={{ color: 'var(--bn-warn)' }}>
                      참고 · {activeRecipeDoseGuide.cautionNote}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="text-xs text-[#c8c8d2] leading-relaxed">
              원두 종류·원두량({s.doseG}g)·추출 장비에 맞춘 <strong>실시간 Gemini 레시피</strong>를 생성하려면 무료 Gemini API 키를 1회 등록해 주세요. (미등록 시 아래 저장된 프리셋 레시피가 표시됩니다.)
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                type="password"
                value={inlineApiKey}
                onChange={(e) => setInlineApiKey(e.target.value)}
                placeholder="AIzaSy... (Gemini API 키 바로 입력)"
                className="bn-input flex-1 min-w-[180px] px-2.5 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleSaveInlineApiKey}
                className="bn-btn-accent px-3 py-1.5 text-xs font-bold shrink-0"
              >
                키 저장 · 실시간 생성
              </button>
              <button
                type="button"
                onClick={() => openSettings('integrations')}
                className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold shrink-0"
              >
                <IconSettings size={13} />
                <span>설정 탭</span>
              </button>
            </div>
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
      </div>

      {/* 2. Tier-Grouped Preset Recipes Dropdown + Selected Recipe Info & Description Card (No Auto-Advance) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#9a9aa6] font-semibold">
            {isDrip ? '공식 · 초보자 · 챔피언십 레시피' : '에스프레소 레시피'}
          </span>
          <span className="text-xs text-[#8e8e98] tabular">
            목록 {filteredSessionRecipes.length}개 · 선택 시 상세 표시
          </span>
        </div>

        {/* Keep Recipe Type Grouping Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {isDrip
            ? DRIP_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectDripTier(t.id)}
                  className={`bn-pill px-2.5 py-1.5 text-xs shrink-0 ${s.dripTier === t.id ? 'active' : ''}`}
                >
                  {t.name}
                </button>
              ))
            : ESP_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectEspTier(t.id)}
                  className={`bn-pill px-2.5 py-1.5 text-xs shrink-0 ${s.espTier === t.id ? 'active' : ''}`}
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
          (() => {
            const previewRec =
              filteredSessionRecipes.find((r) => r.id === (!isAiActive ? activeRecipe.id : s.recipeId)) ||
              filteredSessionRecipes[0];
            const isPresetSelected = !isAiActive && activeRecipe.id === previewRec.id;
            const previewBadge = isDrip
              ? DRIP_TIER_LABELS[previewRec.dripTier || 'official'] || '레시피'
              : ESP_TIER_LABELS[previewRec.espTier || 'classic'] || '샷';
            const previewTemp = computeRecommendedTempC(
              activeBean,
              previewRec.category,
              previewRec,
              isDrip ? null : activeMachine
            ).tempC;
            const previewTotalWater = Math.round(s.doseG * previewRec.ratio);
            const previewSched = isDrip
              ? computeDripSchedule(previewRec, previewTotalWater, s.isIced, activeBean, s.doseG)
              : null;
            const previewTime = isDrip
              ? fmtTime(previewSched!.totalSec)
              : `${previewRec.targetMinSec || 25}~${previewRec.targetMaxSec || 32}초`;
            const previewGrind = getRecipeGrindSpec(
              activeGrinder,
              previewRec,
              isDrip ? null : activeMachine,
              activeBean,
              s.doseG
            );
            const previewEspYieldG = +(s.doseG * previewRec.ratio).toFixed(1);
            const previewPhases = !isDrip ? previewRec.phases || [] : [];
            const previewDoseGuide = computeRecipeDoseGuide({
              recipe: previewRec,
              mode: s.mode,
              dripperId: activeDripper.id,
              pourMethod: s.pourMethod || 'kettle',
              machine: isDrip ? null : activeMachine,
              bean: activeBean,
              currentDoseG: s.doseG
            });

            return (
              <div className="space-y-2.5">
                {/* Preset Recipe Dropdown Selector */}
                <div className="space-y-1">
                  <select
                    aria-label="프리셋 레시피 선택"
                    value={isAiActive ? '__ai_active__' : previewRec.id}
                    onChange={(e) => handleSelectPresetRecipe(e.target.value)}
                    className="bn-input w-full px-3 py-2.5 text-sm font-semibold cursor-pointer"
                    style={{
                      borderColor: isPresetSelected ? 'var(--bn-accent)' : 'var(--bn-border-strong)'
                    }}
                  >
                    {isAiActive && (
                      <option value="__ai_active__">
                        프리셋 레시피 선택 (현재 AI 레시피 적용 중 · 미리보기: {previewRec.title})
                      </option>
                    )}
                    {filteredSessionRecipes.map((rec) => {
                      const bLabel = isDrip
                        ? DRIP_TIER_LABELS[rec.dripTier || 'official'] || '레시피'
                        : ESP_TIER_LABELS[rec.espTier || 'classic'] || '샷';
                      const rTemp = computeRecommendedTempC(
                        activeBean,
                        rec.category,
                        rec,
                        isDrip ? null : activeMachine
                      ).tempC;
                      const recDose = computeRecipeDoseGuide({
                        recipe: rec,
                        mode: s.mode,
                        dripperId: activeDripper.id,
                        pourMethod: s.pourMethod || 'kettle',
                        machine: isDrip ? null : activeMachine,
                        bean: activeBean,
                        currentDoseG: s.doseG
                      }).recommendedG;
                      return (
                        <option key={rec.id} value={rec.id}>
                          [{bLabel}] {rec.title} (권장 {fmtDoseG(recDose)}g · 1:{rec.ratio} · {rTemp}°C)
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Selected / Previewed Preset Recipe Information & Description Card */}
                <div
                  className="rounded p-3.5 space-y-3 border transition"
                  style={{
                    background: isPresetSelected ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                    borderColor: isPresetSelected ? 'var(--bn-accent)' : 'var(--bn-border)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-[2px] border"
                        style={{
                          borderColor: isPresetSelected ? 'var(--bn-accent-border)' : 'var(--bn-border-strong)',
                          color: isPresetSelected ? 'var(--bn-accent)' : 'var(--bn-ink)',
                          background: 'var(--bn-surface)'
                        }}
                      >
                        {previewBadge}
                      </span>
                      {isPresetSelected ? (
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-[2px] border"
                          style={{
                            borderColor: 'var(--bn-accent)',
                            color: 'var(--bn-accent)',
                            background: 'var(--bn-surface)'
                          }}
                        >
                          ✓ 현재 적용됨
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSelectPresetRecipe(previewRec.id)}
                          className="bn-btn-accent px-2.5 py-0.5 text-[11px] font-bold"
                        >
                          이 레시피로 선택
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDrip && (
                        <button
                          type="button"
                          onClick={() => setModal({ type: 'pourGuide', recipeId: previewRec.id })}
                          className="bn-btn-ghost px-2 py-1 text-[11px] font-semibold"
                        >
                          <IconCompass size={12} />
                          <span>도해</span>
                        </button>
                      )}
                      {previewRec.guideUrl && (
                        <a
                          href={previewRec.guideUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bn-btn-ghost px-2 py-1 text-[11px] no-underline"
                        >
                          <IconExternalLink size={11} />
                          <span>가이드</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-base font-bold text-[#f5f5f3]">{previewRec.title}</div>
                    {previewRec.desc && (
                      <p className="text-xs sm:text-sm text-[#c8c8d2] leading-relaxed">{previewRec.desc}</p>
                    )}
                  </div>

                  {/* Key Recipe Specs Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs tabular">
                    <div
                      className="px-2.5 py-2 rounded border"
                      style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                    >
                      <div className="text-[11px] text-[#8e8e98]">비율 · 목표 추출량</div>
                      <div className="font-bold text-[#f5f5f3] mt-0.5">
                        1:{previewRec.ratio} ·{' '}
                        {isDrip
                          ? s.isIced && previewSched && previewSched.iceGrams > 0
                            ? `얼음 ${previewSched.iceGrams}g+물 ${previewSched.hotWater}ml`
                            : `${previewTotalWater}ml`
                          : `${fmtNum(previewEspYieldG, 1)}g${
                              previewRec.bypassWaterMl ? ` (+${previewRec.bypassWaterMl}ml)` : ''
                            }`}
                      </div>
                    </div>

                    <div
                      className="px-2.5 py-2 rounded border"
                      style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                    >
                      <div className="text-[11px] text-[#8e8e98]">권장 수온 · 예상 시간</div>
                      <div className="font-bold text-[#f5f5f3] mt-0.5">
                        {previewTemp}°C · {previewTime}
                      </div>
                    </div>

                    <div
                      className="col-span-2 px-2.5 py-2 rounded border flex items-center justify-between gap-2 flex-wrap"
                      style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                    >
                      <span className="text-[11px] text-[#8e8e98]">
                        권장 분쇄도 ({activeGrinder.name})
                      </span>
                      <span className="font-bold" style={{ color: 'var(--bn-accent)' }}>
                        {formatGrinderVal(activeGrinder, previewGrind.start)}{' '}
                        <span className="text-[#9a9aa6] font-normal">
                          ({previewRec.grindNote || previewGrind.short})
                        </span>
                      </span>
                    </div>

                    <div
                      className="col-span-2 px-2.5 py-2.5 rounded border space-y-1.5"
                      style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] text-[#c8c8d2]">
                          <span className="text-[#8e8e98]">{previewDoseGuide.sourceLabel}</span> ·{' '}
                          <strong style={{ color: 'var(--bn-accent)' }}>
                            권장 {fmtDoseG(previewDoseGuide.recommendedG)}g
                          </strong>{' '}
                          <span className="text-[#8e8e98]">
                            (스윗스팟 {fmtDoseG(previewDoseGuide.rangeG[0])}~{fmtDoseG(previewDoseGuide.rangeG[1])}g · 현재 {fmtDoseG(s.doseG)}g)
                          </span>
                        </span>
                        {previewDoseGuide.isExactMatch ? (
                          <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--bn-sage)' }}>
                            ● 최적 원두량 일치
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isPresetSelected) handleSelectPresetRecipe(previewRec.id);
                              handleApplyRecommendedDose(previewDoseGuide.recommendedG, true);
                            }}
                            className={`${
                              previewDoseGuide.inSweetSpot ? 'bn-btn-ghost font-semibold' : 'bn-btn-accent font-bold'
                            } px-2.5 py-1 text-[11px] shrink-0`}
                          >
                            권장 {fmtDoseG(previewDoseGuide.recommendedG)}g 맞추기
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9a9aa6] leading-relaxed font-sans">
                        {previewDoseGuide.reason}
                      </div>
                      {previewDoseGuide.cautionNote && (
                        <div
                          className="text-[11px] font-medium leading-relaxed font-sans"
                          style={{ color: 'var(--bn-warn)' }}
                        >
                          참고 · {previewDoseGuide.cautionNote}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Pour Steps / Espresso Phases Summary */}
                  {isDrip && previewSched && previewSched.steps.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--bn-border)' }}>
                      <div className="text-[11px] font-semibold text-[#9a9aa6]">
                        단계별 주수 요약 ({previewSched.steps.length}단계 · 원두 {s.doseG}g 기준)
                      </div>
                      <div className="space-y-1">
                        {previewSched.steps.map((st) => (
                          <div
                            key={st.idx}
                            className="px-2.5 py-1.5 rounded border text-xs"
                            style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-[#f5f5f3]">
                                S{st.idx + 1}. {st.label}
                              </span>
                              <span className="tabular font-semibold" style={{ color: 'var(--bn-accent)' }}>
                                {fmtTime(st.startSec)}~{fmtTime(st.endSec)} · +{st.pourG}g (누적 {st.cumWater}g)
                              </span>
                            </div>
                            {st.tip && <div className="text-[11px] text-[#9a9aa6] mt-0.5">{st.tip}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!isDrip && previewPhases.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--bn-border)' }}>
                      <div className="text-[11px] font-semibold text-[#9a9aa6]">
                        압력 · 추출 구간 요약 ({previewRec.pressureNote || `${activeMachine.pressureBar} bar`})
                      </div>
                      <div className="space-y-1">
                        {previewPhases.map((p, idx) => (
                          <div
                            key={idx}
                            className="px-2.5 py-1.5 rounded border text-xs flex items-center justify-between gap-2"
                            style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                          >
                            <span className="font-bold text-[#f5f5f3]">
                              P{idx + 1}. {p.label}
                            </span>
                            <span className="tabular text-[#c8c8d2]">
                              {p.startSec}~{p.endSec}초 ·{' '}
                              <strong style={{ color: 'var(--bn-accent)' }}>{p.pressure}</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        )}
      </div>
    </section>
  );

  // --- STEP 05: SELECTED RECIPE EXTRACTION SETTINGS & GUIDE (TEMP, GRIND DIAL, POUR SCHEDULE) ---
  const step5Card = (
    <section className="bn-card p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <StepNumBadge num="05" />
          <h2 className="text-lg font-bold text-[#f5f5f3] truncate">추출 레시피 · 세팅</h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleCopyRecipeSummary}
            className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold"
            title="선택된 추출 레시피 텍스트 복사"
          >
            <IconClipboard size={13} />
            <span>공유 복사</span>
          </button>
          {isAiActive ? (
            <button
              type="button"
              onClick={saveLiveAiRecipeToLibrary}
              className="bn-btn-ghost px-2.5 py-1.5 text-xs font-semibold"
            >
              보관함 저장
            </button>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>

      {/* Selected Recipe Title & Adaptation Badges */}
      <div className="bn-subcard p-3.5 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-base font-bold text-[#f5f5f3]">{activeRecipe.title}</span>
          {isAiActive && (
            <span
              className="text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] border"
              style={{
                borderColor: 'var(--bn-accent)',
                color: 'var(--bn-accent)',
                background: 'var(--bn-accent-soft)'
              }}
            >
              AI 맞춤{activeRecipe.aiSkillName ? ` · ${activeRecipe.aiSkillName}` : ''}
            </span>
          )}
        </div>
        <div className="text-xs text-[#9a9aa6] leading-relaxed">{activeRecipe.desc}</div>
        {liveAdapt.bullets.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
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
      </div>

      {/* Core Extraction Parameters: Dose / Ratio / Water Temp (Spacious Horizontal Stepper Rows) */}
      <div className="bn-subcard px-3.5 py-1 divide-y" style={{ borderColor: 'var(--bn-border)' }}>
        <div className="py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-semibold text-[#d4d4dc]">원두량</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => adjustDose(-1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              aria-label="원두량 줄이기"
            >
              -
            </button>
            <span className="min-w-[76px] text-center text-base font-extrabold tabular text-[#f5f5f3]">
              {s.doseG}g
            </span>
            <button
              type="button"
              onClick={() => adjustDose(1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              aria-label="원두량 늘리기"
            >
              +
            </button>
          </div>
        </div>

        <div className="py-2.5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--bn-border)' }}>
          <span className="text-xs sm:text-sm font-semibold text-[#d4d4dc]">추출 비율</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => adjustRatio(-1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              aria-label="추출 비율 줄이기"
            >
              -
            </button>
            <span className="min-w-[76px] text-center text-base font-extrabold tabular text-[#f5f5f3]">
              1:{fmtNum(s.ratio, 1)}
            </span>
            <button
              type="button"
              onClick={() => adjustRatio(1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              aria-label="추출 비율 늘리기"
            >
              +
            </button>
          </div>
        </div>

        <div className="py-2.5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--bn-border)' }}>
          <span className="text-xs sm:text-sm font-semibold text-[#d4d4dc]">물 온도</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => adjustTemp(-1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              aria-label="물 온도 낮추기"
            >
              -
            </button>
            <span className="min-w-[76px] text-center text-base font-extrabold tabular text-[#f5f5f3]">
              {s.tempC}°C
            </span>
            <button
              type="button"
              onClick={() => adjustTemp(1)}
              className="bn-btn-ghost w-9 h-9 text-base font-bold"
              aria-label="물 온도 높이기"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Bean Recommended Dose & Temp + Target Water/Yield Summary */}
      <div
        className="px-3.5 py-3 rounded border space-y-2.5 text-xs"
        style={{ background: 'var(--bn-subcard)', borderColor: 'var(--bn-border)' }}
      >
        <div className="pb-2 border-b space-y-1" style={{ borderColor: 'var(--bn-border)' }}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[#9a9aa6] tabular">
              {activeRecipeDoseGuide.sourceLabel} ·{' '}
              <strong className="text-[#f5f5f3]">{fmtDoseG(activeRecipeDoseGuide.recommendedG)}g</strong>{' '}
              <span className="text-[#8e8e98]">
                (스윗스팟 {fmtDoseG(activeRecipeDoseGuide.rangeG[0])}~{fmtDoseG(activeRecipeDoseGuide.rangeG[1])}g)
              </span>
            </span>
            {!activeRecipeDoseGuide.isExactMatch ? (
              <button
                type="button"
                onClick={() => handleApplyRecommendedDose(activeRecipeDoseGuide.recommendedG, true)}
                className="bn-btn-ghost px-2 py-0.5 text-[11px] font-semibold"
              >
                권장 {fmtDoseG(activeRecipeDoseGuide.recommendedG)}g 맞추기
              </button>
            ) : (
              <span className="font-semibold" style={{ color: 'var(--bn-sage)' }}>
                ● 최적 원두량 적용됨
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#8e8e98] leading-relaxed">
            {activeRecipeDoseGuide.cautionNote || activeRecipeDoseGuide.reason}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[#9a9aa6]">
            원두 권장 수온 · <strong className="text-[#f5f5f3] tabular">{tempRec.tempC}°C</strong>{' '}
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

        <div className="pt-2 border-t space-y-1.5 text-sm" style={{ borderColor: 'var(--bn-border)' }}>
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
                  <span>ICE 급랭 분할 (60% / 40%)</span>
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
                  {fmtNum(targetYieldG, 1)}g ({activeRecipe.targetMinSec || 25}~{activeRecipe.targetMaxSec || 32}초)
                </span>
              </div>
              {bypassMl > 0 && (
                <div className="flex items-center justify-between text-xs gap-2">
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
      </div>

      {/* Grinder Precision Dial Ruler Card (Calculated for Selected Recipe!) */}
      <div className="bn-subcard p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#f5f5f3]">
                {activeGrinder.name} · {grindSpec.label}
              </span>
              <span
                className="text-xs px-2 py-0.5 rounded-[2px] border tabular text-[#b4b4be]"
                style={{ borderColor: 'var(--bn-border)' }}
              >
                {grindSpec.micron}
              </span>
            </div>
            <div className="text-xs text-[#9a9aa6] mt-1 tabular">
              권장 {formatGrinderVal(activeGrinder, grindSpec.min)} ~ {formatGrinderVal(activeGrinder, grindSpec.max)}{' '}
              · 시작 <strong className="text-[#f5f5f3]">{formatGrinderVal(activeGrinder, grindSpec.start)}</strong>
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

        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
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
            className="flex items-center justify-between gap-2 pt-2.5 border-t flex-wrap"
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

      {/* AI Barista Strategy, Tips & Troubleshooting */}
      {isAiActive && (
        <div
          className="p-3.5 rounded border space-y-2 text-xs"
          style={{ background: 'var(--bn-subcard)', borderColor: 'var(--bn-accent-border)' }}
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
            style={{ background: 'var(--bn-subcard)', borderColor: 'var(--bn-border)' }}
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
    </section>
  );

  // --- STEP 06: TIMER & TASTING LOG ---
  const step6Card = <TimerPanel />;

  const spreadPrevLabel = spread === 2 ? '← 이전 (01 원두 · 02 모드)' : '← 이전 (03 장비 · 04 레시피)';
  const spreadNextLabel = spread === 1 ? '다음: 03 장비 · 04 레시피 →' : '다음: 05 추출세팅 · 06 추출 →';

  const currentStepBadge = isUnfolded
    ? spread === 1
      ? '01·02 / 06'
      : spread === 2
        ? '03·04 / 06'
        : '05·06 / 06'
    : `${STEP_META[step - 1].num} / 06`;

  const currentStepLabel = isUnfolded
    ? spread === 1
      ? '원두·용량 & 모드·온도'
      : spread === 2
        ? '장비 & 레시피'
        : '추출세팅 & 추출·기록'
    : STEP_META[step - 1].short;

  const compactSummaryLine = `${stepSelectedDisplay[1].main} ${stepSelectedDisplay[1].sub || ''} · ${stepSelectedDisplay[2].main} ${stepSelectedDisplay[2].sub || ''} · ${stepSelectedDisplay[5].main}`;

  const edition = state.designEdition || 'lumina';
  const isPureEdition = state.accent === 'edition' && !state.campingMode && !state.christmasMode;

  const isStepItemActive = (id: BrewStep) =>
    isUnfolded
      ? spread === 1
        ? id <= 2
        : spread === 2
          ? id >= 3 && id <= 4
          : id >= 5
      : step === id;

  const isStepItemPast = (id: BrewStep) =>
    isUnfolded ? (spread === 2 && id <= 2) || (spread === 3 && id <= 4) : id < step;

  const expandedStepSummaryGrid = stepsExpanded && (
    <div className="bn-step-grid mt-2.5 pt-2.5 border-t" style={{ borderColor: 'var(--bn-border)' }}>
      {STEP_META.map((item) => {
        const isActive = isStepItemActive(item.id);
        const isPast = isStepItemPast(item.id);
        const val = stepSelectedDisplay[item.id];
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => goStep(item.id)}
            className={`bn-glass-option px-2.5 py-2.5 text-left min-w-0 !flex flex-col justify-between gap-1.5 ${
              isActive ? 'active' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <span
                  className="text-[10px] font-bold tabular leading-none px-1 py-0.5 rounded border shrink-0"
                  style={{
                    borderColor: isActive
                      ? 'var(--bn-accent)'
                      : isPast
                        ? 'rgba(99, 176, 125, 0.45)'
                        : 'var(--bn-border)',
                    color: isActive ? 'var(--bn-accent)' : isPast ? 'var(--bn-sage)' : 'var(--bn-muted)'
                  }}
                >
                  {isPast ? '✓' : item.num}
                </span>
                <span
                  className="text-[11px] font-semibold truncate"
                  style={{ color: isActive ? 'var(--bn-accent)' : 'var(--bn-muted)' }}
                >
                  {item.short}
                </span>
              </div>
              {val.sub && (
                <span
                  className="text-[11px] font-bold tabular px-1.5 py-0.5 rounded border shrink-0 leading-none"
                  style={{
                    borderColor: isActive ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                    background: 'var(--bn-surface)',
                    color: isActive ? 'var(--bn-accent)' : 'var(--bn-ink)'
                  }}
                >
                  {val.sub}
                </span>
              )}
            </div>
            <div className="text-[13px] sm:text-sm font-bold truncate leading-snug text-[var(--bn-ink)]">
              {val.main}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Commercial Flagship Hero Masthead (landingfolio.com · styles.refero.design) */}
      <EditionMasthead
        beanName={activeBean?.name || '원두를 선택해 주세요'}
        roastLevel={activeBean?.roastLevel}
        equipmentName={isDrip ? activeDripper.name : activeMachine.name}
        grinderSummary={`${compactGearName(activeGrinder.name)} ${formatGrinderVal(activeGrinder, s.grinderValue)}`}
        doseG={s.doseG}
        totalOut={Math.round(s.doseG * s.ratio)}
        unit={isDrip ? 'ml' : 'g'}
        tempC={s.tempC}
        ratio={s.ratio}
        isIced={s.isIced}
        onQuickJumpTimer={() => goStep(6)}
        isOnTimerStep={isUnfolded ? spread === 3 : step === 6}
      />

      {/* Edition-Specific Commercial 6-Step Architecture Bar */}
      {edition === 'kinetic' ? (
        /* KINETIC LAB: Zero-Margin Exposed 2px Architectural Blueprint Stepper */
        <div className="bn-card !p-0 overflow-hidden">
          <div className="grid grid-cols-6 divide-x" style={{ borderColor: 'var(--bn-border-strong)' }}>
            {STEP_META.map((item) => {
              const isActive = isStepItemActive(item.id);
              const isPast = isStepItemPast(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goStep(item.id)}
                  className="py-2 px-1 text-center cursor-pointer transition-colors min-w-0"
                  style={{
                    background: isActive
                      ? 'var(--bn-accent)'
                      : isPast
                        ? 'rgba(184, 243, 59, 0.32)'
                        : 'transparent',
                    color: isActive ? '#ffffff' : 'var(--bn-ink)',
                    borderColor: 'var(--bn-border)'
                  }}
                >
                  <div className="text-[10.5px] font-mono font-black leading-none">
                    {isPast ? `✓${item.num}` : item.num}
                  </div>
                  <div className="text-[11px] font-extrabold truncate mt-0.5">{item.short}</div>
                </button>
              );
            })}
          </div>
          <div
            className="px-3 py-1.5 border-t flex items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--bn-border-strong)', background: 'var(--bn-surface)' }}
          >
            <span className="font-bold text-[var(--bn-ink)] truncate">
              [{currentStepBadge}] {compactSummaryLine}
            </span>
            <button
              type="button"
              onClick={() => setStepsExpanded((v) => !v)}
              className="text-[11px] font-mono font-black uppercase px-2 py-0.5 border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--bn-border-strong)', color: 'var(--bn-ink)' }}
            >
              {stepsExpanded ? 'HIDE ▲' : 'SUMMARY ▼'}
            </button>
          </div>
          {stepsExpanded && <div className="px-3 pb-3">{expandedStepSummaryGrid}</div>}
        </div>
      ) : edition === 'atelier' ? (
        /* ATELIER ROASTERY: 0.5px Magazine Chapter Index Bar */
        <div className="bn-card px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--bn-border)' }}>
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="bn-serif italic text-sm font-bold shrink-0" style={{ color: 'var(--bn-accent)' }}>
                Chapter {currentStepBadge}
              </span>
              <span className="text-xs font-bold text-[var(--bn-ink)] truncate">{currentStepLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => setStepsExpanded((v) => !v)}
              className="text-[11px] font-semibold text-[var(--bn-muted)] hover:text-[var(--bn-ink)] cursor-pointer shrink-0"
            >
              {stepsExpanded ? '요약 접기 ▲' : '전체 세팅 요약 ▼'}
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1 pt-2">
            {STEP_META.map((item) => {
              const isActive = isStepItemActive(item.id);
              const isPast = isStepItemPast(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goStep(item.id)}
                  className="pb-1.5 text-left cursor-pointer transition-all border-b-2 min-w-0"
                  style={{
                    borderColor: isActive
                      ? 'var(--bn-accent)'
                      : isPast
                        ? 'var(--bn-sage)'
                        : 'transparent'
                  }}
                >
                  <div
                    className="bn-serif text-xs font-bold leading-none"
                    style={{
                      color: isActive ? 'var(--bn-accent)' : isPast ? 'var(--bn-sage)' : 'var(--bn-muted)'
                    }}
                  >
                    {isPast ? '✓' : `N°${item.num}`}
                  </div>
                  <div
                    className="text-[11px] font-semibold truncate mt-0.5"
                    style={{ color: isActive ? 'var(--bn-ink)' : 'var(--bn-muted)' }}
                  >
                    {item.short}
                  </div>
                </button>
              );
            })}
          </div>
          {expandedStepSummaryGrid}
        </div>
      ) : edition === 'chrono' ? (
        /* CHRONO INSTRUMENT: Recessed Anodized Hardware LED Step Sequencer */
        <div className="bn-card p-2.5 sm:p-3">
          <div className="grid grid-cols-6 gap-1">
            {STEP_META.map((item) => {
              const isActive = isStepItemActive(item.id);
              const isPast = isStepItemPast(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goStep(item.id)}
                  className="rounded-[7px] px-1.5 py-1.5 border text-center cursor-pointer transition-all min-w-0"
                  style={{
                    background: isActive ? 'var(--bn-surface)' : 'var(--bn-subcard)',
                    borderColor: isActive ? 'var(--bn-accent)' : 'var(--bn-border)'
                  }}
                >
                  <span
                    className="block h-1 w-full rounded-full mb-1"
                    style={{
                      background: isActive
                        ? 'var(--bn-accent)'
                        : isPast
                          ? 'var(--bn-sage)'
                          : 'var(--bn-border)',
                      boxShadow: isActive ? '0 0 6px var(--bn-accent)' : undefined
                    }}
                  />
                  <div
                    className="text-[10.5px] font-mono font-bold leading-none"
                    style={{ color: isActive ? 'var(--bn-accent)' : 'var(--bn-ink)' }}
                  >
                    {item.num}
                  </div>
                  <div className="text-[10.5px] text-[var(--bn-muted)] truncate mt-0.5">{item.short}</div>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t text-xs" style={{ borderColor: 'var(--bn-border)' }}>
            <span className="font-mono text-[11px] text-[var(--bn-muted)] truncate">{compactSummaryLine}</span>
            <button
              type="button"
              onClick={() => setStepsExpanded((v) => !v)}
              className="text-[11px] font-mono font-bold cursor-pointer shrink-0"
              style={{ color: 'var(--bn-accent)' }}
            >
              {stepsExpanded ? '[CLOSE ▲]' : '[ALL STEPS ▼]'}
            </button>
          </div>
          {expandedStepSummaryGrid}
        </div>
      ) : (
        /* LUMINA (DEFAULT), PUCK & BROTH: Floating Segmented Pill Command Stepper */
        <div className="bn-card p-2.5 sm:p-3">
          <div className="grid grid-cols-6 gap-1 p-1 rounded-2xl border" style={{ background: 'var(--bn-subcard)', borderColor: 'var(--bn-border)' }}>
            {STEP_META.map((item) => {
              const isActive = isStepItemActive(item.id);
              const isPast = isStepItemPast(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goStep(item.id)}
                  className="rounded-xl py-1.5 px-1 text-center cursor-pointer transition-all min-w-0"
                  style={{
                    background: isActive
                      ? edition === 'lumina' && isPureEdition
                        ? 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 56%, #ec4899 100%)'
                        : 'var(--bn-accent)'
                      : 'transparent',
                    color: isActive ? '#ffffff' : isPast ? 'var(--bn-sage)' : 'var(--bn-muted)',
                    boxShadow: isActive ? '0 6px 14px -5px color-mix(in srgb, var(--bn-accent) 45%, transparent)' : undefined
                  }}
                >
                  <div className="text-[10.5px] font-extrabold tabular leading-none">
                    {isPast && !isActive ? `✓ ${item.num}` : item.num}
                  </div>
                  <div className={`text-[11px] truncate mt-0.5 ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                    {item.short}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 mt-2 px-1">
            <span className="text-xs text-[var(--bn-muted)] truncate">{compactSummaryLine}</span>
            <button
              type="button"
              onClick={() => setStepsExpanded((v) => !v)}
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 cursor-pointer"
              style={{
                borderColor: 'var(--bn-border)',
                background: 'var(--bn-subcard)',
                color: 'var(--bn-ink)'
              }}
            >
              {stepsExpanded ? '접기 ▲' : '요약 ▼'}
            </button>
          </div>
          {expandedStepSummaryGrid}
        </div>
      )}

      {/* Main Step Area */}
      <div
        key={isUnfolded ? `spread-${spread}` : `step-${step}`}
        className="bn-step-spread bn-stage-enter"
      >
        {isUnfolded ? (
          spread === 1 ? (
            <>
              {step1Card}
              {step2Card}
            </>
          ) : spread === 2 ? (
            <>
              {step3Card}
              {step4Card}
            </>
          ) : (
            <>
              {step5Card}
              {step6Card}
            </>
          )
        ) : (
          <>
            {step === 1 && step1Card}
            {step === 2 && step2Card}
            {step === 3 && step3Card}
            {step === 4 && step4Card}
            {step === 5 && step5Card}
            {step === 6 && step6Card}
          </>
        )}
      </div>

      {/* Previous / Next Step Navigation Footer (Edition-Authentic CTA Composition) */}
      <div className="bn-card p-3.5 flex items-center justify-between gap-3 flex-wrap">
        {isUnfolded ? (
          <>
            <button
              type="button"
              disabled={spread === 1}
              onClick={handlePrev}
              className="bn-btn-ghost px-4 py-2.5 text-sm font-bold disabled:opacity-35"
            >
              {spread === 1 ? '← 이전 단계' : spreadPrevLabel}
            </button>
            {spread < 3 ? (
              <EditionCtaButton onClick={handleNext} size="lg" trailingSymbol="→">
                <span>{spreadNextLabel.replace(/\s*→$/, '')}</span>
              </EditionCtaButton>
            ) : (
              <EditionCtaButton onClick={completeBrewAndReset} size="lg" trailingSymbol="↺">
                <span>브루잉 추출 완료 (기본값 초기화)</span>
              </EditionCtaButton>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={step === 1}
              onClick={handlePrev}
              className="bn-btn-ghost px-3.5 py-2.5 text-sm font-bold disabled:opacity-35 shrink-0"
            >
              ← 이전{step > 1 ? ` (${STEP_META[step - 2].short})` : ''}
            </button>
            {step < 6 ? (
              <EditionCtaButton onClick={handleNext} size="lg" trailingSymbol="→" className="flex-1 min-w-[160px]">
                <span>다음: {STEP_META[step].short}</span>
              </EditionCtaButton>
            ) : (
              <EditionCtaButton onClick={completeBrewAndReset} size="lg" trailingSymbol="↺" className="flex-1 min-w-[180px]">
                <span>추출 완료 (기본값 초기화)</span>
              </EditionCtaButton>
            )}
          </>
        )}
      </div>
    </div>
  );
};
