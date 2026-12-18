import type {
  AppState,
  Bean,
  BrewMode,
  DripperDef,
  DripStep,
  EspressoMachine,
  Grinder,
  GrindZoneKey,
  PourMethodId,
  Recipe
} from '../types';
import { GRIND_ZONE_META } from '../data/equipment';

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function fmtNum(n: number | string, decimals = 1): string {
  const num = Number(n);
  if (Number.isNaN(num)) return '0';
  return decimals === 0 ? String(Math.round(num)) : num.toFixed(decimals);
}

export function formatGrinderVal(grinder: Grinder, val: number): string {
  const dec = grinder.stepSize < 1 ? 1 : 0;
  return `${Number(val).toFixed(dec)} ${grinder.unit}`;
}

export interface FreshnessBadge {
  label: string;
  tone: 'sage' | 'warn' | 'muted';
  days: number | null;
}

export function beanFreshness(bean: Bean): FreshnessBadge {
  if (bean.isFrozen) return { label: '냉동 보관', tone: 'muted', days: null };
  if (!bean.roastDate) return { label: '일자 미입력', tone: 'muted', days: null };
  const diff = Math.max(0, Math.floor((Date.now() - new Date(bean.roastDate).getTime()) / 86400000));
  if (diff <= 3) return { label: `D+${diff} 가스배출`, tone: 'warn', days: diff };
  if (diff <= 21) return { label: `D+${diff} 숙성 적기`, tone: 'sage', days: diff };
  return { label: `D+${diff} 풍미 주의`, tone: 'muted', days: diff };
}

export interface RecommendedTempResult {
  tempC: number;
  reason: string;
  roastBaseC: number;
  processDeltaC: number;
}

/**
 * 원두 배전도 · 가공방식 · 추출 모드에 따른 최적 추출 수온 자동 계산
 */
export function computeRecommendedTempC(
  bean: Bean | undefined,
  mode: BrewMode,
  recipe?: Recipe,
  machine?: EspressoMachine | null
): RecommendedTempResult {
  if (!bean) {
    const fallback = mode === 'espresso' ? (machine?.defaultTempC ?? recipe?.tempC ?? 93) : (recipe?.tempC ?? 92);
    return {
      tempC: fallback,
      reason: '기본 레시피 기준 수온',
      roastBaseC: fallback,
      processDeltaC: 0
    };
  }

  const roast = (bean.roastLevel || '중배전').trim();
  const roastLower = roast.toLowerCase();
  const proc = (bean.process || '워시드').trim();
  const procLower = proc.toLowerCase();

  const isMediumLight =
    roast.includes('중약') || /미디엄\s*라이트|medium[\s-]*light/i.test(roastLower);
  const isMediumDark =
    roast.includes('중강') || /미디엄\s*다크|medium[\s-]*dark/i.test(roastLower);
  const isLight =
    !isMediumLight && (roast.includes('약배전') || /라이트|light|필터/i.test(roastLower));
  const isDark =
    !isMediumDark && (roast.includes('강배전') || /다크|dark|프렌치/i.test(roastLower));

  let roastBaseC = mode === 'espresso' ? 92 : 90;
  if (mode === 'drip') {
    if (isLight) roastBaseC = 94;
    else if (isMediumLight) roastBaseC = 92;
    else if (isMediumDark) roastBaseC = 88;
    else if (isDark) roastBaseC = 86;
    else roastBaseC = 90; // 중배전
  } else {
    if (isLight) roastBaseC = 94;
    else if (isMediumLight) roastBaseC = 93;
    else if (isMediumDark) roastBaseC = 90;
    else if (isDark) roastBaseC = 88;
    else roastBaseC = 92; // 중배전
  }

  let processDeltaC = 0;
  if (proc.includes('애너로빅') || /무산소|카보닉|발효|anaerobic|carbonic|co-?ferment/i.test(procLower)) {
    processDeltaC = mode === 'drip' ? -2 : -1;
  } else if (proc.includes('디카페인') || /decaf/i.test(procLower)) {
    processDeltaC = mode === 'drip' ? -2 : -1;
  } else if (proc.includes('내추럴') || proc.includes('네추럴') || /natural/i.test(procLower)) {
    processDeltaC = -1;
  } else if ((proc.includes('허니') || /펄프드|honey|pulped/i.test(procLower)) && mode === 'drip') {
    processDeltaC = -1;
  }

  // 레시피 특수 성향 (예: 터보샷/리스트레토 등)은 미세 반영하되 원두 특성을 우선
  let recipeDeltaC = 0;
  if (recipe?.id === 'esp_turbo' && roastBaseC > 91) {
    recipeDeltaC = -1;
  }

  const minC = mode === 'espresso' ? 87 : 84;
  const maxC = mode === 'espresso' ? 96 : 96;
  const tempC = Math.max(minC, Math.min(maxC, roastBaseC + processDeltaC + recipeDeltaC));

  const parts: string[] = [roast];
  if (proc) parts.push(proc);
  if (processDeltaC < 0) parts.push(`${processDeltaC}°C 보정`);
  else if (isLight) parts.push('고온 추출');
  else if (isMediumDark || isDark) parts.push('저온 부드럽게');

  return {
    tempC,
    reason: parts.join(' · '),
    roastBaseC,
    processDeltaC
  };
}

