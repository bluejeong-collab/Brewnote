import type { AppState, PourMethodId } from '../types';
import { createDefaultState, STORAGE_KEY } from '../data/defaults';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';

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
    if (def && b.nextDialIn === undefined) return { ...b, nextDialIn: def.nextDialIn };
    return b;
  });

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
    // Ignore storage quota errors
  }
}
