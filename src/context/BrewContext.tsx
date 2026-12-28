import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccentPresetId,
  ActiveModal,
  AppState,
  Bean,
  BrewLog,
  BrewMode,
  BrewStep,
  DesignEditionId,
  DripperDef,
  DripTierId,
  EspressoMachine,
  EspTierId,
  FontFamilyMode,
  FontSizeMode,
  GearSubTabId,
  Grinder,
  PourMethodDef,
  PourMethodId,
  Recipe,
  SensoryProfile,
  SettingsSubTabId,
  SimMode,
  TabId,
  ThemeMode
} from '../types';
import { DEFAULT_BROTH_LIQUID_COLOR, DESIGN_EDITIONS } from '../data/defaults';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { DEFAULT_RECIPES } from '../data/recipes';
import { loadState, mergeAndMigrateState, saveState } from '../utils/storage';
import {
  buildLiveContextKey,
  computeDialInAdvice,
  computeDripSchedule,
  computeRecommendedTempC,
  fmtDoseG,
  fmtTime,
  formatGrinderVal,
  getDefaultDoseForMode,
  getRecipeGrindSpec
} from '../utils/brewCalc';
import {
  isGooglePhotosReady,
  removePhotoFromGooglePhotosAlbum,
  uploadPhotoToGooglePhotos
} from '../utils/googlePhotos';
import { normalizeHex } from '../utils/color';
import { useFoldViewport } from '../utils/foldViewport';
import {
  WAKE_LOCK_MAX_MS,
  getWakeLockActive,
  getWakeLockDeadlineAt,
  isWakeLockSupported,
  playChime,
  releaseScreenWakeLock,
  requestScreenWakeLock,
  subscribeWakeLock,
  subscribeWakeLockTimeout
} from '../utils/audio';
import {
  applyRemotePayloadFull,
  buildSyncPayload,
  getGistSyncConfig,
  markLocalStateUpdated,
  mergeStatesSmart,
  pullPayloadFromGist,
  pushStateToGist,
  saveGistSyncConfig
} from '../utils/gistSync';
import {
  getAutoAiRecipeEnabled,
  getSavedGeminiApiKey,
  getSavedGeminiModel
} from '../utils/geminiVision';

export type GistSyncStatus = 'idle' | 'syncing' | 'ok' | 'error';
export type GistSyncMode = 'smart' | 'push' | 'pull';

interface BrewContextValue {
  state: AppState;
  modal: ActiveModal;
  setModal: (m: ActiveModal) => void;
  closeModal: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
  mobileTimerOpen: boolean;
  setMobileTimerOpen: (open: boolean) => void;

  // Derived selectors
  activeBean: Bean | undefined;
  activeGrinder: Grinder;
  activeMachine: EspressoMachine;
  activeDripper: DripperDef;
  activeRecipe: Recipe;
  baseRecipe: Recipe;
  activeDrippers: DripperDef[];
  activePourMethods: PourMethodDef[];
  activeGrinders: Grinder[];
  activeMachines: EspressoMachine[];
  filteredSessionRecipes: Recipe[];

  // Actions
  setDesignEdition: (edition: DesignEditionId) => void;
  setBrothLiquidColor: (hex: string) => void;
  setAccent: (accent: AccentPresetId) => void;
  setCustomAccentHex: (hex: string) => void;
  setFontSize: (size: FontSizeMode) => void;
  setFontFamily: (mode: FontFamilyMode) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setBrewStep: (step: BrewStep) => void;
  resetSavedPrefs: () => void;
  setSimMode: (mode: SimMode) => void;
  setTab: (tab: TabId) => void;
  setGearSubTab: (sub: GearSubTabId) => void;
  setSettingsSubTab: (sub: SettingsSubTabId) => void;
  openSettings: (sub?: SettingsSubTabId) => void;
  toggleSound: () => void;
  toggleCampingMode: () => void;
  toggleChristmasMode: () => void;
  toggleAuroraBg: () => void;

  selectBean: (beanId: string) => void;
  applyBeanDialInById: (beanId: string) => void;
  revertToRecipeDefaults: () => void;
  selectMode: (mode: BrewMode) => void;
  selectDripper: (dripperId: string) => void;
  selectPourMethod: (methodId: PourMethodId) => void;
  selectDripTier: (tier: DripTierId) => void;
  selectEspTier: (tier: EspTierId) => void;
  selectMachine: (machineId: string) => void;
  setPopPressMedia: (media: string) => void;
  selectGrinder: (grinderId: string) => void;
  setGrinderRpm: (rpm: number) => void;
  adjustGrinderVal: (delta: number) => void;
  applyRecommendedGrind: () => void;
  applyRecommendedTemp: () => void;
  applyLiveAiRecipe: (recipe: Recipe) => void;
  clearLiveAiRecipe: () => void;
  saveLiveAiRecipeToLibrary: () => void;
  selectRecipe: (recipeId: string) => void;
  loadRecipeFromLibrary: (recipeId: string) => void;
  adjustDose: (delta: number) => void;
  setDoseG: (targetDoseG: number, silent?: boolean) => void;
  adjustRatio: (delta: number) => void;
  adjustTemp: (delta: number) => void;
  toggleIced: (val: boolean) => void;
  toggleEyCalc: () => void;
  setTdsPercent: (val: string) => void;
  setActualYieldG: (val: number) => void;

  // Timer & Screen Wake Lock
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  startOrPauseTimer: () => void;
  resetTimer: () => void;
  markPreInfusion: () => void;
  finishBrew: () => void;
  completeBrewAndReset: () => void;

  // Tasting & Logging
  setTasteFeedback: (fb: string) => void;
  setRating: (rating: number) => void;
  setSensory: (key: keyof SensoryProfile, val: number) => void;
  toggleFlavorChip: (fl: string) => void;
  setSessionNotes: (notes: string) => void;
  setSessionPhoto: (previewDataUrl: string | undefined, highResBase64?: string) => void;
  setSaveNextDialIn: (val: boolean) => void;
  saveBrewLog: () => void;
  updateLog: (logId: string, patch: Partial<BrewLog>, highResBase64?: string) => void;
  uploadLogPhotoToGoogle: (logId: string, highResBase64?: string) => Promise<boolean>;
  uploadingPhotoLogId: string | null;
  deleteLog: (logId: string) => void;

  // Gear & CRUD
  addBean: (bean: Bean) => void;
  updateBean: (beanId: string, patch: Partial<Bean>) => void;
  deleteBean: (beanId: string) => void;
  toggleBeanFrozen: (beanId: string) => void;
  addGrinder: (g: Grinder) => void;
  setDefaultGrinder: (grinderId: string, mode: BrewMode) => void;
  toggleGrinderCamping: (grinderId: string) => void;
  addMachine: (m: EspressoMachine) => void;
  setDefaultMachine: (machineId: string) => void;
  toggleMachineCamping: (machineId: string) => void;
  toggleDripperCamping: (dripperId: string) => void;
  togglePourMethodCamping: (methodId: PourMethodId) => void;
  addRecipe: (rec: Recipe) => void;

  // Espresso list customize
  moveEspressoRecipe: (recipeId: string, dir: -1 | 1) => void;
  toggleEspressoRecipeVisible: (recipeId: string) => void;
  showAllEspressoRecipes: () => void;
  resetEspressoOrderAndVisibility: () => void;

  // Data export / import
  exportStateJson: () => string;
  importStateJson: (rawJson: string) => boolean;

  // GitHub Gist Cloud Sync
  gistConnected: boolean;
  gistId: string;
  gistAutoSync: boolean;
  syncStatus: GistSyncStatus;
  lastSyncAt: string;
  syncError: string | null;
  skillSyncRevision: number;
  refreshGistConfig: () => void;
  scheduleAutoSync: () => void;
  syncWithGist: (mode?: GistSyncMode, silent?: boolean) => Promise<boolean>;
}

const BrewContext = createContext<BrewContextValue | null>(null);

function getActiveBeanFor(s: AppState): Bean | undefined {
  return s.beans.find((b) => b.id === s.session.beanId) || s.beans[0];
}
function getEffectiveRecipeFor(s: AppState): Recipe {
  const ai = s.session.liveAiRecipe;
  if (ai && ai.category === s.session.mode) return ai;
  return s.recipes.find((r) => r.id === s.session.recipeId) || s.recipes[0];
}
function getActiveDrippersFor(s: AppState): DripperDef[] {
  return s.campingMode ? DRIPPERS.filter((d) => s.campingDrippers.includes(d.id)) : DRIPPERS;
}
function getActivePourMethodsFor(s: AppState): PourMethodDef[] {
  return s.campingMode ? POUR_METHODS.filter((p) => s.campingPourMethods.includes(p.id)) : POUR_METHODS;
}
function getActiveGrindersFor(s: AppState): Grinder[] {
  return s.campingMode ? s.grinders.filter((g) => g.isCamping) : s.grinders;
}
function getActiveMachinesFor(s: AppState): EspressoMachine[] {
  return s.campingMode ? s.machines.filter((m) => m.isCamping) : s.machines;
}

function getFilteredRecipesFor(s: AppState): Recipe[] {
  const ses = s.session;
  if (ses.mode === 'espresso') {
    return s.recipes.filter((r) => {
      if (r.category !== 'espresso') return false;
      if (r.hidden) return false;
      if (ses.espTier && ses.espTier !== 'all' && r.espTier !== ses.espTier) return false;
      return true;
    });
  }
  const pm = ses.pourMethod || 'kettle';
  return s.recipes.filter((r) => {
    if (r.category !== 'drip') return false;
    if (pm === 'simpledrip') {
      if (r.pourMethod !== 'simpledrip') return false;
    } else {
      if (r.pourMethod === 'simpledrip') return false;
      if (r.brewer !== ses.dripperId) return false;
    }
    if (ses.dripTier !== 'all' && r.dripTier !== ses.dripTier) return false;
    return true;
  });
}

function applyRecipeMut(draft: AppState, recipe: Recipe, keepCurrentDose = false): void {
  const s = draft.session;
  const bean = getActiveBeanFor(draft);
  const m = recipe.category === 'espresso' ? draft.machines.find((x) => x.id === s.machineId) || draft.machines[0] : null;
  s.recipeId = recipe.id;
  s.liveAiRecipe = null;
  s.ratio = recipe.ratio;
  s.tempC = computeRecommendedTempC(bean, recipe.category, recipe, m).tempC;
  s.bypassWaterMl = recipe.bypassWaterMl || 0;
  draft.prefs.lastRecipeByMode[recipe.category] = recipe.id;
  if (recipe.category === 'espresso') {
    if (!keepCurrentDose || s.doseG <= 0) {
      s.doseG = getDefaultDoseForMode(draft, 'espresso', recipe, m);
    }
    s.actualYieldG = +(s.doseG * s.ratio).toFixed(1);
  } else {
    if (!keepCurrentDose || s.doseG <= 0) {
      s.doseG = getDefaultDoseForMode(draft, 'drip', recipe, null);
    }
  }
  s.elapsedSec = 0;
  s.preInfusionSec = 0;
  s.timerRunning = false;
  s.timerFinished = false;
  s.tasteFeedback = '';
}