export interface BuiltDripStep extends DripStep {
  idx: number;
  startSec: number;
  endSec: number;
  pourG: number;
  cumWater: number;
}

export interface DripSchedule {
  hotWater: number;
  iceGrams: number;
  totalSec: number;
  steps: BuiltDripStep[];
  adaptNotes: string[];
}

/**
 * 원두(숙성도·배전도·가공방식) + 도징량 + ICE 여부에 따라 실시간으로 푸어 스케줄 계산
 */
export function computeDripSchedule(
  recipe: Recipe,
  totalWaterMl: number,
  isIced: boolean,
  bean?: Bean,
  doseG?: number
): DripSchedule {
  const hotWater = isIced ? Math.round(totalWaterMl * 0.6) : Math.round(totalWaterMl);
  const iceGrams = isIced ? Math.round(totalWaterMl * 0.4) : 0;
  const baseSteps = recipe.steps || [];
  const adaptNotes: string[] = [];

  // AI 실시간 생성 레시피는 이미 현재 원두·도징량 기준으로 시간이 짜여 있으므로 그대로 사용
  const isAi = Boolean(recipe.isAiGenerated);
  const effectiveDose = doseG != null && doseG > 0 ? doseG : recipe.doseG;
  const doseDiff = effectiveDose - (recipe.doseG || 16);

  let bloomTimeDelta = 0;
  let pourTimeDelta = 0;
  let bloomExtraTip = '';
  let finishExtraTip = '';

  if (!isAi) {
    if (bean) {
      const fresh = beanFreshness(bean);
      if (fresh.days != null && fresh.days <= 4) {
        bloomTimeDelta += 10;
        bloomExtraTip = ` (D+${fresh.days} 신선 원두 · 가스 배출을 위해 뜸 +10초)`;
        adaptNotes.push(`가스배출기 D+${fresh.days} · 뜸 +10초 연장`);
      } else if (fresh.days != null && fresh.days >= 22) {
        bloomTimeDelta -= 5;
        adaptNotes.push(`숙성 D+${fresh.days} · 뜸 -5초 단축`);
      }

      if (bean.roastLevel.includes('중강') || bean.roastLevel.includes('강배전')) {
        finishExtraTip = ' · 중강/강배전은 물줄기를 낮게 중앙 위주로 마무리';
        adaptNotes.push(`${bean.roastLevel} · 저교반 부드러운 주수`);
      } else if (bean.roastLevel.includes('약배전') && !bean.roastLevel.includes('중약')) {
        finishExtraTip = ' · 약배전 수율 확보를 위해 부드럽게 1회 스월링';
      }
    }

    if (Math.abs(doseDiff) >= 3) {
      // 도징량이 기준보다 4g 늘어날 때마다 각 푸어 대기시간 +5초 (베드 두께 반영)
      pourTimeDelta = Math.max(-10, Math.min(18, Math.round(doseDiff * 1.2)));
      adaptNotes.push(
        doseDiff > 0
          ? `도징 ${effectiveDose}g (+${fmtNum(doseDiff, 0)}g) · 추출 시간 자동 연장`
          : `도징 ${effectiveDose}g (${fmtNum(doseDiff, 0)}g) · 소량 빠른 물빠짐 반영`
      );
    }
  }

  let cumTime = 0;
  let cumWater = 0;
  const built: BuiltDripStep[] = baseSteps.map((st, idx) => {
    const isBloom = idx === 0;
    const isLast = idx === baseSteps.length - 1;
    let duration = st.durationSec;
    if (!isAi) {
      if (isBloom) {
        duration = Math.max(20, st.durationSec + bloomTimeDelta);
      } else {
        duration = Math.max(15, st.durationSec + Math.round(pourTimeDelta / Math.max(1, baseSteps.length - 1)));
      }
    }

    const startSec = cumTime;
    const endSec = cumTime + duration;
    let pourG = Math.round(hotWater * st.waterRatio);
    if (isLast && st.waterRatio > 0) {
      pourG = Math.max(0, hotWater - cumWater);
    }
    cumWater = Math.min(hotWater, cumWater + pourG);
    cumTime = endSec;

    let tip = st.tip;
    if (!isAi) {
      if (isBloom && bloomExtraTip) tip = `${tip}${bloomExtraTip}`;
      if (isLast && finishExtraTip) tip = `${tip}${finishExtraTip}`;
    }

    return {
      ...st,
      durationSec: duration,
      tip,
      idx,
      startSec,
      endSec,
      pourG,
      cumWater
    };
  });

  return { hotWater, iceGrams, totalSec: cumTime || 180, steps: built, adaptNotes };
}

export interface RecipeGrindSpec {
  zoneKey: GrindZoneKey;
  min: number;
  max: number;
  start: number;
  label: string;
  short: string;
  micron: string;
  basketTip: string;
  adjustments: string[];
}

function quantizeStep(grinder: Grinder, rawDelta: number): number {
  const step = grinder.stepSize;
  const dec = step < 1 ? 1 : 0;
  const snapped = Math.round(rawDelta / step) * step;
  return Number(snapped.toFixed(dec));
}

