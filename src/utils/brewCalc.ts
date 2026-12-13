import type {
  AppState,
  Bean,
  BrewMode,
  DripStep,
  EspressoMachine,
  Grinder,
  GrindZoneKey,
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
}

export function computeDripSchedule(recipe: Recipe, totalWaterMl: number, isIced: boolean): DripSchedule {
  const hotWater = isIced ? Math.round(totalWaterMl * 0.6) : Math.round(totalWaterMl);
  const iceGrams = isIced ? Math.round(totalWaterMl * 0.4) : 0;
  const steps = recipe.steps || [];
  let cumTime = 0;
  let cumWater = 0;
  const built: BuiltDripStep[] = steps.map((st, idx) => {
    const startSec = cumTime;
    const endSec = cumTime + st.durationSec;
    const isLastPour = idx === steps.length - 1;
    let pourG = Math.round(hotWater * st.waterRatio);
    if (isLastPour && st.waterRatio > 0) {
      pourG = Math.max(0, hotWater - cumWater);
    }
    cumWater = Math.min(hotWater, cumWater + pourG);
    cumTime = endSec;
    return {
      ...st,
      idx,
      startSec,
      endSec,
      pourG,
      cumWater
    };
  });
  return { hotWater, iceGrams, totalSec: cumTime || 180, steps: built };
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
}

export function getRecipeGrindSpec(
  grinder: Grinder,
  recipe: Recipe | undefined,
  machine: EspressoMachine | null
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

  let basketTip = '';
  if (isEsp && machine && machine.portafilterMm <= 51) {
    const shift = grinder.stepSize < 1 ? grinder.stepSize : Math.max(1, Math.round(grinder.dialStepFine / 2));
    min = +(min + shift).toFixed(dec);
    max = +(max + shift).toFixed(dec);
    start = +(start + shift).toFixed(dec);
    basketTip = '51mm 딥 바스켓(15g) 보정: 58mm 대비 소폭 굵게 세팅 권장';
  }

  return {
    zoneKey,
    min: Number(min.toFixed(dec)),
    max: Number(max.toFixed(dec)),
    start: Number(start.toFixed(dec)),
    label: meta.label,
    short: meta.short,
    micron: meta.micron,
    basketTip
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
  const nextTempDown = Math.max(85, s.tempC - 1);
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
