import type { AppState, PourMethodId } from '../types';
import { createDefaultState, DEFAULT_BROTH_LIQUID_COLOR, STORAGE_KEY } from '../data/defaults';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { computeRecommendedTempC, getRecipeGrindSpec } from './brewCalc';
import { normalizeHex } from './color';

const DEFAULTS_MIGRATION_V2_KEY = 'brewnote_defaults_20261218_v3';
const DEFAULTS_MIGRATION_V4_KEY = 'brewnote_defaults_20261218_v4';
const CHRISTMAS_SEASON_INIT_KEY = 'brewnote_liquid_glass_fold8_init_v1';
const DESIGN_EDITIONS_MIGRATION_V1_KEY = 'brewnote_design_editions_20261220_v1';

export function mergeAndMigrateState(parsed: Partial<AppState> | null | undefined): AppState {
  const base = createDefaultState();
  if (!parsed || typeof parsed !== 'object') return base;

  const merged: AppState = {
    ...base,
    ...parsed,
    prefs: {
      ...base.prefs,
      ...(parsed.prefs || {}),
      machineDoseMap: {
        ...base.prefs.machineDoseMap,
        ...(parsed.prefs?.machineDoseMap || {})
      },
      lastGrinderByMode: {
        ...base.prefs.lastGrinderByMode,
        ...(parsed.prefs?.lastGrinderByMode || {})
      },
      lastRecipeByMode: {
        ...base.prefs.lastRecipeByMode,
        ...(parsed.prefs?.lastRecipeByMode || {})
      },
      lastTempByMode: {
        ...base.prefs.lastTempByMode,
        ...(parsed.prefs?.lastTempByMode || {})
      },
      lastRpmByMode: {
        ...base.prefs.lastRpmByMode,
        ...(parsed.prefs?.lastRpmByMode || {})
      }
    },
    session: {
      ...base.session,
      ...(parsed.session || {}),
      timerRunning: false
    }
  };

  if (merged.session.dripperId === 'simpledrip') {
    merged.session.dripperId = 'v60';
    merged.session.pourMethod = 'simpledrip';
  }
  if (!merged.session.pourMethod) merged.session.pourMethod = 'kettle';
  if (merged.session.dripperId === 'clever' && merged.session.pourMethod === 'simpledrip') {
    merged.session.pourMethod = 'kettle';
  }

  if (!['normal', 'large', 'xlarge'].includes(merged.fontSize)) {
    merged.fontSize = 'normal';
  }
  if (!merged.fontFamily || !['default', 'system'].includes(merged.fontFamily)) {
    merged.fontFamily = 'default';
  }
  if (!merged.designEdition || !['lumina', 'atelier', 'chrono', 'kinetic', 'puck', 'broth'].includes(merged.designEdition)) {
    merged.designEdition = 'lumina';
  }
  merged.brothLiquidColor = normalizeHex(merged.brothLiquidColor) || DEFAULT_BROTH_LIQUID_COLOR;
  if (!merged.themeMode || !['system', 'dark', 'light'].includes(merged.themeMode)) {
    merged.themeMode = 'system';
  }
  if (!merged.settingsSubTab || !['display', 'brew', 'integrations', 'sync'].includes(merged.settingsSubTab)) {
    merged.settingsSubTab = 'display';
  }
  if (![1, 2, 3, 4, 5, 6].includes(merged.brewStep)) {
    merged.brewStep = 1;
  }

  merged.campingMode = Boolean(merged.campingMode);
  if (parsed.christmasMode === undefined) {
    merged.christmasMode = true;
  } else {
    merged.christmasMode = Boolean(parsed.christmasMode);
  }
  merged.auroraBg = parsed.auroraBg === undefined ? false : Boolean(parsed.auroraBg);
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(CHRISTMAS_SEASON_INIT_KEY) !== '1') {
      localStorage.setItem(CHRISTMAS_SEASON_INIT_KEY, '1');
    }
    if (typeof localStorage !== 'undefined' && localStorage.getItem(DESIGN_EDITIONS_MIGRATION_V1_KEY) !== '1') {
      merged.designEdition = 'lumina';
      merged.accent = 'edition';
      merged.christmasMode = false;
      localStorage.setItem(DESIGN_EDITIONS_MIGRATION_V1_KEY, '1');
      saveState(merged);
    }
  } catch {
    // Ignore storage errors
  }
  merged.campingDrippers = Array.isArray(merged.campingDrippers)
    ? merged.campingDrippers.filter((id) => DRIPPERS.some((d) => d.id === id))
    : [...base.campingDrippers];
  merged.campingPourMethods = Array.isArray(merged.campingPourMethods)
    ? (merged.campingPourMethods.filter((id) => POUR_METHODS.some((p) => p.id === id)) as PourMethodId[])
    : [...base.campingPourMethods];

  merged.grinders = (merged.grinders || base.grinders).map((g) => {
    const def = base.grinders.find((d) => d.id === g.id);
    const isCamping =
      g.isCamping !== undefined ? Boolean(g.isCamping) : def ? Boolean(def.isCamping) : g.type === 'manual';
    return def ? { ...def, ...g, isCamping, zones: g.zones || def.zones, note: def.note } : { ...g, isCamping };
  });

  merged.machines = (merged.machines || base.machines).map((m) => {
    const def = base.machines.find((d) => d.id === m.id);
    const isCamping =
      m.isCamping !== undefined ? Boolean(m.isCamping) : def ? Boolean(def.isCamping) : m.type === 'manual_press';
    return def ? { ...def, ...m, isCamping } : { ...m, isCamping };
  });

  const existingRecipes = (merged.recipes || base.recipes).map((r) => {
    const def = base.recipes.find((d) => d.id === r.id);
    const shouldUpgradeBbOfficial =
      def && r.id === 'r_bb_official' && !r.isCustom && (r.doseG === 18 || r.ratio === 15);
    return def
      ? {
          ...def,
          ...r,
          hidden: Boolean(r.hidden),
          doseG: shouldUpgradeBbOfficial ? def.doseG : r.doseG || def.doseG,
          ratio: shouldUpgradeBbOfficial ? def.ratio : r.ratio || def.ratio,
          desc: shouldUpgradeBbOfficial ? def.desc : r.desc || def.desc,
          steps: shouldUpgradeBbOfficial ? def.steps : r.steps || def.steps,
          sweetSpotRangeG: r.sweetSpotRangeG || def.sweetSpotRangeG,
          doseReason: r.doseReason || def.doseReason,
          brewer: def.pourMethod === 'simpledrip' ? def.brewer : r.brewer || def.brewer,
          pourMethod: def.pourMethod || r.pourMethod,
          compatibleBrewers: def.compatibleBrewers || r.compatibleBrewers,
          espTier: r.espTier || def.espTier,
          pressureNote: r.pressureNote || def.pressureNote,
          phases: r.phases || def.phases,
          grindZone: r.grindZone || def.grindZone,
          guideUrl: def.guideUrl || r.guideUrl,
          guideLabel: def.guideLabel || r.guideLabel,
          techniques: def.techniques || r.techniques
        }
      : { ...r, hidden: Boolean(r.hidden) };
  });

  const existingIds = new Set(existingRecipes.map((r) => r.id));
  const missingDefaults = base.recipes.filter((def) => !existingIds.has(def.id));
  merged.recipes = [...existingRecipes, ...missingDefaults];

  const espList = merged.recipes.filter((r) => r.category === 'espresso');
  if (espList.length > 0 && espList.every((r) => r.hidden)) {
    espList[0].hidden = false;
  }
  if (merged.session.mode === 'espresso') {
    const curRec = merged.recipes.find((r) => r.id === merged.session.recipeId);
    if (!curRec || curRec.hidden) {
      const firstVis = merged.recipes.find((r) => r.category === 'espresso' && !r.hidden);
      if (firstVis) merged.session.recipeId = firstVis.id;
    }
  }

  merged.beans = (merged.beans || base.beans).map((b) => {
    const def = base.beans.find((d) => d.id === b.id);
    if (b.id === 'bean_guatemala' && b.nextDialIn?.tempC === 94) {
      return {
        ...b,
        nextDialInNote: def?.nextDialInNote || '브레빌 920 롱블랙 · 말코닉 X64 SD 1.0 · 90°C 추천',
        nextDialIn: {
          ...b.nextDialIn,
          tempC: 90,
          changes: def?.nextDialIn?.changes || b.nextDialIn.changes
        }
      };
    }
    if (def && b.nextDialIn === undefined) return { ...b, nextDialIn: def.nextDialIn };
    return b;
  });

  // 기존 초기 스냅샷에서 중강배전 과테말라가 94°C로 고정되어 있던 경우 적정 수온으로 자동 보정
  merged.logs = (merged.logs || base.logs).map((l) => {
    // productUrl 없이 업로드 완료로 잘못 표기된 초기 기록은 재업로드 버튼이 보이도록 복원
    if (l.googlePhotoUploaded && !l.googlePhotoUrl) {
      return { ...l, googlePhotoUploaded: false };
    }
    return l;
  });

  const activeBean = merged.beans.find((b) => b.id === merged.session.beanId) || merged.beans[0];
  if (
    activeBean &&
    activeBean.id === 'bean_guatemala' &&
    merged.session.tempC === 94 &&
    merged.prefs.lastTempByMode[merged.session.mode] === undefined
  ) {
    const curRec = merged.recipes.find((r) => r.id === merged.session.recipeId) || merged.recipes[0];
    const curM =
      merged.session.mode === 'espresso'
        ? merged.machines.find((m) => m.id === merged.session.machineId) || merged.machines[0]
        : null;
    merged.session.tempC = computeRecommendedTempC(activeBean, merged.session.mode, curRec, curM).tempC;
    merged.session.appliedDialIn = null;
  }

  // 신규 기본값 마이그레이션 (홈: 칼리타185+064S / 브레빌+말코닉, 캠핑: 칼리타155+1Zpresso / 팝앤프레스+1Zpresso, 별점 기본 3점)
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(DEFAULTS_MIGRATION_V2_KEY) !== '1') {
      merged.grinders = merged.grinders.map((g) => ({
        ...g,
        isDefaultDrip: g.id === 'g_064s',
        isDefaultEspresso: g.id === 'g_x64sd',
        isCamping: g.id === 'g_kultra' ? true : g.isCamping
      }));
      merged.machines = merged.machines.map((m) => ({
        ...m,
        isDefault: m.id === 'm_breville920',
        isCamping: m.id === 'm_poppress2' ? true : m.isCamping
      }));
      const restCampDrip = merged.campingDrippers.filter((id) => id !== 'kalita155');
      merged.campingDrippers = ['kalita155', ...restCampDrip];
      merged.prefs.lastGrinderByMode = {};
      merged.prefs.lastRecipeByMode = {};

      const isCamp = merged.campingMode;
      merged.session.dripperId = isCamp ? 'kalita155' : 'kalita185';
      merged.session.machineId = isCamp ? 'm_poppress2' : 'm_breville920';
      merged.session.grinderId = isCamp
        ? 'g_kultra'
        : merged.session.mode === 'espresso'
          ? 'g_x64sd'
          : 'g_064s';
      merged.session.liveAiRecipe = null;
      merged.session.appliedDialIn = null;
      merged.session.rating = 3;

      const targetRec =
        merged.session.mode === 'drip'
          ? merged.recipes.find((r) => r.category === 'drip' && r.brewer === merged.session.dripperId && r.pourMethod !== 'simpledrip') ||
            merged.recipes.find((r) => r.category === 'drip')
          : merged.recipes.find((r) => r.category === 'espresso' && !r.hidden) ||
            merged.recipes.find((r) => r.category === 'espresso');

      const curG = merged.grinders.find((g) => g.id === merged.session.grinderId) || merged.grinders[0];
      const curM = merged.machines.find((m) => m.id === merged.session.machineId) || merged.machines[0];
      if (targetRec) {
        merged.session.recipeId = targetRec.id;
        merged.session.ratio = targetRec.ratio;
        merged.session.doseG = merged.session.mode === 'espresso' ? curM.recommendedDoseG : 18;
        merged.session.actualYieldG = +(merged.session.doseG * merged.session.ratio).toFixed(1);
        merged.session.tempC = computeRecommendedTempC(
          activeBean,
          merged.session.mode,
          targetRec,
          merged.session.mode === 'espresso' ? curM : null
        ).tempC;
        if (curG) {
          merged.session.grinderValue = getRecipeGrindSpec(
            curG,
            targetRec,
            merged.session.mode === 'espresso' ? curM : null,
            activeBean,
            merged.session.doseG
          ).start;
          if (curG.rpm) merged.session.grinderRpm = curG.rpm;
        }
      }

      localStorage.setItem(DEFAULTS_MIGRATION_V2_KEY, '1');
      saveState(merged);
    }

    // 기본 선택 모드를 에스프레소가 아닌 브루잉(핸드드립)으로 강제 보정 + 쓴맛 평가 기본값 3점 통일
    if (typeof localStorage !== 'undefined' && localStorage.getItem(DEFAULTS_MIGRATION_V4_KEY) !== '1') {
      const isCamp = merged.campingMode;
      merged.session.mode = 'drip';
      merged.session.dripperId = isCamp ? 'kalita155' : 'kalita185';
      merged.session.pourMethod = 'kettle';
      merged.session.grinderId = isCamp ? 'g_kultra' : 'g_064s';
      merged.session.liveAiRecipe = null;
      merged.session.appliedDialIn = null;
      merged.session.rating = 3;
      merged.session.sensory = {
        acidity: 3,
        sweetness: 3,
        body: 3,
        bitterness: 3,
        aftertaste: 3
      };

      const dripRec =
        merged.recipes.find(
          (r) => r.category === 'drip' && r.brewer === merged.session.dripperId && r.pourMethod !== 'simpledrip'
        ) || merged.recipes.find((r) => r.category === 'drip');
      const curG = merged.grinders.find((g) => g.id === merged.session.grinderId) || merged.grinders[0];
      const beanForDrip = merged.beans.find((b) => b.id === merged.session.beanId) || merged.beans[0];
      if (dripRec) {
        merged.session.recipeId = dripRec.id;
        merged.session.ratio = dripRec.ratio;
        merged.session.doseG = 18;
        merged.session.actualYieldG = +(18 * dripRec.ratio).toFixed(1);
        merged.session.tempC = computeRecommendedTempC(beanForDrip, 'drip', dripRec, null).tempC;
        if (curG) {
          merged.session.grinderValue = getRecipeGrindSpec(curG, dripRec, null, beanForDrip, 18).start;
          if (curG.rpm) merged.session.grinderRpm = curG.rpm;
        }
      }

      localStorage.setItem(DEFAULTS_MIGRATION_V4_KEY, '1');
      saveState(merged);
    }
  } catch {
    // Ignore storage access errors
  }

  return merged;
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return mergeAndMigrateState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    const copy: AppState = structuredClone(state);
    copy.session.timerRunning = false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
  } catch {
    // 저장소 용량 초과 시 오래된 기록(최근 40건 이후)의 로컬 썸네일만 정리하여 새 기록 유실 방지
    try {
      const trimmed: AppState = structuredClone(state);
      trimmed.session.timerRunning = false;
      trimmed.logs = trimmed.logs.map((l, idx) =>
        idx >= 40 && l.photoDataUrl ? { ...l, photoDataUrl: undefined } : l
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  }
}