/**
 * 그라인더 + 레시피 + 머신 + 원두(배전도/가공) + 도징량(g)을 모두 반영한 정밀 분쇄도 구간 계산
 */
export function getRecipeGrindSpec(
  grinder: Grinder,
  recipe: Recipe | undefined,
  machine: EspressoMachine | null,
  bean?: Bean,
  doseG?: number
): RecipeGrindSpec {
  const isEsp = recipe ? recipe.category === 'espresso' : false;
  const zoneKey: GrindZoneKey = recipe?.grindZone || (isEsp ? 'esp_std' : 'drip_med');
  const meta = GRIND_ZONE_META[zoneKey] || GRIND_ZONE_META.drip_med;
  const dec = grinder.stepSize < 1 ? 1 : 0;

  let min: number;
  let max: number;
  let start: number;

  if (grinder.zones && grinder.zones[zoneKey]) {
    const z = grinder.zones[zoneKey];
    min = z.range[0];
    max = z.range[1];
    start = z.start;
  } else {
    const baseRange = isEsp ? grinder.espRange : grinder.dripRange;
    const baseDef = isEsp ? grinder.espDefault : grinder.dripDefault;
    min = baseRange[0];
    max = baseRange[1];
    start = baseDef;
  }

  const adjustments: string[] = [];
  let totalShift = 0;

  // 1. 51mm 딥 바스켓 보정 (에스프레소)
  let basketTip = '';
  if (isEsp && machine && machine.portafilterMm <= 51) {
    const shift = grinder.stepSize < 1 ? grinder.stepSize : Math.max(1, Math.round(grinder.dialStepFine / 2));
    totalShift += shift;
    basketTip = '51mm 딥 바스켓(15g) 보정: 58mm 대비 소폭 굵게 세팅 권장';
    adjustments.push('51mm 바스켓 굵게');
  }

  // 2. 원두량(도징) 실시간 보정
  if (doseG != null && doseG > 0) {
    const baseDose = isEsp ? (machine?.recommendedDoseG ?? recipe?.doseG ?? 18) : (recipe?.doseG ?? 16);
    const doseDiff = +(doseG - baseDose).toFixed(1);

    if (isEsp) {
      // 에스프레소: 기준 도징 대비 1g 증가 → 베드 저항 커짐 → 0.5 dialStepFine 굵게
      if (Math.abs(doseDiff) >= 0.5) {
        const raw = (doseDiff / 1.5) * grinder.dialStepFine;
        let shift = quantizeStep(grinder, raw);
        if (shift === 0 && Math.abs(doseDiff) >= 1) {
          shift = doseDiff > 0 ? grinder.stepSize : -grinder.stepSize;
        }
        if (shift !== 0) {
          totalShift += shift;
          const sign = doseDiff > 0 ? '+' : '';
          adjustments.push(`도징 ${doseG}g(${sign}${doseDiff}g) ${shift > 0 ? '굵게' : '곱게'}`);
        }
      }
    } else {
      // 핸드드립: 기준 도징 대비 3g 증가 → 물빠짐 저항 증가 → 0.5 dialStepFine 굵게
      if (Math.abs(doseDiff) >= 2) {
        const raw = (doseDiff / 4) * grinder.dialStepFine;
        let shift = quantizeStep(grinder, raw);
        if (shift === 0 && Math.abs(doseDiff) >= 2) {
          shift = doseDiff > 0 ? grinder.stepSize : -grinder.stepSize;
        }
        if (shift !== 0) {
          totalShift += shift;
          const sign = doseDiff > 0 ? '+' : '';
          adjustments.push(`도징 ${doseG}g(${sign}${fmtNum(doseDiff, 0)}g) ${shift > 0 ? '굵게' : '곱게'}`);
        }
      }
    }
  }

  // 3. 원두 배전도 · 가공방식 보정
  if (bean) {
    const roast = bean.roastLevel || '';
    const proc = bean.process || '';
    const unitDelta = Math.max(grinder.stepSize, quantizeStep(grinder, grinder.dialStepFine * 0.5));

    if (roast.includes('약배전') && !roast.includes('중약')) {
      totalShift -= unitDelta;
      adjustments.push('약배전 소폭 곱게');
    } else if (roast.includes('강배전') && !roast.includes('중강')) {
      totalShift += unitDelta * 2;
      adjustments.push('강배전 굵게');
    } else if (roast.includes('중강')) {
      totalShift += unitDelta;
      adjustments.push('중강배전 소폭 굵게');
    }

    if (proc.includes('디카페인') || proc.includes('애너로빅')) {
      totalShift += unitDelta;
      adjustments.push(`${proc} 미분 완화(굵게)`);
    }
  }

  const finalShift = Number(totalShift.toFixed(dec));
  min = Math.max(0, +(min + finalShift).toFixed(dec));
  max = Math.max(min + grinder.stepSize, +(max + finalShift).toFixed(dec));
  start = Math.max(0, +(start + finalShift).toFixed(dec));

  // AI 레시피가 직접 지정한 권장 눈금이 있다면 시작값으로 존중 (이후 도징량 변경 시 상대 보정 반영)
  if (recipe?.isAiGenerated && typeof recipe.aiRecommendedGrindVal === 'number' && !Number.isNaN(recipe.aiRecommendedGrindVal)) {
    let aiVal = Math.max(0, Number(recipe.aiRecommendedGrindVal.toFixed(dec)));
    if (doseG != null && doseG > 0 && recipe.doseG > 0) {
      const aiDoseDiff = +(doseG - recipe.doseG).toFixed(1);
      if (isEsp && Math.abs(aiDoseDiff) >= 0.5) {
        let shift = quantizeStep(grinder, (aiDoseDiff / 1.5) * grinder.dialStepFine);
        if (shift === 0 && Math.abs(aiDoseDiff) >= 1) shift = aiDoseDiff > 0 ? grinder.stepSize : -grinder.stepSize;
        aiVal = Math.max(0, +(aiVal + shift).toFixed(dec));
      } else if (!isEsp && Math.abs(aiDoseDiff) >= 2) {
        let shift = quantizeStep(grinder, (aiDoseDiff / 4) * grinder.dialStepFine);
        if (shift === 0) shift = aiDoseDiff > 0 ? grinder.stepSize : -grinder.stepSize;
        aiVal = Math.max(0, +(aiVal + shift).toFixed(dec));
      }
    }
    start = aiVal;
    if (aiVal < min) min = Math.max(0, +(aiVal - grinder.dialStepFine).toFixed(dec));
    if (aiVal > max) max = +(aiVal + grinder.dialStepFine).toFixed(dec);
    adjustments.unshift(`AI 추천 ${formatGrinderVal(grinder, aiVal)}`);
  }

  return {
    zoneKey,
    min: Number(min.toFixed(dec)),
    max: Number(max.toFixed(dec)),
    start: Number(start.toFixed(dec)),
    label: meta.label,
    short: meta.short,
    micron: meta.micron,
    basketTip,
    adjustments
  };
}