function getPreferredDripperIdFor(draft: AppState): string {
  const activeDrippers = getActiveDrippersFor(draft);
  const targetId = draft.campingMode ? 'kalita155' : 'kalita185';
  if (activeDrippers.some((d) => d.id === targetId)) return targetId;
  return activeDrippers[0]?.id || targetId;
}

function getPreferredMachineFor(draft: AppState): EspressoMachine {
  const activeMachines = getActiveMachinesFor(draft);
  const pool = activeMachines.length > 0 ? activeMachines : draft.machines;
  if (draft.campingMode) {
    return pool.find((m) => m.id === 'm_poppress2') || pool[0];
  }
  return (
    pool.find((m) => m.isDefault && !m.isCamping) ||
    pool.find((m) => m.id === 'm_breville920') ||
    pool.find((m) => m.isDefault) ||
    pool[0]
  );
}

function getPreferredGrinderFor(draft: AppState, mode: BrewMode): Grinder {
  const activeGrinders = getActiveGrindersFor(draft);
  const pool = activeGrinders.length > 0 ? activeGrinders : draft.grinders;
  if (draft.campingMode) {
    return pool.find((g) => g.id === 'g_kultra') || pool[0];
  }
  if (mode === 'drip') {
    return (
      pool.find((g) => g.isDefaultDrip) ||
      pool.find((g) => g.id === 'g_064s') ||
      pool[0]
    );
  }
  return (
    pool.find((g) => g.isDefaultEspresso) ||
    pool.find((g) => g.id === 'g_x64sd') ||
    pool[0]
  );
}

function resetSessionToDefaultsMut(draft: AppState): void {
  draft.brewStep = 1;
  draft.prefs = {
    dripDoseG: null,
    machineDoseMap: {},
    lastGrinderByMode: {},
    lastRecipeByMode: {},
    lastTempByMode: {},
    lastRpmByMode: {}
  };

  const s = draft.session;
  const defaultBean = draft.beans[0];
  s.beanId = defaultBean ? defaultBean.id : '';
  s.mode = 'drip';
  s.isIced = false;
  s.dripTier = 'all';
  s.espTier = 'all';
  s.dripperId = getPreferredDripperIdFor(draft);
  s.pourMethod = 'kettle';

  const defMachine = getPreferredMachineFor(draft);
  if (defMachine) {
    s.machineId = defMachine.id;
    s.popPressMedia = defMachine.mediaModes?.[0] || '분쇄 원두';
  }

  const defGrinder = getPreferredGrinderFor(draft, 'drip');
  if (defGrinder) {
    s.grinderId = defGrinder.id;
    s.grinderRpm = defGrinder.rpm || 900;
  }

  s.appliedDialIn = null;
  s.liveAiRecipe = null;

  if (draft.campingMode) {
    syncSessionToActiveGearMut(draft);
  }

  const candidates = getFilteredRecipesFor(draft);
  const defRec =
    candidates[0] ||
    draft.recipes.find((r) => r.category === s.mode && !r.hidden) ||
    draft.recipes[0];

  const activeBean = getActiveBeanFor(draft);
  const activeG = draft.grinders.find((g) => g.id === s.grinderId) || draft.grinders[0];
  const curMode = s.mode as BrewMode;
  const activeM =
    curMode === 'espresso'
      ? draft.machines.find((m) => m.id === s.machineId) || draft.machines[0]
      : null;

  if (defRec) {
    s.recipeId = defRec.id;
    s.ratio = defRec.ratio;
    s.bypassWaterMl = defRec.bypassWaterMl || 0;
    s.doseG =
      curMode === 'espresso'
        ? activeM?.recommendedDoseG ?? 18
        : 18;
    s.tempC = computeRecommendedTempC(activeBean, curMode, defRec, activeM).tempC;
    if (activeG) {
      s.grinderValue = getRecipeGrindSpec(activeG, defRec, activeM, activeBean, s.doseG).start;
    }
  } else {
    s.doseG = 18;
    s.ratio = 15;
    s.tempC = computeRecommendedTempC(activeBean, curMode, undefined, activeM).tempC;
    s.bypassWaterMl = 0;
  }

  s.actualYieldG = +(s.doseG * s.ratio).toFixed(1);
  s.tdsPercent = '';
  s.showEyCalc = false;
  s.elapsedSec = 0;
  s.preInfusionSec = 0;
  s.timerRunning = false;
  s.timerFinished = false;
  s.rating = 3;
  s.tasteFeedback = '';
  s.sensory = {
    acidity: 3,
    sweetness: 3,
    body: 3,
    bitterness: 3,
    aftertaste: 3
  };
  s.flavors = [];
  s.notes = '';
  s.photoDataUrl = undefined;
  s.saveNextDialIn = true;
}

function syncSessionToActiveGearMut(draft: AppState): void {
  const s = draft.session;
  const bean = getActiveBeanFor(draft);
  let dripSelectionChanged = false;
  let grinderChanged = false;
  let machineChanged = false;

  const activeMachines = getActiveMachinesFor(draft);
  if (activeMachines.length > 0 && !activeMachines.some((m) => m.id === s.machineId)) {
    const nextM = activeMachines[0];
    s.machineId = nextM.id;
    machineChanged = true;
    if (s.mode === 'espresso') {
      const curRec = draft.recipes.find((r) => r.id === s.recipeId) || draft.recipes[0];
      const nextDose = getDefaultDoseForMode(draft, 'espresso', curRec, nextM);
      s.doseG = nextDose;
      s.tempC = computeRecommendedTempC(bean, 'espresso', curRec, nextM).tempC;
      s.actualYieldG = +(nextDose * s.ratio).toFixed(1);
    }
  }

  const activeGrinders = getActiveGrindersFor(draft);
  if (activeGrinders.length > 0 && !activeGrinders.some((g) => g.id === s.grinderId)) {
    const lastGId = draft.prefs.lastGrinderByMode[s.mode];
    const pref =
      (lastGId && activeGrinders.find((g) => g.id === lastGId)) ||
      (s.mode === 'drip'
        ? activeGrinders.find((g) => g.isDefaultDrip) || activeGrinders[0]
        : activeGrinders.find((g) => g.isDefaultEspresso) || activeGrinders[0]);
    s.grinderId = pref.id;
    if (pref.rpm) s.grinderRpm = draft.prefs.lastRpmByMode[s.mode] || pref.rpm;
    grinderChanged = true;
  }

  const activeDrippers = getActiveDrippersFor(draft);
  if (activeDrippers.length > 0 && !activeDrippers.some((d) => d.id === s.dripperId)) {
    s.dripperId = activeDrippers[0].id;
    dripSelectionChanged = true;
  }

  const activePourMethods = getActivePourMethodsFor(draft);
  if (activePourMethods.length > 0 && !activePourMethods.some((p) => p.id === (s.pourMethod || 'kettle'))) {
    s.pourMethod = activePourMethods[0].id;
    dripSelectionChanged = true;
  }

  if (s.dripperId === 'clever' && s.pourMethod === 'simpledrip') {
    if (activePourMethods.some((p) => p.id === 'kettle')) {
      s.pourMethod = 'kettle';
      dripSelectionChanged = true;
    } else {
      const nonClever = activeDrippers.find((d) => d.id !== 'clever');
      if (nonClever) {
        s.dripperId = nonClever.id;
        dripSelectionChanged = true;
      }
    }
  }

  if (s.mode === 'drip' && dripSelectionChanged) {
    s.dripTier = 'all';
    const cands = getFilteredRecipesFor(draft);
    if (cands[0]) {
      applyRecipeMut(draft, cands[0]);
      grinderChanged = true;
    }
  }

  if (grinderChanged || machineChanged) {
    const rec = getEffectiveRecipeFor(draft);
    const g = draft.grinders.find((x) => x.id === s.grinderId) || draft.grinders[0];
    const m = draft.machines.find((x) => x.id === s.machineId) || draft.machines[0];
    if (rec && g) {
      const spec = getRecipeGrindSpec(g, rec, s.mode === 'drip' ? null : m, bean, s.doseG);
      s.grinderValue = spec.start;
    }
    s.appliedDialIn = null;
  }
}

function applyBeanDialInMut(draft: AppState, bean: Bean): boolean {
  const di = bean.nextDialIn;
  if (!di) return false;
  const s = draft.session;
  s.mode = di.mode || s.mode;
  if (di.dripperId && DRIPPERS.some((d) => d.id === di.dripperId)) s.dripperId = di.dripperId;
  if (di.pourMethod) s.pourMethod = di.pourMethod;
  if (di.machineId && draft.machines.some((m) => m.id === di.machineId)) s.machineId = di.machineId;
  if (di.grinderId && draft.grinders.some((g) => g.id === di.grinderId)) s.grinderId = di.grinderId;
  const rec = draft.recipes.find((r) => r.id === di.recipeId);
  if (rec) s.recipeId = rec.id;
  if (di.grinderValue !== undefined) s.grinderValue = di.grinderValue;
  if (di.tempC !== undefined) s.tempC = di.tempC;
  if (di.ratio !== undefined) s.ratio = di.ratio;
  if (di.doseG !== undefined) s.doseG = di.doseG;
  if (di.bypassWaterMl !== undefined) s.bypassWaterMl = di.bypassWaterMl;
  if (s.mode === 'espresso') {
    s.actualYieldG = +(s.doseG * s.ratio).toFixed(1);
  }
  s.appliedDialIn = {
    beanId: bean.id,
    feedbackLabel: di.feedbackLabel || '이전 피드백 반영됨',
    changes: di.changes || []
  };
  if (draft.campingMode) {
    syncSessionToActiveGearMut(draft);
  }
  return true;
}

function getSyncFingerprint(s: AppState): string {
  return JSON.stringify({
    designEdition: s.designEdition || 'lumina',
    brothLiquidColor: s.brothLiquidColor || DEFAULT_BROTH_LIQUID_COLOR,
    accent: s.accent,
    customAccentHex: s.customAccentHex,
    fontSize: s.fontSize,
    fontFamily: s.fontFamily || 'default',
    themeMode: s.themeMode || 'system',
    soundOn: s.soundOn,
    campingMode: s.campingMode,
    campingDrippers: s.campingDrippers,
    campingPourMethods: s.campingPourMethods,
    prefs: s.prefs,
    beans: s.beans,
    grinders: s.grinders,
    machines: s.machines,
    recipes: s.recipes,
    logs: s.logs
  });
}

