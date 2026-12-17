import type { AppState, PourMethodId } from '../types';
import { createDefaultState, STORAGE_KEY } from '../data/defaults';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { computeRecommendedTempC } from './brewCalc';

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
  if (![1, 2, 3, 4, 5, 6].includes(merged.brewStep)) {
    merged.brewStep = 1;
  }

  merged.campingMode = Boolean(merged.campingMode);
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
    return def
      ? {
          ...def,
          ...r,
          hidden: Boolean(r.hidden),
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