/**
 * 현재 브루잉 설정 조합을 식별하는 컨텍스트 키 (AI 레시피 최신 여부 판별용)
 */
export function buildLiveContextKey(params: {
  beanId?: string;
  mode: BrewMode;
  dripperId: string;
  pourMethod: PourMethodId;
  machineId: string;
  grinderId: string;
  doseG: number;
  isIced: boolean;
}): string {
  return [
    params.beanId || 'none',
    params.mode,
    params.mode === 'drip' ? `${params.dripperId}:${params.pourMethod}` : params.machineId,
    params.grinderId,
    params.doseG,
    params.isIced ? 'ice' : 'hot'
  ].join('|');
}

export interface LiveAdaptSummary {
  headline: string;
  bullets: string[];
}

export function computeLiveAdaptSummary(params: {
  bean?: Bean;
  doseG: number;
  mode: BrewMode;
  dripper: DripperDef;
  pourMethod: PourMethodId;
  machine: EspressoMachine;
  recipe: Recipe;
  tempRec: RecommendedTempResult;
  grindSpec: RecipeGrindSpec;
}): LiveAdaptSummary {
  const { bean, doseG, mode, dripper, pourMethod, machine, tempRec, grindSpec } = params;
  const bullets: string[] = [];

  if (bean) {
    const fresh = beanFreshness(bean);
    bullets.push(`수온 ${tempRec.tempC}°C (${tempRec.reason})`);
    if (fresh.days != null) {
      if (fresh.days <= 4) bullets.push(`로스팅 D+${fresh.days} · 가스배출기 뜸 시간 자동 연장`);
      else if (fresh.days <= 21) bullets.push(`로스팅 D+${fresh.days} · 숙성 적기 표준 추출`);
      else bullets.push(`로스팅 D+${fresh.days} · 향미 손실 방지를 위해 뜸 단축`);
    }
  }
  if (grindSpec.adjustments.length > 0) {
    bullets.push(`분쇄도 자동 보정: ${grindSpec.adjustments.join(', ')}`);
  }
  if (mode === 'drip' && pourMethod === 'simpledrip') {
    bullets.push('TIMEMORE SimpleDrip 13홀 샤워 주수 기준');
  } else if (mode === 'espresso' && machine.portafilterMm <= 51) {
    bullets.push(`${machine.name} (51mm · ${machine.pressureBar}bar) 수동 압력 프로파일`);
  }

  const equipLabel =
    mode === 'drip'
      ? `${dripper.name}${pourMethod === 'simpledrip' ? ' + SimpleDrip' : ''}`
      : machine.name;

  return {
    headline: `${bean?.name || '선택 원두'} · ${doseG}g · ${equipLabel}`,
    bullets
  };
}

export interface DialInAdvice {
  primary: string;
  secondary: string;
  feedbackLabel: string;
  nextGrinderVal: number;
  nextTempC: number;
  nextRatio: number;
  changes: string[];
}