export const BrewProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadState());
  const [modal, setModal] = useState<ActiveModal>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileTimerOpen, setMobileTimerOpen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(() => getWakeLockActive());
  const wakeLockSupported = useMemo(() => isWakeLockSupported(), []);
  const { isUnfoldedLayout } = useFoldViewport(state.simMode);
  const isExtractionStageActive =
    state.tab === 'brew' && (isUnfoldedLayout ? (state.brewStep || 1) >= 5 : state.brewStep === 6);
  const shouldKeepScreenAwake = isExtractionStageActive || state.session.timerRunning;
  const shouldKeepAwakeRef = useRef<boolean>(shouldKeepScreenAwake);
  shouldKeepAwakeRef.current = shouldKeepScreenAwake;
  const wakeLockExpiredRef = useRef<boolean>(false);
  const [uploadingPhotoLogId, setUploadingPhotoLogId] = useState<string | null>(null);
  const sessionHighResPhotoRef = useRef<string | undefined>(undefined);

  const initialSyncCfg = getGistSyncConfig();
  const [gistConnected, setGistConnected] = useState<boolean>(() => Boolean(initialSyncCfg.token));
  const [gistId, setGistId] = useState<string>(() => initialSyncCfg.gistId);
  const [gistAutoSync, setGistAutoSync] = useState<boolean>(() => initialSyncCfg.autoSync);
  const [syncStatus, setSyncStatus] = useState<GistSyncStatus>('idle');
  const [lastSyncAt, setLastSyncAt] = useState<string>(() => initialSyncCfg.lastSyncAt);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [skillSyncRevision, setSkillSyncRevision] = useState<number>(0);

  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const toastTimerRef = useRef<number | null>(null);
  const lastBeepStepRef = useRef<number>(-1);
  const autoSyncTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const refreshGistConfig = useCallback(() => {
    const cfg = getGistSyncConfig();
    setGistConnected(Boolean(cfg.token));
    setGistId(cfg.gistId);
    setGistAutoSync(cfg.autoSync);
    setLastSyncAt(cfg.lastSyncAt);
    setSkillSyncRevision((r) => r + 1);
    if (!cfg.token) {
      setSyncStatus('idle');
      setSyncError(null);
    }
  }, []);

  const syncWithGist = useCallback(
    async (mode: GistSyncMode = 'smart', silent = false): Promise<boolean> => {
      const cfg = getGistSyncConfig();
      if (!cfg.token) {
        if (!silent) showToast('먼저 설정에서 GitHub 토큰을 연결해 주세요');
        return false;
      }
      if (syncInFlightRef.current) return false;
      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const current = stateRef.current;

        if (mode === 'push') {
          const res = await pushStateToGist(current);
          setGistId(res.gistId);
          setLastSyncAt(res.updatedAt);
          setGistConnected(true);
          setSyncStatus('ok');
          if (!silent) {
            showToast(res.created ? '클라우드(비공개 Gist) 생성 및 업로드 완료' : '클라우드로 현재 기기 데이터를 올렸습니다');
          }
          return true;
        }

        if (mode === 'pull') {
          const pulled = await pullPayloadFromGist();
          if (!pulled) {
            setSyncStatus('idle');
            if (!silent) showToast('클라우드에 저장된 동기화 데이터가 아직 없습니다');
            return false;
          }
          const next = applyRemotePayloadFull(current, pulled.payload);
          saveState(next);
          stateRef.current = next;
          setState(next);
          const now = new Date().toISOString();
          saveGistSyncConfig({ gistId: pulled.gistId, lastSyncAt: now, localUpdatedAt: pulled.payload.updatedAt || now });
          setGistId(pulled.gistId);
          setLastSyncAt(now);
          setSyncStatus('ok');
          setSkillSyncRevision((r) => r + 1);
          if (!silent) showToast(`클라우드 데이터를 내려받았습니다 (원두 ${next.beans.length}개)`);
          return true;
        }

        // smart: 클라우드 확인 -> 없으면 최초 업로드, 있으면 양쪽 데이터 병합 후 변경 시 재업로드
        const pulled = await pullPayloadFromGist();
        if (!pulled) {
          const created = await pushStateToGist(current);
          setGistId(created.gistId);
          setLastSyncAt(created.updatedAt);
          setGistConnected(true);
          setSyncStatus('ok');
          if (!silent) showToast('클라우드 비공개 Gist를 생성하고 데이터를 올렸습니다');
          return true;
        }

        const merged = mergeStatesSmart(current, pulled.payload, cfg.localUpdatedAt);
        const mergedFp = getSyncFingerprint(merged);
        const localFp = getSyncFingerprint(current);
        const remoteRefState = mergeAndMigrateState({
          ...current,
          ...pulled.payload.appState,
          tab: current.tab,
          brewStep: current.brewStep,
          simMode: current.simMode,
          gearSubTab: current.gearSubTab
        });
        const remoteFp = getSyncFingerprint(remoteRefState);
        const builtPayload = buildSyncPayload(merged);
        const currentSkill = builtPayload.baristaSkill;
        const skillChangedFromRemote =
          Boolean(currentSkill?.content) &&
          (currentSkill?.content !== pulled.payload.baristaSkill?.content ||
            currentSkill?.enabled !== pulled.payload.baristaSkill?.enabled ||
            currentSkill?.name !== pulled.payload.baristaSkill?.name);
        const currentGPhotos = builtPayload.googlePhotos;
        const gphotosChangedFromRemote =
          Boolean(currentGPhotos?.webAppUrl) &&
          (currentGPhotos?.webAppUrl !== pulled.payload.googlePhotos?.webAppUrl ||
            currentGPhotos?.albumTitle !== pulled.payload.googlePhotos?.albumTitle ||
            currentGPhotos?.enabled !== pulled.payload.googlePhotos?.enabled);
        const localGemKeyNow = getSavedGeminiApiKey();
        const geminiChangedFromRemote =
          (Boolean(localGemKeyNow) && localGemKeyNow !== (pulled.payload.geminiConfig?.decryptedApiKey || '')) ||
          getSavedGeminiModel() !== (pulled.payload.geminiConfig?.model || '') ||
          getAutoAiRecipeEnabled() !== Boolean(pulled.payload.geminiConfig?.autoAiRecipe);

        if (mergedFp !== localFp) {
          saveState(merged);
          stateRef.current = merged;
          setState(merged);
        }
        setSkillSyncRevision((r) => r + 1);

        if (mergedFp !== remoteFp || skillChangedFromRemote || gphotosChangedFromRemote || geminiChangedFromRemote) {
          const pushed = await pushStateToGist(merged, cfg.token, pulled.gistId);
          setGistId(pushed.gistId);
          setLastSyncAt(pushed.updatedAt);
          setSyncStatus('ok');
          if (!silent) showToast(`클라우드 동기화 완료 · 원두 ${merged.beans.length}개 · 기록 ${merged.logs.length}건`);
          return true;
        }

        const now = new Date().toISOString();
        saveGistSyncConfig({ gistId: pulled.gistId, lastSyncAt: now, localUpdatedAt: pulled.payload.updatedAt || now });
        setGistId(pulled.gistId);
        setLastSyncAt(now);
        setSyncStatus('ok');
        if (!silent) showToast(`클라우드 최신 상태와 동기화 완료 (원두 ${merged.beans.length}개)`);
        return true;
      } catch (e) {
        const msg = e instanceof Error ? e.message : '클라우드 동기화 실패';
        setSyncStatus('error');
        setSyncError(msg);
        if (!silent) showToast(`동기화 오류: ${msg}`);
        return false;
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [showToast]
  );

  const scheduleAutoSync = useCallback(() => {
    const cfg = getGistSyncConfig();
    if (!cfg.token || !cfg.autoSync) return;
    if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
    autoSyncTimerRef.current = window.setTimeout(() => {
      autoSyncTimerRef.current = null;
      void syncWithGist('push', true);
    }, 2500);
  }, [syncWithGist]);

  // 앱 최초 시작 시 자동 동기화 (다른 기기에서 추가/수정한 원두·기록 자동 반영)
  useEffect(() => {
    const cfg = getGistSyncConfig();
    if (cfg.token && cfg.autoSync) {
      void syncWithGist('smart', true);
    }
    return () => {
      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateState = useCallback(
    (mutator: (draft: AppState) => void): AppState => {
      const prev = stateRef.current;
      const prevFp = getSyncFingerprint(prev);
      const draft = structuredClone(prev);
      mutator(draft);
      saveState(draft);
      stateRef.current = draft;
      setState(draft);
      if (getSyncFingerprint(draft) !== prevFp) {
        markLocalStateUpdated();
        scheduleAutoSync();
      }
      return draft;
    },
    [scheduleAutoSync]
  );

  const uploadLogPhotoToGoogle = useCallback(
    async (logId: string, highResBase64?: string, logOverride?: BrewLog): Promise<boolean> => {
      const target = logOverride || stateRef.current.logs.find((l) => l.id === logId);
      const imgSource = highResBase64 || target?.photoDataUrl;
      if (!target || !imgSource) {
        showToast('업로드할 사진이 없습니다');
        return false;
      }
      setUploadingPhotoLogId(logId);
      const unit = target.category === 'drip' ? 'ml' : 'g';
      const desc = [
        `[BREWNOTE 추출 기록] ${target.beanName} · ${target.recipeTitle}`,
        `${target.equipmentName} · ${target.grinderName} ${target.grinderSetting}`,
        `${target.doseG}g → ${target.yieldG}${unit} · ${target.tempC}°C · ${fmtTime(target.totalTimeSec)} · ★${target.rating}`,
        target.notes || ''
      ]
        .filter(Boolean)
        .join('\n');

      const res = await uploadPhotoToGooglePhotos({
        imageBase64OrDataUrl: imgSource,
        fileName: `brewnote_${target.brewedAt.slice(0, 10)}_${target.id}.jpg`,
        description: desc
      });
      setUploadingPhotoLogId((cur) => (cur === logId ? null : cur));

      if (res.ok) {
        updateState((d) => {
          const found = d.logs.find((l) => l.id === logId);
          if (found) {
            found.googlePhotoUploaded = true;
            found.googlePhotoAlbum = res.albumTitle;
            found.googlePhotoAlbumId = res.albumId;
            found.googlePhotoMediaItemId = res.mediaItemId;
            found.googlePhotoFileName = res.fileName;
            found.googlePhotoUrl = res.productUrl;
            found.googlePhotoError = undefined;
            found.updatedAt = new Date().toISOString();
          }
        });
        showToast(`구글 포토 "${res.albumTitle}" 앨범에 업로드 완료`);
        return true;
      }
      const errText = res.error || '설정을 확인해 주세요';
      updateState((d) => {
        const found = d.logs.find((l) => l.id === logId);
        if (found) {
          found.googlePhotoUploaded = false;
          found.googlePhotoError = errText;
          found.updatedAt = new Date().toISOString();
        }
      });
      showToast(`구글 포토 업로드 실패: ${errText}`);
      return false;
    },
    [showToast, updateState]
  );

  // Subscribe to live Screen Wake Lock sentinel status, 30-min auto-timeout, & tab visibility return
  useEffect(() => {
    const unsub = subscribeWakeLock(setWakeLockActive);
    const unsubTimeout = subscribeWakeLockTimeout(() => {
      wakeLockExpiredRef.current = true;
      const prev = stateRef.current;
      if (prev.session.timerRunning) {
        const nextState: AppState = {
          ...prev,
          session: {
            ...prev.session,
            timerRunning: false,
            timerFinished: prev.session.elapsedSec > 0 ? true : prev.session.timerFinished
          }
        };
        stateRef.current = nextState;
        setState(nextState);
      }
      showToast('화면 켜짐 유지가 최대 30분 경과로 자동 해제되었습니다');
    });
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwakeRef.current && !wakeLockExpiredRef.current) {
        void requestScreenWakeLock({ resetTimeout: false });
      } else if (!shouldKeepAwakeRef.current) {
        void releaseScreenWakeLock();
      }
    };
    const handleUserInteraction = () => {
      if (
        document.visibilityState === 'visible' &&
        shouldKeepAwakeRef.current &&
        !wakeLockExpiredRef.current &&
        !getWakeLockActive()
      ) {
        void requestScreenWakeLock({ resetTimeout: false });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pointerdown', handleUserInteraction, { passive: true });
    window.addEventListener('keydown', handleUserInteraction);
    return () => {
      unsub();
      unsubTimeout();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointerdown', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
      void releaseScreenWakeLock();
    };
  }, [showToast]);

  // 추출·기록 단계(06단계) 진입 시 화면 켜짐 유지 활성화, 다른 단계/탭으로 이탈 시 자동 해제
  useEffect(() => {
    if (!shouldKeepScreenAwake) {
      wakeLockExpiredRef.current = false;
      void releaseScreenWakeLock();
      return;
    }
    wakeLockExpiredRef.current = false;
    void requestScreenWakeLock({ resetTimeout: true });
  }, [shouldKeepScreenAwake]);

  // Timer interval + Step Audio (Wake Lock stays active as long as user remains on extraction/record stage, up to 30-min cap)
  useEffect(() => {
    if (!state.session.timerRunning) {
      return;
    }
    const maxSecCap = Math.floor(WAKE_LOCK_MAX_MS / 1000);
    const id = window.setInterval(() => {
      const prev = stateRef.current;
      if (!prev.session.timerRunning) return;
      const nextElapsed = prev.session.elapsedSec + 1;
      const deadlineAt = getWakeLockDeadlineAt();
      const hitMaxThirtyMin =
        nextElapsed >= maxSecCap || (deadlineAt !== null && Date.now() >= deadlineAt);
      let autoCompleteNow = hitMaxThirtyMin;

      if (!hitMaxThirtyMin && prev.session.mode === 'drip') {
        const rec = getEffectiveRecipeFor(prev);
        const bean = getActiveBeanFor(prev);
        const sched = computeDripSchedule(
          rec,
          prev.session.doseG * prev.session.ratio,
          prev.session.isIced,
          bean,
          prev.session.doseG
        );
        const curIdx = sched.steps.findIndex((st) => nextElapsed >= st.startSec && nextElapsed < st.endSec);
        if (curIdx > 0 && curIdx !== lastBeepStepRef.current) {
          lastBeepStepRef.current = curIdx;
          playChime(880, 0.15, prev.soundOn);
        }
        if (nextElapsed >= sched.totalSec) {
          if (lastBeepStepRef.current !== 999) {
            lastBeepStepRef.current = 999;
            playChime(1046, 0.25, prev.soundOn);
          }
          autoCompleteNow = true;
        }
      } else if (!hitMaxThirtyMin) {
        const rec = getEffectiveRecipeFor(prev);
        const espSafetyMaxSec = Math.min(maxSecCap, Math.max(75, (rec.targetMaxSec || 32) + 50));
        if (nextElapsed >= espSafetyMaxSec) {
          playChime(1046, 0.25, prev.soundOn);
          autoCompleteNow = true;
        }
      }

      if (autoCompleteNow && hitMaxThirtyMin) {
        wakeLockExpiredRef.current = true;
        void releaseScreenWakeLock();
        showToast('화면 켜짐 유지가 최대 30분 경과로 자동 해제되었습니다');
      }

      const nextState: AppState = {
        ...prev,
        session: {
          ...prev.session,
          elapsedSec: nextElapsed,
          timerRunning: autoCompleteNow ? false : prev.session.timerRunning,
          timerFinished: autoCompleteNow ? true : prev.session.timerFinished
        }
      };
      stateRef.current = nextState;
      setState(nextState);
    }, 1000);

    return () => {
      window.clearInterval(id);
    };
  }, [state.session.timerRunning, showToast]);

  const activeBean = useMemo(
    () => state.beans.find((b) => b.id === state.session.beanId) || state.beans[0],
    [state.beans, state.session.beanId]
  );
  const activeGrinder = useMemo(
    () => state.grinders.find((g) => g.id === state.session.grinderId) || state.grinders[0],
    [state.grinders, state.session.grinderId]
  );
  const activeMachine = useMemo(
    () => state.machines.find((m) => m.id === state.session.machineId) || state.machines[0],
    [state.machines, state.session.machineId]
  );
  const activeDripper = useMemo(
    () => DRIPPERS.find((d) => d.id === state.session.dripperId) || DRIPPERS[0],
    [state.session.dripperId]
  );
  const baseRecipe = useMemo(
    () => state.recipes.find((r) => r.id === state.session.recipeId) || state.recipes[0],
    [state.recipes, state.session.recipeId]
  );
  const activeRecipe = useMemo(() => {
    const ai = state.session.liveAiRecipe;
    if (ai && ai.category === state.session.mode) return ai;
    return baseRecipe;
  }, [state.session.liveAiRecipe, state.session.mode, baseRecipe]);

  const activeDrippers = useMemo(() => getActiveDrippersFor(state), [state.campingMode, state.campingDrippers]);
  const activePourMethods = useMemo(
    () => getActivePourMethodsFor(state),
    [state.campingMode, state.campingPourMethods]
  );
  const activeGrinders = useMemo(() => getActiveGrindersFor(state), [state.campingMode, state.grinders]);
  const activeMachines = useMemo(() => getActiveMachinesFor(state), [state.campingMode, state.machines]);
  const filteredSessionRecipes = useMemo(() => getFilteredRecipesFor(state), [state]);

  const value: BrewContextValue = {
    state,
    modal,
    setModal,
    closeModal: () => setModal(null),
    toast,
    showToast,
    mobileTimerOpen,
    setMobileTimerOpen,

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

    setDesignEdition: (edition) => {
      updateState((d) => {
        d.designEdition = edition;
        d.accent = 'edition';
        d.christmasMode = false;
      });
      const meta = DESIGN_EDITIONS.find((e) => e.id === edition);
      showToast(`${meta?.name || edition} 디자인 에디션이 적용되었습니다`);
    },
    setBrothLiquidColor: (rawHex) => {
      const valid = normalizeHex(rawHex);
      if (!valid) return;
      updateState((d) => {
        d.brothLiquidColor = valid;
      });
    },
    setAccent: (accent) =>
      updateState((d) => {
        d.accent = accent;
        d.christmasMode = accent === 'christmas';
      }),
    setCustomAccentHex: (rawHex) => {
      const valid = normalizeHex(rawHex);
      if (!valid) return;
      updateState((d) => {
        d.customAccentHex = valid;
        d.accent = 'custom';
        d.christmasMode = false;
      });
    },
    setFontSize: (size) => updateState((d) => { d.fontSize = size; }),
    setFontFamily: (mode) => {
      updateState((d) => {
        d.fontFamily = mode;
      });
      showToast(
        mode === 'system'
          ? '핸드폰(기기) 설정 폰트가 적용되었습니다'
          : '앱 기본 폰트가 적용되었습니다'
      );
    },
    setThemeMode: (mode) => {
      updateState((d) => {
        d.themeMode = mode;
      });
      showToast(
        mode === 'system'
          ? '기기(OS) 다크/라이트 설정에 맞춰 자동 전환됩니다'
          : mode === 'light'
            ? '라이트 글래스 모드가 적용되었습니다'
            : '다크 글래스 모드가 적용되었습니다'
      );
    },
    setBrewStep: (step) => updateState((d) => { d.brewStep = step; }),
    resetSavedPrefs: () => {
      updateState((d) => {
        d.prefs = {
          dripDoseG: null,
          machineDoseMap: {},
          lastGrinderByMode: {},
          lastRecipeByMode: {},
          lastTempByMode: {},
          lastRpmByMode: {}
        };
      });
      showToast('저장된 기본 도징·마지막 선택값을 초기화했습니다');
    },
    setSimMode: (mode) => {
      if (mode !== 'folded') setMobileTimerOpen(false);
      updateState((d) => { d.simMode = mode; });
    },
    setTab: (tab) => {
      setMobileTimerOpen(false);
      updateState((d) => { d.tab = tab; });
    },
    setGearSubTab: (sub) => updateState((d) => { d.gearSubTab = sub; }),
    setSettingsSubTab: (sub) => updateState((d) => { d.settingsSubTab = sub; }),
    openSettings: (sub) => {
      setMobileTimerOpen(false);
      updateState((d) => {
        d.tab = 'settings';
        if (sub) d.settingsSubTab = sub;
      });
    },
    toggleSound: () => {
      updateState((d) => {
        d.soundOn = !d.soundOn;
        if (d.soundOn) playChime(880, 0.1, true);
      });
    },
    toggleCampingMode: () => {
      let nextCamping = false;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.timerRunning = false;
        d.campingMode = !d.campingMode;
        nextCamping = d.campingMode;

        // 캠핑 ↔ 홈 전환 시 해당 환경의 지정 기본 장비로 즉시 전환
        d.prefs.lastGrinderByMode = {};
        d.prefs.lastRecipeByMode = {};
        d.session.liveAiRecipe = null;
        d.session.appliedDialIn = null;
        d.session.dripTier = 'all';
        d.session.espTier = 'all';

        d.session.dripperId = getPreferredDripperIdFor(d);
        const prefM = getPreferredMachineFor(d);
        if (prefM) {
          d.session.machineId = prefM.id;
          d.session.popPressMedia = prefM.mediaModes?.[0] || '분쇄 원두';
        }
        const prefG = getPreferredGrinderFor(d, d.session.mode);
        if (prefG) {
          d.session.grinderId = prefG.id;
          if (prefG.rpm) d.session.grinderRpm = prefG.rpm;
        }

        syncSessionToActiveGearMut(d);

        const cands = getFilteredRecipesFor(d);
        const nextRec =
          cands[0] ||
          d.recipes.find((r) => r.category === d.session.mode && !r.hidden) ||
          d.recipes[0];
        if (nextRec) {
          applyRecipeMut(d, nextRec, false);
          const activeG = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const activeM =
            d.session.mode === 'espresso'
              ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0]
              : null;
          if (activeG) {
            d.session.grinderValue = getRecipeGrindSpec(activeG, nextRec, activeM, bean, d.session.doseG).start;
          }
        }
      });
      showToast(
        nextCamping
          ? '캠핑 모드 ON · 칼리타 155 / 팝앤프레스 / 1Zpresso 기본 적용'
          : '캠핑 모드 OFF · 칼리타 185+064S / 브레빌+말코닉 기본 적용'
      );
    },

    toggleChristmasMode: () => {
      let nextXmas = false;
      updateState((d) => {
        d.christmasMode = !d.christmasMode;
        nextXmas = Boolean(d.christmasMode);
        if (nextXmas && d.campingMode) {
          // 캠핑 장비는 그대로 쓸지 여부와 무관하게 시각 테마가 즉시 보이도록 안내
        }
      });
      showToast(
        nextXmas
          ? '🎄 크리스마스 홀리데이 테마 ON · 따뜻한 윈터 카페 무드가 적용됩니다'
          : '크리스마스 테마 OFF · 기본 모던 다크 테마로 전환했습니다'
      );
    },

    toggleAuroraBg: () => {
      let nextAurora = false;
      updateState((d) => {
        d.auroraBg = !d.auroraBg;
        nextAurora = Boolean(d.auroraBg);
      });
      showToast(
        nextAurora
          ? '배경 오로라 광원 ON · 글래스 배경 컬러 투과 효과가 켜졌습니다'
          : '배경 오로라 광원 OFF · 글자 가독성이 더 또렷한 클린 글래스 모드'
      );
    },

    selectBean: (beanId) => {
      let msg = '';
      updateState((d) => {
        d.session.beanId = beanId;
        d.session.appliedDialIn = null;
        d.session.liveAiRecipe = null;
        const bean = d.beans.find((b) => b.id === beanId);
        if (!bean) return;
        const rec = d.recipes.find((r) => r.id === d.session.recipeId) || d.recipes[0];
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m =
          d.session.mode === 'espresso'
            ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0]
            : null;
        const tempRec = computeRecommendedTempC(bean, d.session.mode, rec, m);
        d.session.tempC = tempRec.tempC;
        const spec = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG);
        d.session.grinderValue = spec.start;
        msg = `${bean.name} · 적정 물온도 ${tempRec.tempC}°C (${tempRec.reason}) · 분쇄도 자동 적용`;
      });
      if (msg) showToast(msg);
    },
    applyBeanDialInById: (beanId) => {
      let applied = false;
      updateState((d) => {
        const bean = d.beans.find((b) => b.id === beanId);
        if (bean) applied = applyBeanDialInMut(d, bean);
      });
      if (applied) showToast('저장된 맛 피드백 세팅을 적용했습니다');
    },
    revertToRecipeDefaults: () => {
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        const rec = d.recipes.find((r) => r.id === d.session.recipeId) || d.recipes[0];
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = d.machines.find((x) => x.id === d.session.machineId) || d.machines[0];
        d.session.appliedDialIn = null;
        d.session.liveAiRecipe = null;
        d.session.ratio = rec.ratio;
        d.session.tempC = computeRecommendedTempC(bean, rec.category, rec, rec.category === 'espresso' ? m : null).tempC;
        d.session.bypassWaterMl = rec.bypassWaterMl || 0;
        d.session.doseG = getDefaultDoseForMode(d, rec.category, rec, m);
        if (rec.category === 'espresso') {
          d.session.actualYieldG = +(d.session.doseG * d.session.ratio).toFixed(1);
        }
        const spec = getRecipeGrindSpec(g, rec, rec.category === 'espresso' ? m : null, bean, d.session.doseG);
        d.session.grinderValue = spec.start;
      });
      showToast('원두·레시피 권장 기본값으로 복원했습니다');
    },

    selectMode: (mode) => {
      if (state.session.mode === mode) return;
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.timerRunning = false;
        d.session.mode = mode;
        d.session.appliedDialIn = null;
        d.session.liveAiRecipe = null;
        d.session.elapsedSec = 0;
        d.session.preInfusionSec = 0;
        d.session.timerFinished = false;
        d.session.tasteFeedback = '';

        if (mode === 'espresso') {
          const activeMachines = getActiveMachinesFor(d);
          const machinePool = activeMachines.length ? activeMachines : d.machines;
          if (!machinePool.some((m) => m.id === d.session.machineId)) {
            const prefM = getPreferredMachineFor(d);
            if (prefM) d.session.machineId = prefM.id;
          }
        } else {
          const activeDrippers = getActiveDrippersFor(d);
          if (activeDrippers.length && !activeDrippers.some((dr) => dr.id === d.session.dripperId)) {
            d.session.dripperId = getPreferredDripperIdFor(d);
          }
        }

        const grinderPool = getActiveGrindersFor(d).length ? getActiveGrindersFor(d) : d.grinders;
        const lastGId = d.prefs.lastGrinderByMode[mode];
        const defG =
          (lastGId && grinderPool.find((g) => g.id === lastGId)) ||
          getPreferredGrinderFor(d, mode);
        d.session.grinderId = defG.id;

        if (d.campingMode) syncSessionToActiveGearMut(d);

        let candidates = getFilteredRecipesFor(d);
        if (mode === 'espresso' && candidates.length === 0) {
          d.session.espTier = 'all';
          candidates = getFilteredRecipesFor(d);
        }
        const lastRecId = d.prefs.lastRecipeByMode[mode];
        const rec =
          (lastRecId && candidates.find((r) => r.id === lastRecId)) ||
          candidates[0] ||
          d.recipes.find((r) => r.category === mode && !r.hidden) ||
          d.recipes.find((r) => r.category === mode);
        if (rec) {
          applyRecipeMut(d, rec);
          const activeG = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const activeM = mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
          const spec = getRecipeGrindSpec(activeG, rec, activeM, bean, d.session.doseG);
          d.session.grinderValue = spec.start;
          if (activeG.rpm) {
            d.session.grinderRpm = d.prefs.lastRpmByMode[mode] || activeG.rpm;
          }
        }
      });
    },

    selectDripper: (dripperId) => {
      let switchedFromSimple = false;
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.timerRunning = false;
        d.session.dripperId = dripperId;
        if (dripperId === 'clever' && d.session.pourMethod === 'simpledrip') {
          d.session.pourMethod = 'kettle';
          switchedFromSimple = true;
        }
        d.session.dripTier = 'all';
        d.session.appliedDialIn = null;
        d.session.elapsedSec = 0;
        d.session.timerFinished = false;
        const candidates = getFilteredRecipesFor(d);
        const nextRec =
          candidates.find((r) => r.id === d.session.recipeId) || candidates[0];
        if (nextRec) {
          applyRecipeMut(d, nextRec, true);
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const spec = getRecipeGrindSpec(g, nextRec, null, bean, d.session.doseG);
          d.session.grinderValue = spec.start;
        }
      });
      if (switchedFromSimple) showToast('클레버는 침출식 드리퍼라 기본 침출 방식으로 전환했습니다');
    },

    selectPourMethod: (methodId) => {
      let switchedFromClever = false;
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.timerRunning = false;
        d.session.pourMethod = methodId;
        if (methodId === 'simpledrip' && d.session.dripperId === 'clever') {
          d.session.dripperId = 'v60';
          switchedFromClever = true;
        }
        d.session.dripTier = 'all';
        d.session.appliedDialIn = null;
        d.session.elapsedSec = 0;
        d.session.timerFinished = false;
        const candidates = getFilteredRecipesFor(d);
        if (candidates[0]) {
          applyRecipeMut(d, candidates[0], true);
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const spec = getRecipeGrindSpec(g, candidates[0], null, bean, d.session.doseG);
          d.session.grinderValue = spec.start;
        }
      });
      if (switchedFromClever) showToast('SimpleDrip은 여과 드리퍼 호환 도구라 하리오 V60으로 전환했습니다');
    },

    selectDripTier: (tier) => {
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.dripTier = tier;
        const candidates = getFilteredRecipesFor(d);
        if (candidates.length > 0 && !candidates.some((r) => r.id === d.session.recipeId)) {
          if (d.session.liveAiRecipe) {
            d.session.recipeId = candidates[0].id;
          } else {
            applyRecipeMut(d, candidates[0], true);
            const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
            const spec = getRecipeGrindSpec(g, candidates[0], null, bean, d.session.doseG);
            d.session.grinderValue = spec.start;
            d.session.appliedDialIn = null;
          }
        }
      });
    },

    selectEspTier: (tier) => {
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.espTier = tier;
        const candidates = getFilteredRecipesFor(d);
        if (candidates.length > 0 && !candidates.some((r) => r.id === d.session.recipeId)) {
          if (d.session.liveAiRecipe) {
            d.session.recipeId = candidates[0].id;
          } else {
            applyRecipeMut(d, candidates[0], true);
            const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
            const m = d.machines.find((x) => x.id === d.session.machineId) || d.machines[0];
            const spec = getRecipeGrindSpec(g, candidates[0], m, bean, d.session.doseG);
            d.session.grinderValue = spec.start;
            d.session.appliedDialIn = null;
          }
        }
      });
    },

    selectMachine: (machineId) => {
      let toastMsg = '';
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.timerRunning = false;
        d.session.machineId = machineId;
        d.session.appliedDialIn = null;
        const m = d.machines.find((x) => x.id === machineId) || d.machines[0];
        const curRec = getEffectiveRecipeFor(d);
        const nextDose = getDefaultDoseForMode(d, 'espresso', curRec, m);
        d.session.doseG = nextDose;
        d.session.tempC = computeRecommendedTempC(bean, 'espresso', curRec, m).tempC;
        d.session.actualYieldG = +(nextDose * d.session.ratio).toFixed(1);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        d.session.grinderValue = getRecipeGrindSpec(g, curRec, m, bean, nextDose).start;
        d.session.elapsedSec = 0;
        d.session.preInfusionSec = 0;
        d.session.timerFinished = false;
        const hasCustom = d.prefs.machineDoseMap[m.id] != null;
        toastMsg = `${m.name} (${m.portafilterMm}mm · ${hasCustom ? '기본 도징 ' : '권장 '}${nextDose}g) 적용됨`;
      });
      if (toastMsg) showToast(toastMsg);
    },

    setPopPressMedia: (media) => updateState((d) => { d.session.popPressMedia = media; }),

    selectGrinder: (grinderId) => {
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.grinderId = grinderId;
        d.session.appliedDialIn = null;
        d.prefs.lastGrinderByMode[d.session.mode] = grinderId;
        const g = d.grinders.find((x) => x.id === grinderId) || d.grinders[0];
        const rec = getEffectiveRecipeFor(d);
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const spec = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG);
        d.session.grinderValue = spec.start;
        if (g.rpm) {
          d.session.grinderRpm = d.prefs.lastRpmByMode[d.session.mode] || g.rpm;
        }
      });
    },

    setGrinderRpm: (rpm) => {
      updateState((d) => {
        d.session.grinderRpm = rpm;
        d.prefs.lastRpmByMode[d.session.mode] = rpm;
      });
    },

    adjustGrinderVal: (delta) => {
      updateState((d) => {
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const dec = g.stepSize < 1 ? 1 : 0;
        d.session.grinderValue = Math.max(0, +(Number(d.session.grinderValue) + delta * g.stepSize).toFixed(dec));
      });
    },

    applyRecommendedGrind: () => {
      let msg = '';
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const rec = getEffectiveRecipeFor(d);
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const spec = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG);
        d.session.grinderValue = spec.start;
        msg = `${g.name} 권장 시작값(${formatGrinderVal(g, spec.start)}) 적용됨`;
      });
      if (msg) showToast(msg);
    },

    applyRecommendedTemp: () => {
      let msg = '';
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        const rec = getEffectiveRecipeFor(d);
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const tempRec = computeRecommendedTempC(bean, d.session.mode, rec, m);
        d.session.tempC = tempRec.tempC;
        msg = `원두 권장 수온 ${tempRec.tempC}°C (${tempRec.reason}) 적용됨`;
      });
      if (msg) showToast(msg);
    },

    applyLiveAiRecipe: (aiRecipe) => {
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const dec = g.stepSize < 1 ? 1 : 0;
        d.session.liveAiRecipe = aiRecipe;
        d.session.ratio = aiRecipe.ratio;
        d.session.tempC = aiRecipe.tempC;
        d.session.bypassWaterMl = aiRecipe.bypassWaterMl || 0;
        if (aiRecipe.category === 'espresso') {
          d.session.actualYieldG = +(d.session.doseG * aiRecipe.ratio).toFixed(1);
        }
        if (typeof aiRecipe.aiRecommendedGrindVal === 'number' && !Number.isNaN(aiRecipe.aiRecommendedGrindVal)) {
          d.session.grinderValue = Math.max(0, Number(aiRecipe.aiRecommendedGrindVal.toFixed(dec)));
        }
        d.session.elapsedSec = 0;
        d.session.preInfusionSec = 0;
        d.session.timerRunning = false;
        d.session.timerFinished = false;
        d.session.tasteFeedback = '';
      });
      showToast(`AI 맞춤 레시피 적용됨 · ${aiRecipe.tempC}°C · 1:${aiRecipe.ratio}`);
    },

    clearLiveAiRecipe: () => {
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.liveAiRecipe = null;
        const rec = d.recipes.find((r) => r.id === d.session.recipeId) || d.recipes[0];
        if (rec) {
          applyRecipeMut(d, rec, true);
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
          d.session.grinderValue = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG).start;
        }
      });
      showToast('기본 프리셋 레시피로 전환했습니다');
    },

    saveLiveAiRecipeToLibrary: () => {
      let savedTitle = '';
      updateState((d) => {
        const ai = d.session.liveAiRecipe;
        if (!ai) return;
        const permanent: Recipe = {
          ...structuredClone(ai),
          id: `r_ai_${Date.now()}`,
          isCustom: true
        };
        d.recipes.unshift(permanent);
        d.session.recipeId = permanent.id;
        d.session.liveAiRecipe = null;
        savedTitle = permanent.title;
      });
      if (savedTitle) showToast(`"${savedTitle}" 레시피 보관함에 저장됨`);
    },

    selectRecipe: (recipeId) => {
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.timerRunning = false;
        const rec = d.recipes.find((r) => r.id === recipeId);
        if (!rec) return;
        d.session.appliedDialIn = null;
        const sameMode = rec.category === d.session.mode;
        if (!sameMode) {
          d.session.mode = rec.category;
          const pool = getActiveGrindersFor(d).length ? getActiveGrindersFor(d) : d.grinders;
          const lastGId = d.prefs.lastGrinderByMode[rec.category];
          const defG =
            (lastGId && pool.find((g) => g.id === lastGId)) ||
            (rec.category === 'drip'
              ? pool.find((g) => g.isDefaultDrip) || pool[0]
              : pool.find((g) => g.isDefaultEspresso) || pool[0]);
          d.session.grinderId = defG.id;
        }
        if (rec.category === 'drip') {
          if (rec.pourMethod === 'simpledrip') {
            d.session.pourMethod = 'simpledrip';
            if (d.session.dripperId === 'clever') d.session.dripperId = 'v60';
          } else {
            d.session.pourMethod = 'kettle';
            d.session.dripperId = rec.brewer;
          }
        }
        applyRecipeMut(d, rec, sameMode);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = rec.category === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const spec = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG);
        d.session.grinderValue = spec.start;
      });
    },

    loadRecipeFromLibrary: (recipeId) => {
      let wasHidden = false;
      lastBeepStepRef.current = -1;
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        const rec = d.recipes.find((r) => r.id === recipeId);
        if (!rec) return;
        if (rec.category === 'espresso') {
          if (rec.hidden) {
            rec.hidden = false;
            wasHidden = true;
          }
          if (d.session.espTier !== 'all' && rec.espTier !== d.session.espTier) {
            d.session.espTier = 'all';
          }
        }
        d.session.timerRunning = false;
        d.session.appliedDialIn = null;
        if (rec.category !== d.session.mode) {
          d.session.mode = rec.category;
          const pool = getActiveGrindersFor(d).length ? getActiveGrindersFor(d) : d.grinders;
          const lastGId = d.prefs.lastGrinderByMode[rec.category];
          const defG =
            (lastGId && pool.find((g) => g.id === lastGId)) ||
            (rec.category === 'drip'
              ? pool.find((g) => g.isDefaultDrip) || pool[0]
              : pool.find((g) => g.isDefaultEspresso) || pool[0]);
          d.session.grinderId = defG.id;
        }
        if (rec.category === 'drip') {
          if (rec.pourMethod === 'simpledrip') {
            d.session.pourMethod = 'simpledrip';
            if (d.session.dripperId === 'clever') d.session.dripperId = 'v60';
          } else {
            d.session.pourMethod = 'kettle';
            d.session.dripperId = rec.brewer;
          }
        }
        applyRecipeMut(d, rec);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = rec.category === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const spec = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG);
        d.session.grinderValue = spec.start;
        d.brewStep = 5;
        d.tab = 'brew';
      });
      setMobileTimerOpen(false);
      showToast(wasHidden ? '숨긴 레시피를 목록에 다시 표시하고 불러왔습니다' : '브루잉 화면에 레시피를 불러왔습니다');
    },

    adjustDose: (delta) => {
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const rec = getEffectiveRecipeFor(d);

        const oldDose = d.session.doseG;
        const step = d.session.mode === 'espresso' ? 0.5 : 1;
        const next = Math.max(5, Math.min(60, +(oldDose + delta * step).toFixed(1)));
        if (next === oldDose) return;

        // 도징량 변화에 따른 분쇄도 권장 시작값 차이를 현재 그라인더 눈금에도 실시간 반영
        const oldSpec = getRecipeGrindSpec(g, rec, m, bean, oldDose);
        const newSpec = getRecipeGrindSpec(g, rec, m, bean, next);
        const grindShift = newSpec.start - oldSpec.start;

        d.session.doseG = next;
        if (grindShift !== 0) {
          const dec = g.stepSize < 1 ? 1 : 0;
          d.session.grinderValue = Math.max(0, +(Number(d.session.grinderValue) + grindShift).toFixed(dec));
        }
        if (d.session.mode === 'espresso') {
          d.prefs.machineDoseMap[d.session.machineId] = next;
          d.session.actualYieldG = +(next * d.session.ratio).toFixed(1);
        } else {
          d.prefs.dripDoseG = next;
        }
      });
    },

    setDoseG: (targetDoseG, silent = false) => {
      let toastMsg = '';
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        const rec = getEffectiveRecipeFor(d);

        const oldDose = d.session.doseG;
        const next = Math.max(5, Math.min(60, +Number(targetDoseG).toFixed(1)));
        if (Number.isNaN(next) || Math.abs(next - oldDose) < 0.05) return;

        const oldSpec = getRecipeGrindSpec(g, rec, m, bean, oldDose);
        const newSpec = getRecipeGrindSpec(g, rec, m, bean, next);
        const grindShift = newSpec.start - oldSpec.start;

        d.session.doseG = next;
        if (grindShift !== 0) {
          const dec = g.stepSize < 1 ? 1 : 0;
          d.session.grinderValue = Math.max(0, +(Number(d.session.grinderValue) + grindShift).toFixed(dec));
        }

        // 실시간 AI 레시피가 스스로 추천한 최적 원두량으로 맞춘 경우 최신 컨텍스트로 유지
        if (
          d.session.liveAiRecipe &&
          typeof d.session.liveAiRecipe.aiRecommendedDoseG === 'number' &&
          Math.abs(next - d.session.liveAiRecipe.aiRecommendedDoseG) <= 0.15
        ) {
          d.session.liveAiRecipe.aiContextKey = buildLiveContextKey({
            beanId: bean?.id,
            mode: d.session.mode,
            dripperId: d.session.dripperId,
            pourMethod: d.session.pourMethod || 'kettle',
            machineId: d.session.machineId,
            grinderId: d.session.grinderId,
            doseG: next,
            isIced: d.session.isIced
          });
        }

        if (d.session.mode === 'espresso') {
          d.prefs.machineDoseMap[d.session.machineId] = next;
          d.session.actualYieldG = +(next * d.session.ratio).toFixed(1);
          toastMsg = `원두량 ${fmtDoseG(next)}g 적용 · 목표 ${d.session.actualYieldG}g 및 분쇄도(${formatGrinderVal(g, d.session.grinderValue)}) 자동 보정`;
        } else {
          d.prefs.dripDoseG = next;
          const totalWater = Math.round(next * d.session.ratio);
          toastMsg = `원두량 ${fmtDoseG(next)}g 적용 · 물양 ${totalWater}ml 및 분쇄도(${formatGrinderVal(g, d.session.grinderValue)}) 자동 보정`;
        }
      });
      if (!silent && toastMsg) showToast(toastMsg);
    },

    adjustRatio: (delta) => {
      updateState((d) => {
        const step = d.session.mode === 'espresso' ? 0.1 : 0.5;
        const min = d.session.mode === 'espresso' ? 1.0 : 10.0;
        const max = d.session.mode === 'espresso' ? 4.0 : 20.0;
        const next = Math.max(min, Math.min(max, +(d.session.ratio + delta * step).toFixed(1)));
        d.session.ratio = next;
        if (d.session.mode === 'espresso') {
          d.session.actualYieldG = +(d.session.doseG * next).toFixed(1);
        }
      });
    },

    adjustTemp: (delta) => {
      updateState((d) => {
        const next = Math.max(80, Math.min(100, d.session.tempC + delta));
        d.session.tempC = next;
        d.prefs.lastTempByMode[d.session.mode] = next;
      });
    },

    toggleIced: (val) => updateState((d) => { d.session.isIced = val; }),
    toggleEyCalc: () => updateState((d) => { d.session.showEyCalc = !d.session.showEyCalc; }),
    setTdsPercent: (val) => updateState((d) => { d.session.tdsPercent = val; }),
    setActualYieldG: (val) => updateState((d) => { d.session.actualYieldG = val; }),

    wakeLockActive,
    wakeLockSupported,

    startOrPauseTimer: () => {
      const draft = structuredClone(stateRef.current);
      if (draft.session.timerRunning) {
        draft.session.timerRunning = false;
        stateRef.current = draft;
        setState(draft);
        return;
      }
      if (draft.session.timerFinished) {
        draft.session.elapsedSec = 0;
        draft.session.preInfusionSec = 0;
        draft.session.timerFinished = false;
        lastBeepStepRef.current = -1;
      }
      draft.session.timerRunning = true;
      wakeLockExpiredRef.current = false;
      void requestScreenWakeLock({ resetTimeout: true });
      playChime(660, 0.12, draft.soundOn);
      stateRef.current = draft;
      setState(draft);
    },

    resetTimer: () => {
      lastBeepStepRef.current = -1;
      const prev = stateRef.current;
      const nextState: AppState = {
        ...prev,
        session: {
          ...prev.session,
          timerRunning: false,
          elapsedSec: 0,
          preInfusionSec: 0,
          timerFinished: false
        }
      };
      stateRef.current = nextState;
      setState(nextState);
    },

    markPreInfusion: () => {
      const prev = stateRef.current;
      if (prev.session.elapsedSec <= 0) return;
      const pi = prev.session.elapsedSec;
      playChime(920, 0.08, prev.soundOn);
      const nextState: AppState = {
        ...prev,
        session: { ...prev.session, preInfusionSec: pi }
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast(`프리인퓨전 ${pi}초 기록됨`);
    },

    finishBrew: () => {
      playChime(880, 0.18, stateRef.current.soundOn);
      lastBeepStepRef.current = -1;
      updateState((d) => {
        d.session.timerRunning = false;
        d.session.timerFinished = true;
        if (d.session.elapsedSec === 0) {
          const rec = getEffectiveRecipeFor(d);
          const bean = getActiveBeanFor(d);
          d.session.elapsedSec =
            d.session.mode === 'espresso'
              ? Math.round(((rec.targetMinSec || 26) + (rec.targetMaxSec || 30)) / 2)
              : computeDripSchedule(rec, d.session.doseG * d.session.ratio, d.session.isIced, bean, d.session.doseG)
                  .totalSec;
        }
        if (d.session.mode === 'espresso' && d.session.actualYieldG <= 0) {
          d.session.actualYieldG = +(d.session.doseG * d.session.ratio).toFixed(1);
        }
      });
      window.requestAnimationFrame(() => {
        document.getElementById('tasting-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      showToast('추출 타이머 완료 · 아래에서 맛 피드백을 작성해 저장하세요');
    },

    completeBrewAndReset: () => {
      void releaseScreenWakeLock();
      playChime(880, 0.18, stateRef.current.soundOn);
      lastBeepStepRef.current = -1;
      sessionHighResPhotoRef.current = undefined;
      setMobileTimerOpen(false);
      updateState((d) => {
        resetSessionToDefaultsMut(d);
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('브루잉 추출 완료 · 모든 선택 옵션이 기본값으로 초기화되었습니다');
    },

    setTasteFeedback: (fb) =>
      updateState((d) => {
        d.session.tasteFeedback = d.session.tasteFeedback === fb ? '' : fb;
      }),
    setRating: (rating) => updateState((d) => { d.session.rating = rating; }),
    setSensory: (key, val) => updateState((d) => { d.session.sensory[key] = val; }),
    toggleFlavorChip: (fl) =>
      updateState((d) => {
        const idx = d.session.flavors.indexOf(fl);
        if (idx >= 0) d.session.flavors.splice(idx, 1);
        else d.session.flavors.push(fl);
      }),
    setSessionNotes: (notes) => updateState((d) => { d.session.notes = notes; }),
    setSessionPhoto: (previewDataUrl, highResBase64) => {
      sessionHighResPhotoRef.current = previewDataUrl ? highResBase64 || previewDataUrl : undefined;
      updateState((d) => {
        d.session.photoDataUrl = previewDataUrl;
      });
    },
    setSaveNextDialIn: (val) => updateState((d) => { d.session.saveNextDialIn = val; }),

    saveBrewLog: () => {
      void releaseScreenWakeLock();
      let msg = '';
      let createdLog: BrewLog | null = null;
      const pendingHighRes = sessionHighResPhotoRef.current;

      updateState((d) => {
        const s = d.session;
        const bean = d.beans.find((b) => b.id === s.beanId);
        const rec = getEffectiveRecipeFor(d);
        const g = d.grinders.find((x) => x.id === s.grinderId) || d.grinders[0];
        const m = d.machines.find((x) => x.id === s.machineId) || d.machines[0];
        const drip = DRIPPERS.find((x) => x.id === s.dripperId) || DRIPPERS[0];
        const advice = computeDialInAdvice(d, g, rec);

        const yieldG =
          s.mode === 'espresso'
            ? Number(s.actualYieldG || (s.doseG * s.ratio).toFixed(1))
            : Math.round(s.doseG * s.ratio);

        const effectiveTimeSec =
          s.elapsedSec > 0
            ? s.elapsedSec
            : s.mode === 'espresso'
              ? Math.round(((rec.targetMinSec || 26) + (rec.targetMaxSec || 30)) / 2)
              : computeDripSchedule(rec, s.doseG * s.ratio, s.isIced, bean, s.doseG).totalSec;

        const nowIso = new Date().toISOString();
        const newLog: BrewLog = {
          id: 'log_' + Date.now(),
          brewedAt: nowIso,
          updatedAt: nowIso,
          category: s.mode,
          beanId: bean ? bean.id : '',
          beanName: bean ? bean.name : '미지정 원두',
          recipeId: rec.id,
          recipeTitle: rec.title,
          equipmentName: s.mode === 'espresso' ? m.name : s.pourMethod === 'simpledrip' ? `${drip.name} + SimpleDrip` : drip.name,
          grinderId: g.id,
          grinderName: g.name,
          grinderSetting: formatGrinderVal(g, s.grinderValue) + (g.rpm ? ` (${s.grinderRpm}RPM)` : ''),
          doseG: Number(s.doseG),
          yieldG,
          bypassWaterMl: s.mode === 'espresso' && rec.waterOrder !== 'none' ? rec.bypassWaterMl || s.bypassWaterMl : 0,
          totalTimeSec: effectiveTimeSec,
          preInfusionSec: s.preInfusionSec,
          tempC: s.tempC,
          rating: s.rating,
          tasteFeedback: s.tasteFeedback || 'balanced',
          suggestedAction: advice ? advice.primary : '',
          sensory: { ...s.sensory },
          flavors: [...s.flavors],
          notes: s.notes.trim(),
          photoDataUrl: s.photoDataUrl
        };

        d.logs.unshift(newLog);
        createdLog = structuredClone(newLog);

        let savedFeedback = false;
        const usedDose = Number(s.doseG);
        if (bean) {
          bean.remainingGrams = Math.max(0, +(bean.remainingGrams - usedDose).toFixed(1));
          if (advice && s.saveNextDialIn) {
            bean.nextDialInNote = `${advice.feedbackLabel}: ${advice.changes.join(' · ')}`;
            bean.nextDialIn = {
              mode: s.mode,
              recipeId: rec.isAiGenerated ? s.recipeId : rec.id,
              dripperId: s.dripperId,
              pourMethod: s.pourMethod,
              machineId: s.machineId,
              grinderId: g.id,
              grinderValue: advice.nextGrinderVal,
              tempC: advice.nextTempC,
              ratio: advice.nextRatio,
              doseG: usedDose,
              bypassWaterMl: rec.bypassWaterMl || s.bypassWaterMl,
              feedbackId: s.tasteFeedback || 'balanced',
              feedbackLabel: advice.feedbackLabel,
              changes: advice.changes
            };
            savedFeedback = true;
          }
        }

        // 모든 선택 옵션을 Default값으로 초기화하고 기록 탭으로 이동
        resetSessionToDefaultsMut(d);
        d.tab = 'logs';

        msg = savedFeedback
          ? `추출 기록 저장 완료 · 원두 추천 세팅 저장 및 기본값 초기화`
          : bean
            ? `추출 기록 저장 완료 · ${bean.name} ${usedDose}g 차감됨`
            : '추출 기록이 저장되었습니다';
      });

      lastBeepStepRef.current = -1;
      sessionHighResPhotoRef.current = undefined;
      setMobileTimerOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (msg) showToast(msg);

      // 사진이 첨부되어 있고 구글 포토 자동 업로드가 활성화된 경우 백그라운드 업로드 실행
      const logToUpload = createdLog as BrewLog | null;
      if (logToUpload && logToUpload.photoDataUrl && isGooglePhotosReady()) {
        const imgPayload = pendingHighRes || logToUpload.photoDataUrl;
        void uploadLogPhotoToGoogle(logToUpload.id, imgPayload, logToUpload);
      }
    },

    updateLog: (logId, patch, highResBase64) => {
      let updatedSnapshot: BrewLog | null = null;
      let prevPhotoSnapshot: BrewLog | null = null;
      let photoChanged = false;
      let photoRemoved = false;

      updateState((d) => {
        const idx = d.logs.findIndex((l) => l.id === logId);
        if (idx === -1) return;
        const prev = d.logs[idx];
        prevPhotoSnapshot = structuredClone(prev);

        const nextBeanId = patch.beanId !== undefined ? patch.beanId : prev.beanId;
        const nextDose = patch.doseG !== undefined ? Math.max(1, Number(patch.doseG) || prev.doseG) : prev.doseG;

        // 원두 종류 또는 사용 원두량(doseG)이 수정된 경우 잔여 원두량도 정확히 재계산
        if (prev.beanId !== nextBeanId || prev.doseG !== nextDose) {
          if (prev.beanId) {
            const oldBean = d.beans.find((b) => b.id === prev.beanId);
            if (oldBean) {
              const cap = Math.max(oldBean.totalGrams, oldBean.remainingGrams);
              oldBean.remainingGrams = Math.min(cap, +(oldBean.remainingGrams + prev.doseG).toFixed(1));
            }
          }
          if (nextBeanId) {
            const newBean = d.beans.find((b) => b.id === nextBeanId);
            if (newBean) {
              newBean.remainingGrams = Math.max(0, +(newBean.remainingGrams - nextDose).toFixed(1));
            }
          }
        }

        photoChanged = Boolean(patch.photoDataUrl && patch.photoDataUrl !== prev.photoDataUrl);
        photoRemoved = Boolean(patch.photoDataUrl === undefined && 'photoDataUrl' in patch && prev.photoDataUrl);
        const nextLog: BrewLog = {
          ...prev,
          ...patch,
          doseG: nextDose,
          updatedAt: new Date().toISOString(),
          ...(photoRemoved || photoChanged
            ? {
                googlePhotoUploaded: false,
                googlePhotoAlbum: undefined,
                googlePhotoAlbumId: undefined,
                googlePhotoMediaItemId: undefined,
                googlePhotoFileName: undefined,
                googlePhotoUrl: undefined,
                googlePhotoError: undefined
              }
            : {})
        };
        d.logs[idx] = nextLog;
        updatedSnapshot = structuredClone(nextLog);
      });

      setModal(null);
      showToast('추출 기록이 수정되었습니다');

      const oldSnap = prevPhotoSnapshot as BrewLog | null;
      if (
        (photoRemoved || photoChanged) &&
        oldSnap &&
        isGooglePhotosReady() &&
        (oldSnap.googlePhotoUploaded || oldSnap.googlePhotoMediaItemId || oldSnap.googlePhotoUrl)
      ) {
        void removePhotoFromGooglePhotosAlbum({
          logId: oldSnap.id,
          albumId: oldSnap.googlePhotoAlbumId,
          albumTitle: oldSnap.googlePhotoAlbum,
          mediaItemId: oldSnap.googlePhotoMediaItemId,
          fileName: oldSnap.googlePhotoFileName || `brewnote_${oldSnap.brewedAt.slice(0, 10)}_${oldSnap.id}.jpg`,
          productUrl: oldSnap.googlePhotoUrl
        });
      }

      const snap = updatedSnapshot as BrewLog | null;
      if (photoChanged && snap && snap.photoDataUrl && isGooglePhotosReady()) {
        const payload = highResBase64 || snap.photoDataUrl;
        void uploadLogPhotoToGoogle(snap.id, payload, snap);
      }
    },

    uploadLogPhotoToGoogle: (logId, highResBase64) => uploadLogPhotoToGoogle(logId, highResBase64),
    uploadingPhotoLogId,

    deleteLog: (logId) => {
      const existingTarget = stateRef.current.logs.find((l) => l.id === logId);
      const removed = existingTarget ? structuredClone(existingTarget) : null;
      updateState((d) => {
        d.logs = d.logs.filter((l) => l.id !== logId);
      });

      if (
        removed &&
        isGooglePhotosReady() &&
        (removed.googlePhotoUploaded || removed.googlePhotoMediaItemId || removed.googlePhotoUrl || removed.photoDataUrl)
      ) {
        showToast('추출 기록 삭제 · 구글 포토 앨범에서도 사진을 제거하는 중...');
        void (async () => {
          const res = await removePhotoFromGooglePhotosAlbum({
            logId: removed.id,
            albumId: removed.googlePhotoAlbumId,
            albumTitle: removed.googlePhotoAlbum,
            mediaItemId: removed.googlePhotoMediaItemId,
            fileName: removed.googlePhotoFileName || `brewnote_${removed.brewedAt.slice(0, 10)}_${removed.id}.jpg`,
            productUrl: removed.googlePhotoUrl
          });
          if (res.ok) {
            showToast(
              res.removed
                ? '추출 기록 삭제 · 구글 포토 앨범에서도 사진이 제거되었습니다'
                : '추출 기록이 삭제되었습니다'
            );
          } else if (res.error) {
            showToast(`기록 삭제됨 · 구글 포토 제거 오류: ${res.error}`);
          }
        })();
      } else {
        showToast('추출 기록이 삭제되었습니다');
      }
    },

    addBean: (bean) => {
      let recTemp = 92;
      const stampedBean: Bean = {
        ...bean,
        updatedAt: new Date().toISOString()
      };
      updateState((d) => {
        d.beans.unshift(stampedBean);
        d.session.beanId = stampedBean.id;
        d.session.appliedDialIn = null;
        const rec = getEffectiveRecipeFor(d);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        recTemp = computeRecommendedTempC(stampedBean, d.session.mode, rec, m).tempC;
        d.session.tempC = recTemp;
        d.session.grinderValue = getRecipeGrindSpec(g, rec, m, stampedBean, d.session.doseG).start;
      });
      setModal(null);
      showToast(`${bean.name} 등록 완료 · 권장 수온 ${recTemp}°C 적용됨`);
    },

    updateBean: (beanId, patch) => {
      let toastMsg = '원두 정보가 수정되었습니다';
      updateState((d) => {
        const idx = d.beans.findIndex((b) => b.id === beanId);
        if (idx === -1) return;
        const prev = d.beans[idx];
        const roastOrProcessChanged =
          (patch.roastLevel !== undefined && patch.roastLevel !== prev.roastLevel) ||
          (patch.process !== undefined && patch.process !== prev.process);

        const nextTotal =
          patch.totalGrams !== undefined ? Math.max(1, Number(patch.totalGrams) || prev.totalGrams) : prev.totalGrams;
        const nextRemaining =
          patch.remainingGrams !== undefined
            ? Math.max(0, +(Number(patch.remainingGrams) || 0).toFixed(1))
            : prev.remainingGrams;

        const updated: Bean = {
          ...prev,
          ...patch,
          id: prev.id,
          totalGrams: Math.max(nextTotal, nextRemaining),
          remainingGrams: nextRemaining,
          updatedAt: new Date().toISOString()
        };
        d.beans[idx] = updated;
        toastMsg = `✓ "${updated.name}" 원두 정보가 수정되었습니다`;

        if (d.session.beanId === beanId && !d.session.timerRunning) {
          if (roastOrProcessChanged) {
            d.session.liveAiRecipe = null;
            const rec = getEffectiveRecipeFor(d);
            const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
            const m =
              d.session.mode === 'espresso'
                ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0]
                : null;
            const recTemp = computeRecommendedTempC(updated, d.session.mode, rec, m).tempC;
            d.session.tempC = recTemp;
            d.session.grinderValue = getRecipeGrindSpec(g, rec, m, updated, d.session.doseG).start;
            toastMsg = `✓ "${updated.name}" 수정 완료 · 권장 수온 ${recTemp}°C 및 분쇄도 자동 갱신`;
          }
        }
      });
      setModal(null);
      showToast(toastMsg);
    },

    deleteBean: (beanId) => {
      if (state.beans.length <= 1) {
        showToast('최소 1개의 원두는 유지해야 합니다');
        return;
      }
      updateState((d) => {
        d.beans = d.beans.filter((b) => b.id !== beanId);
        if (d.session.beanId === beanId && d.beans[0]) {
          d.session.beanId = d.beans[0].id;
        }
      });
      showToast('원두가 삭제되었습니다');
    },

    toggleBeanFrozen: (beanId) => {
      updateState((d) => {
        const b = d.beans.find((x) => x.id === beanId);
        if (b) {
          b.isFrozen = !b.isFrozen;
          b.updatedAt = new Date().toISOString();
        }
      });
    },

    addGrinder: (g) => {
      updateState((d) => { d.grinders.push(g); });
      setModal(null);
      showToast(`${g.name} 추가 완료`);
    },

    setDefaultGrinder: (grinderId, mode) => {
      updateState((d) => {
        d.grinders.forEach((g) => {
          if (mode === 'drip') g.isDefaultDrip = g.id === grinderId;
          else g.isDefaultEspresso = g.id === grinderId;
        });
      });
      showToast(`${mode === 'drip' ? '드립' : '에스프레소'} 기본 그라인더로 설정됨`);
    },

    toggleGrinderCamping: (grinderId) => {
      let msg = '';
      updateState((d) => {
        const g = d.grinders.find((x) => x.id === grinderId);
        if (!g) return;
        g.isCamping = !g.isCamping;
        if (d.campingMode) syncSessionToActiveGearMut(d);
        msg = `${g.name}: ${g.isCamping ? '캠핑 장비에 추가됨' : '캠핑 장비에서 제외됨'}`;
      });
      if (msg) showToast(msg);
    },

    addMachine: (m) => {
      updateState((d) => { d.machines.push(m); });
      setModal(null);
      showToast(`${m.name} 추가 완료`);
    },

    setDefaultMachine: (machineId) => {
      updateState((d) => {
        d.machines.forEach((m) => { m.isDefault = m.id === machineId; });
      });
      showToast('기본 에스프레소 머신으로 설정됨');
    },

    toggleMachineCamping: (machineId) => {
      let msg = '';
      updateState((d) => {
        const m = d.machines.find((x) => x.id === machineId);
        if (!m) return;
        m.isCamping = !m.isCamping;
        if (d.campingMode) syncSessionToActiveGearMut(d);
        msg = `${m.name}: ${m.isCamping ? '캠핑 장비에 추가됨' : '캠핑 장비에서 제외됨'}`;
      });
      if (msg) showToast(msg);
    },

    toggleDripperCamping: (dripperId) => {
      const drip = DRIPPERS.find((x) => x.id === dripperId);
      let added = false;
      updateState((d) => {
        const idx = d.campingDrippers.indexOf(dripperId);
        if (idx >= 0) d.campingDrippers.splice(idx, 1);
        else {
          d.campingDrippers.push(dripperId);
          added = true;
        }
        if (d.campingMode) syncSessionToActiveGearMut(d);
      });
      if (drip) showToast(`${drip.name}: ${added ? '캠핑 장비에 추가됨' : '캠핑 장비에서 제외됨'}`);
    },

    togglePourMethodCamping: (methodId) => {
      const pm = POUR_METHODS.find((x) => x.id === methodId);
      let added = false;
      updateState((d) => {
        const idx = d.campingPourMethods.indexOf(methodId);
        if (idx >= 0) d.campingPourMethods.splice(idx, 1);
        else {
          d.campingPourMethods.push(methodId);
          added = true;
        }
        if (d.campingMode) syncSessionToActiveGearMut(d);
      });
      if (pm) showToast(`${pm.name}: ${added ? '캠핑 장비에 추가됨' : '캠핑 장비에서 제외됨'}`);
    },

    addRecipe: (rec) => {
      updateState((d) => { d.recipes.unshift(rec); });
      setModal(null);
      showToast('커스텀 레시피가 저장되었습니다');
    },

    moveEspressoRecipe: (recipeId, dir) => {
      updateState((d) => {
        const espIndices: number[] = [];
        d.recipes.forEach((r, i) => {
          if (r.category === 'espresso') espIndices.push(i);
        });
        const pos = espIndices.findIndex((i) => d.recipes[i].id === recipeId);
        const targetPos = pos + dir;
        if (pos === -1 || targetPos < 0 || targetPos >= espIndices.length) return;
        const idxA = espIndices[pos];
        const idxB = espIndices[targetPos];
        const temp = d.recipes[idxA];
        d.recipes[idxA] = d.recipes[idxB];
        d.recipes[idxB] = temp;
      });
    },

    toggleEspressoRecipeVisible: (recipeId) => {
      let blocked = false;
      updateState((d) => {
        const rec = d.recipes.find((r) => r.id === recipeId && r.category === 'espresso');
        if (!rec) return;
        const vis = d.recipes.filter((r) => r.category === 'espresso' && !r.hidden);
        if (!rec.hidden && vis.length <= 1) {
          blocked = true;
          return;
        }
        rec.hidden = !rec.hidden;
        if (rec.hidden && d.session.mode === 'espresso' && d.session.recipeId === rec.id) {
          let cands = getFilteredRecipesFor(d);
          if (cands.length === 0) {
            d.session.espTier = 'all';
            cands = getFilteredRecipesFor(d);
          }
          if (cands[0]) {
            applyRecipeMut(d, cands[0]);
            const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
            const m = d.machines.find((x) => x.id === d.session.machineId) || d.machines[0];
            d.session.grinderValue = getRecipeGrindSpec(g, cands[0], m).start;
            d.session.appliedDialIn = null;
          }
        }
      });
      if (blocked) showToast('최소 1개 이상의 에스프레소 레시피는 표시되어야 합니다');
    },

    showAllEspressoRecipes: () => {
      updateState((d) => {
        d.recipes.forEach((r) => {
          if (r.category === 'espresso') r.hidden = false;
        });
      });
      showToast('모든 에스프레소 레시피를 표시합니다');
    },

    resetEspressoOrderAndVisibility: () => {
      const defOrder = DEFAULT_RECIPES.filter((r) => r.category === 'espresso').map((r) => r.id);
      updateState((d) => {
        const indices: number[] = [];
        const items: Recipe[] = [];
        d.recipes.forEach((r, i) => {
          if (r.category === 'espresso') {
            r.hidden = false;
            indices.push(i);
            items.push(r);
          }
        });
        items.sort((a, b) => {
          const ia = defOrder.indexOf(a.id);
          const ib = defOrder.indexOf(b.id);
          return (ia === -1 ? 9999 : ia) - (ib === -1 ? 9999 : ib);
        });
        indices.forEach((slotIdx, i) => {
          d.recipes[slotIdx] = items[i];
        });
      });
      showToast('기본 순서 및 전체 표시로 복원되었습니다');
    },

    exportStateJson: () => {
      const copy = structuredClone(state);
      copy.session.timerRunning = false;
      return JSON.stringify(copy, null, 2);
    },

    importStateJson: (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson);
        const migrated = mergeAndMigrateState(parsed);
        saveState(migrated);
        stateRef.current = migrated;
        setState(migrated);
        markLocalStateUpdated();
        scheduleAutoSync();
        showToast('백업 데이터를 성공적으로 복원했습니다');
        return true;
      } catch {
        showToast('올바른 JSON 백업 파일이 아닙니다');
        return false;
      }
    },

    gistConnected,
    gistId,
    gistAutoSync,
    syncStatus,
    lastSyncAt,
    syncError,
    skillSyncRevision,
    refreshGistConfig,
    scheduleAutoSync,
    syncWithGist
  };

  return <BrewContext.Provider value={value}>{children}</BrewContext.Provider>;
};

export function useBrew(): BrewContextValue {
  const ctx = useContext(BrewContext);
  if (!ctx) throw new Error('useBrew must be used within BrewProvider');
  return ctx;
}
