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

  // AI 레시피가 직접 지정한 권장 눈금이 있다면 시작값으로 존중
  if (recipe?.isAiGenerated && typeof recipe.aiRecommendedGrindVal === 'number' && !Number.isNaN(recipe.aiRecommendedGrindVal)) {
    const aiVal = Math.max(0, Number(recipe.aiRecommendedGrindVal.toFixed(dec)));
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
  recipe: Recipe | undefined,
  machine: EspressoMachine | null
): number {
  if (mode === 'espresso') {
    const m = machine || state.machines.find((x) => x.id === state.session.machineId) || state.machines[0];
    const saved = state.prefs?.machineDoseMap?.[m.id];
    return saved != null ? Number(saved) : m.recommendedDoseG;
  }
  return state.prefs?.dripDoseG != null ? Number(state.prefs.dripDoseG) : (recipe?.doseG ?? 18);
}