export function computeDialInAdvice(
  state: AppState,
  grinder: Grinder,
  recipe: Recipe
): DialInAdvice | null {
  const s = state.session;
  const fb = s.tasteFeedback;
  if (!fb) return null;

  const curVal = Number(s.grinderValue);
  const dec = grinder.stepSize < 1 ? 1 : 0;
  const fineVal = Math.max(0, +(curVal - grinder.dialStepFine).toFixed(dec));
  const coarseVal = +(curVal + grinder.dialStepFine).toFixed(dec);
  const nextTempUp = Math.min(98, s.tempC + 1);
  const nextTempDown = Math.max(84, s.tempC - 1);
  const ratioStep = s.mode === 'espresso' ? 0.2 : 1.0;

  if (fb === 'under') {
    const changes = [`${grinder.name} ${formatGrinderVal(grinder, curVal)} → ${formatGrinderVal(grinder, fineVal)}`];
    if (nextTempUp !== s.tempC) changes.push(`수온 ${s.tempC}°C → ${nextTempUp}°C`);
    return {
      primary: `과소추출(시고 밍밍함) → ${grinder.name} 분쇄도를 ${formatGrinderVal(grinder, fineVal)}으로 곱게 조절하세요.`,
      secondary: `추출 수온을 ${nextTempUp}°C로 +1°C 높이거나 추출 비율을 소폭 늘리면 단맛이 살아납니다.`,
      feedbackLabel: '이전 피드백(시고 밍밍함) 반영',
      nextGrinderVal: fineVal,
      nextTempC: nextTempUp,
      nextRatio: s.ratio,
      changes
    };
  }
  if (fb === 'over') {
    const changes = [`${grinder.name} ${formatGrinderVal(grinder, curVal)} → ${formatGrinderVal(grinder, coarseVal)}`];
    if (nextTempDown !== s.tempC) changes.push(`수온 ${s.tempC}°C → ${nextTempDown}°C`);
    return {
      primary: `과다추출(쓰고 떫음) → ${grinder.name} 분쇄도를 ${formatGrinderVal(grinder, coarseVal)}으로 굵게 조절하세요.`,
      secondary: `수온을 ${nextTempDown}°C로 -1°C 낮추면 깔끔한 여운을 얻을 수 있습니다.`,
      feedbackLabel: '이전 피드백(쓰고 떫음) 반영',
      nextGrinderVal: coarseVal,
      nextTempC: nextTempDown,
      nextRatio: s.ratio,
      changes
    };
  }
  if (fb === 'weak') {
    const nextRatio = Math.max(s.mode === 'espresso' ? 1.4 : 12.0, +(s.ratio - ratioStep).toFixed(1));
    const changes = [`비율 1:${fmtNum(s.ratio, 1)} → 1:${fmtNum(nextRatio, 1)}`];
    return {
      primary: `농도가 연함 → 추출 비율을 1:${fmtNum(nextRatio, 1)}로 줄여 진하게 맞춰보세요.`,
      secondary: `현재 분쇄도(${formatGrinderVal(grinder, curVal)})는 유지하고 비율만 조절하면 맛 밸런스가 안정적입니다.`,
      feedbackLabel: '이전 피드백(연함) 반영',
      nextGrinderVal: curVal,
      nextTempC: s.tempC,
      nextRatio,
      changes
    };
  }
  if (fb === 'strong') {
    const nextRatio = Math.min(s.mode === 'espresso' ? 3.5 : 18.0, +(s.ratio + ratioStep).toFixed(1));
    const changes = [`비율 1:${fmtNum(s.ratio, 1)} → 1:${fmtNum(nextRatio, 1)}`];
    return {
      primary: `농도가 진함 → 추출 비율을 1:${fmtNum(nextRatio, 1)}로 넓혀 부드럽게 맞춰보세요.`,
      secondary: `원두 도징량을 1g 줄이거나 비율을 늘리면 단맛과 향미가 또렷해집니다.`,
      feedbackLabel: '이전 피드백(진함) 반영',
      nextGrinderVal: curVal,
      nextTempC: s.tempC,
      nextRatio,
      changes
    };
  }
  if (fb === 'channeling') {
    const changes = [`${grinder.name} ${formatGrinderVal(grinder, curVal)} → ${formatGrinderVal(grinder, coarseVal)} (채널링 완화)`];
    return {
      primary: `시면서 씀(불균일·채널링) → WDT 분배·수평 탬핑을 점검하고 분쇄도를 ${formatGrinderVal(grinder, coarseVal)}로 소폭 굵게 풀어보세요.`,
      secondary: s.mode === 'espresso'
        ? '저압 프리인퓨전을 2초 더 길게 주거나 퍽 스크린을 활용하면 채널링이 크게 줄어듭니다.'
        : '뜸 들이기 직후 가볍게 2회 스월링하고, 푸어 물줄기를 낮고 일정하게 유지하세요.',
      feedbackLabel: '이전 피드백(시면서 씀 · 채널링) 반영',
      nextGrinderVal: coarseVal,
      nextTempC: s.tempC,
      nextRatio: s.ratio,
      changes
    };
  }
  return {
    primary: `밸런스 우수! ${recipe.title} 기준 현재 세팅(${grinder.name} ${formatGrinderVal(grinder, curVal)} · ${s.tempC}°C)을 유지하세요.`,
    secondary: '이 원두를 다음에 다시 고르면 지금의 최적 세팅이 자동으로 적용됩니다.',
    feedbackLabel: '밸런스 우수 세팅 유지',
    nextGrinderVal: curVal,
    nextTempC: s.tempC,
    nextRatio: s.ratio,
    changes: [`${grinder.name} ${formatGrinderVal(grinder, curVal)}`, `수온 ${s.tempC}°C`, `비율 1:${fmtNum(s.ratio, 1)}`]
  };
}

export function getDefaultDoseForMode(
  state: AppState,
  mode: BrewMode,
  _recipe: Recipe | undefined,
  machine: EspressoMachine | null
): number {
  if (mode === 'espresso') {
    const m = machine || state.machines.find((x) => x.id === state.session.machineId) || state.machines[0];
    const saved = state.prefs?.machineDoseMap?.[m.id];
    return saved != null ? Number(saved) : m.recommendedDoseG;
  }
  return state.prefs?.dripDoseG != null ? Number(state.prefs.dripDoseG) : 18;
}

export function fmtDoseG(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export interface DoseGuideResult {
  recommendedG: number;
  rangeG: [number, number];
  sourceLabel: string;
  reason: string;
  statusTone: 'optimal' | 'sweetspot' | 'adjust';
  statusText: string;
  cautionNote?: string;
  isExactMatch: boolean;
  inSweetSpot: boolean;
}

function finalizeDoseGuide(params: {
  mode: BrewMode;
  pourMethod: PourMethodId;
  currentDoseG: number;
  recommendedG: number;
  rangeG: [number, number];
  sourceLabel: string;
  reason: string;
  customCaution?: string;
}): DoseGuideResult {
  const { mode, pourMethod, currentDoseG, recommendedG, rangeG, sourceLabel, reason, customCaution } = params;
  const tol = mode === 'espresso' ? 0.35 : 0.5;
  const isExactMatch = Math.abs(currentDoseG - recommendedG) <= tol;
  const inSweetSpot = isExactMatch || (currentDoseG >= rangeG[0] - 0.05 && currentDoseG <= rangeG[1] + 0.05);
  const statusTone: DoseGuideResult['statusTone'] = isExactMatch ? 'optimal' : inSweetSpot ? 'sweetspot' : 'adjust';

  const recStr = `${fmtDoseG(recommendedG)}g`;
  const rangeStr = `${fmtDoseG(rangeG[0])}~${fmtDoseG(rangeG[1])}g`;

  let statusText = '';
  if (isExactMatch) {
    statusText = `최적 권장량 ${recStr} 적용됨`;
  } else if (inSweetSpot) {
    statusText = `스윗스팟 범위 내 (${rangeStr} · 권장 ${recStr})`;
  } else if (currentDoseG < rangeG[0]) {
    statusText = `권장 ${recStr} · 스윗스팟(${rangeStr})보다 적음`;
  } else {
    statusText = `권장 ${recStr} · 스윗스팟(${rangeStr})보다 많음`;
  }

  let cautionNote = customCaution;
  if (!inSweetSpot && !cautionNote) {
    if (mode === 'drip') {
      if (currentDoseG < rangeG[0]) {
        cautionNote = `현재 ${fmtDoseG(currentDoseG)}g은 원두 베드가 얕아 물이 빠르게 빠지며 연하거나 산미가 튀기 쉽습니다.`;
      } else if (pourMethod === 'simpledrip') {
        cautionNote = `현재 ${fmtDoseG(currentDoseG)}g은 총 물양이 250ml를 넘어 심플드립 상단 수조 용량을 초과할 수 있습니다.`;
      } else {
        cautionNote = `현재 ${fmtDoseG(currentDoseG)}g은 원두층이 두꺼워 배수가 느려지고 후반부 쓴맛·텁텁함이 강해질 수 있습니다.`;
      }
    } else {
      if (currentDoseG < rangeG[0]) {
        cautionNote = `현재 ${fmtDoseG(currentDoseG)}g은 바스켓 상단 공간이 남아 채널링(물길 쏠림)과 묽은 과소추출이 생기기 쉽습니다.`;
      } else {
        cautionNote = `현재 ${fmtDoseG(currentDoseG)}g은 바스켓 과충전으로 샤워스크린 간섭 및 과압·떫은맛이 날 수 있습니다.`;
      }
    }
  }

  return {
    recommendedG,
    rangeG,
    sourceLabel,
    reason,
    statusTone,
    statusText,
    cautionNote,
    isExactMatch,
    inSweetSpot
  };
}

/**
 * 장비 물리 구조(드리퍼 크기·심플드립 수조·포터필터 바스켓 규격) + 원두 배전도 기반 최적 원두량 가이드
 */
export function computeEquipmentDoseGuide(params: {
  mode: BrewMode;
  dripperId: string;
  dripperName?: string;
  pourMethod: PourMethodId;
  machine?: EspressoMachine | null;
  bean?: Bean;
  currentDoseG: number;
}): DoseGuideResult {
  const { mode, dripperId, dripperName, pourMethod, machine, bean, currentDoseG } = params;
  const roast = bean?.roastLevel || '';
  const proc = bean?.process || '';
  const isStrictLight = roast.includes('약배전') && !roast.includes('중약');
  const isDarkOrDecaf =
    (roast.includes('강배전') && !roast.includes('중강')) ||
    proc.includes('디카페인') ||
    /decaf/i.test(proc);

  if (mode === 'espresso') {
    const is51mm = Boolean(machine && (machine.portafilterMm <= 51 || machine.id === 'm_poppress2'));
    if (is51mm) {
      return finalizeDoseGuide({
        mode,
        pourMethod,
        currentDoseG,
        recommendedG: 15,
        rangeG: [14, 16],
        sourceLabel: '팝앤프레스 51mm 최적 규격',
        reason: '51mm 딥 바스켓 물리 한계(14~16g) 기준 15g에서 피스톤 압력과 단맛·크레마 밀도가 가장 이상적입니다.',
        customCaution:
          currentDoseG > 16
            ? `51mm 바스켓에 ${fmtDoseG(currentDoseG)}g은 과충전되어 피스톤 과부하 및 퍽 스크린 간섭이 발생합니다 (15g 강력 권장).`
            : undefined
      });
    }

    const baseEsp = machine?.recommendedDoseG || 18;
    const mName = machine?.name ? machine.name.split(' ')[0] : '58mm';
    if (isStrictLight) {
      return finalizeDoseGuide({
        mode,
        pourMethod,
        currentDoseG,
        recommendedG: +(baseEsp + 0.5).toFixed(1),
        rangeG: [baseEsp, +(baseEsp + 1.5).toFixed(1)],
        sourceLabel: `${mName} 58mm · 약배전 보정`,
        reason: `밀도가 높은 약배전 원두는 바스켓 부피가 줄어들어 ${fmtDoseG(baseEsp + 0.5)}g 도징 시 헤드스페이스와 단맛 수율이 더 좋아집니다.`
      });
    }
    if (isDarkOrDecaf) {
      return finalizeDoseGuide({
        mode,
        pourMethod,
        currentDoseG,
        recommendedG: baseEsp,
        rangeG: [+(baseEsp - 1).toFixed(1), +(baseEsp + 0.5).toFixed(1)],
        sourceLabel: `${mName} 58mm · 배전/디카페인 보정`,
        reason: `부피 팽창이 큰 강배전·디카페인 원두는 ${fmtDoseG(baseEsp)}g 이하로 담아야 스크린 간섭과 탄 쓴맛 없이 깔끔합니다.`
      });
    }
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: baseEsp,
      rangeG: [+(baseEsp - 0.5).toFixed(1), +(baseEsp + 1).toFixed(1)],
      sourceLabel: `${mName} 58mm 더블 표준`,
      reason: '58mm 더블 바스켓의 적정 헤드스페이스와 9bar 저항을 형성해 단맛·바디감이 가장 풍부해지는 정량입니다.'
    });
  }

  // 핸드드립 모드
  if (pourMethod === 'simpledrip') {
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: 15,
      rangeG: [14, 16],
      sourceLabel: '심플드립 250ml 수조 스윗스팟',
      reason: '심플드립 상단 물통(최대 250ml) 안에서 1:16 추출수(240ml)가 넘침 없이 맞아떨어지는 최적 용량입니다.'
    });
  }

  if (dripperId === 'kalita185') {
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: 20,
      rangeG: [20, 25],
      sourceLabel: '칼리타 185 플랫베드 스윗스팟',
      reason: '넓은 185 바닥면은 20g 이상에서 적정 원두층 두께가 확보되어 채널링 없이 단맛과 바디감이 깊어집니다.'
    });
  }
  if (dripperId === 'kalita155') {
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: 15,
      rangeG: [15, 18],
      sourceLabel: '칼리타 155 1컵 스윗스팟',
      reason: '소형 155 바스켓에서 수위 넘침 없이 균일한 플랫베드 높이를 유지해 단맛 밸런스가 가장 좋은 용량입니다.'
    });
  }
  if (dripperId === 'bluebottle') {
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: 22,
      rangeG: [18, 24],
      sourceLabel: '블루보틀 드리퍼 공식 스윗스팟',
      reason: '40개 모세관 리브 유속과 대나무 필터 두께가 블루보틀 공식 싱글컵 규격(22g : 350ml)에서 가장 맛있게 작동합니다.'
    });
  }
  if (dripperId === 'v60') {
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: 15,
      rangeG: [15, 20],
      sourceLabel: '하리오 V60 1~2컵 스윗스팟',
      reason: '원뿔 리브의 빠른 유속을 살리는 1컵 정량(15g · 호프만/공식) ~ 20g(4:6 메서드) 구간이 가장 선명하고 깔끔합니다.'
    });
  }
  if (dripperId === 'clever') {
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: 16,
      rangeG: [15, 20],
      sourceLabel: '클레버 침출 스윗스팟',
      reason: '침출 챔버의 열 보존율과 서버 배수 속도가 가장 조화롭게 유지되는 1인 표준 도징량입니다.'
    });
  }

  return finalizeDoseGuide({
    mode,
    pourMethod,
    currentDoseG,
    recommendedG: 16,
    rangeG: [15, 20],
    sourceLabel: `${dripperName || '드리퍼'} 권장 스윗스팟`,
    reason: '1~2컵 추출에서 원두 베드 두께와 추출 수율이 가장 안정적인 표준 원두량입니다.'
  });
}

/**
 * 선택된 레시피(공식·프리셋·커스텀·실시간 AI 레시피) 기준 최적 원두량 가이드
 */
export function computeRecipeDoseGuide(params: {
  recipe: Recipe;
  mode: BrewMode;
  dripperId: string;
  pourMethod: PourMethodId;
  machine?: EspressoMachine | null;
  bean?: Bean;
  currentDoseG: number;
}): DoseGuideResult {
  const { recipe, mode, dripperId, pourMethod, machine, bean, currentDoseG } = params;
  const is51mm = Boolean(mode === 'espresso' && machine && (machine.portafilterMm <= 51 || machine.id === 'm_poppress2'));

  // 1. 실시간 Gemini AI 레시피
  if (recipe.isAiGenerated) {
    if (typeof recipe.aiRecommendedDoseG === 'number' && !Number.isNaN(recipe.aiRecommendedDoseG) && recipe.aiRecommendedDoseG > 0) {
      let recG = +recipe.aiRecommendedDoseG.toFixed(1);
      let rangeG: [number, number];
      if (is51mm) {
        recG = Math.max(14, Math.min(16, recG > 16 ? 15 : recG));
        rangeG = [14, 16];
      } else if (mode === 'espresso') {
        rangeG = [Math.max(10, +(recG - 1).toFixed(1)), +(recG + 1).toFixed(1)];
      } else if (pourMethod === 'simpledrip') {
        recG = Math.max(13, Math.min(16, recG));
        rangeG = [14, 16];
      } else {
        rangeG = [Math.max(10, Math.round(recG - 2)), Math.round(recG + 2)];
      }
      return finalizeDoseGuide({
        mode,
        pourMethod,
        currentDoseG,
        recommendedG: recG,
        rangeG,
        sourceLabel: 'AI 바리스타 최적 도징',
        reason:
          recipe.aiDoseAdvice ||
          '현재 원두의 배전도·가공방식과 장비 바스켓 규격을 분석해 AI 바리스타가 제안한 가장 맛있는 원두량입니다.'
      });
    }
    return computeEquipmentDoseGuide({
      mode,
      dripperId,
      pourMethod,
      machine,
      bean,
      currentDoseG
    });
  }

  // 2. 에스프레소 + 팝앤프레스 51mm 조합은 물리 바스켓 규격(14~16g)을 최우선 보호
  if (mode === 'espresso' && is51mm) {
    const rec51 =
      recipe.id === 'r_esp_declining'
        ? recipe.doseG
        : recipe.id === 'r_esp_ristretto' || recipe.id === 'r_esp_flatwhite'
          ? 15.5
          : recipe.id === 'r_esp_allonge'
            ? 14.5
            : 15;
    return finalizeDoseGuide({
      mode,
      pourMethod,
      currentDoseG,
      recommendedG: rec51,
      rangeG: [14, 16],
      sourceLabel: recipe.id === 'r_esp_declining' ? '팝앤프레스 공식 권장량' : '51mm 바스켓 맞춤 최적량',
      reason:
        recipe.id === 'r_esp_declining' && recipe.doseReason
          ? recipe.doseReason
          : `${recipe.title} 프로파일을 팝앤프레스 51mm 바스켓(14~16g 한계)에서 과압 없이 가장 맛있게 내리는 용량입니다.`
    });
  }

  // 3. 공식·초보자·챔피언십·커스텀 레시피
  const recG = recipe.doseG || (mode === 'espresso' ? machine?.recommendedDoseG || 18 : 16);
  const defaultSpread = mode === 'espresso' ? 1 : 2;
  const rangeG: [number, number] = recipe.sweetSpotRangeG || [
    Math.max(5, +(recG - defaultSpread).toFixed(1)),
    +(recG + defaultSpread).toFixed(1)
  ];

  let sourceLabel = '레시피 최적 원두량';
  if (recipe.isCustom) {
    sourceLabel = '커스텀 레시피 기준량';
  } else if (mode === 'drip') {
    if (recipe.dripTier === 'official') sourceLabel = '공식 가이드 설계 원두량';
    else if (recipe.dripTier === 'championship') sourceLabel = '챔피언십 레시피 최적량';
    else sourceLabel = '레시피 권장 스윗스팟';
  } else {
    sourceLabel = '58mm 레시피 최적 도징';
  }

  const reason =
    recipe.doseReason ||
    (mode === 'drip'
      ? `${recipe.title}의 분할 푸어 유속과 목표 수율이 가장 균형 있게 나오는 기준 원두량입니다.`
      : `${recipe.title}의 압력 프로파일과 크레마 밀도가 가장 안정적으로 구현되는 기준 도징량입니다.`);

  return finalizeDoseGuide({
    mode,
    pourMethod,
    currentDoseG,
    recommendedG: recG,
    rangeG,
    sourceLabel,
    reason
  });
}
