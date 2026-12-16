import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccentPresetId,
  ActiveModal,
  AppState,
  Bean,
  BrewLog,
  BrewMode,
  BrewStep,
  DripperDef,
  DripTierId,
  EspressoMachine,
  EspTierId,
  FontSizeMode,
  GearSubTabId,
  Grinder,
  PourMethodDef,
  PourMethodId,
  Recipe,
  SensoryProfile,
  SimMode,
  TabId
} from '../types';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { DEFAULT_RECIPES } from '../data/recipes';
import { loadState, mergeAndMigrateState, saveState } from '../utils/storage';
import {
  computeDialInAdvice,
  computeDripSchedule,
  computeRecommendedTempC,
  formatGrinderVal,
  getDefaultDoseForMode,
  getRecipeGrindSpec
} from '../utils/brewCalc';
import { normalizeHex } from '../utils/color';
import { playChime, releaseScreenWakeLock, requestScreenWakeLock } from '../utils/audio';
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
  setAccent: (accent: AccentPresetId) => void;
  setCustomAccentHex: (hex: string) => void;
  setFontSize: (size: FontSizeMode) => void;
  setBrewStep: (step: BrewStep) => void;
  resetSavedPrefs: () => void;
  setSimMode: (mode: SimMode) => void;
  setTab: (tab: TabId) => void;
  setGearSubTab: (sub: GearSubTabId) => void;
  toggleSound: () => void;
  toggleCampingMode: () => void;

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
  adjustRatio: (delta: number) => void;
  adjustTemp: (delta: number) => void;
  toggleIced: (val: boolean) => void;
  toggleEyCalc: () => void;
  setTdsPercent: (val: string) => void;
  setActualYieldG: (val: number) => void;

  // Timer
  startOrPauseTimer: () => void;
  resetTimer: () => void;
  markPreInfusion: () => void;
  finishBrew: () => void;

  // Tasting & Logging
  setTasteFeedback: (fb: string) => void;
  setRating: (rating: number) => void;
  setSensory: (key: keyof SensoryProfile, val: number) => void;
  toggleFlavorChip: (fl: string) => void;
  setSessionNotes: (notes: string) => void;
  setSaveNextDialIn: (val: boolean) => void;
  saveBrewLog: () => void;
  deleteLog: (logId: string) => void;

  // Gear & CRUD
  addBean: (bean: Bean) => void;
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

function applyRecipeMut(draft: AppState, recipe: Recipe): void {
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
    s.doseG = getDefaultDoseForMode(draft, 'espresso', recipe, m);
    s.actualYieldG = +(s.doseG * s.ratio).toFixed(1);
  } else {
    s.doseG = getDefaultDoseForMode(draft, 'drip', recipe, null);
  }
  s.elapsedSec = 0;
  s.preInfusionSec = 0;
  s.timerRunning = false;
  s.timerFinished = false;
  s.tasteFeedback = '';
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
    accent: s.accent,
    customAccentHex: s.customAccentHex,
    fontSize: s.fontSize,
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
        const currentSkill = buildSyncPayload(merged).baristaSkill;
        const skillChangedFromRemote =
          Boolean(currentSkill?.content) &&
          (currentSkill?.content !== pulled.payload.baristaSkill?.content ||
            currentSkill?.enabled !== pulled.payload.baristaSkill?.enabled ||
            currentSkill?.name !== pulled.payload.baristaSkill?.name);

        if (mergedFp !== localFp) {
          saveState(merged);
          stateRef.current = merged;
          setState(merged);
        }
        setSkillSyncRevision((r) => r + 1);

        if (mergedFp !== remoteFp || skillChangedFromRemote) {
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
    (mutator: (draft: AppState) => void) => {
      setState((prev) => {
        const prevFp = getSyncFingerprint(prev);
        const draft = structuredClone(prev);
        mutator(draft);
        saveState(draft);
        stateRef.current = draft;
        if (getSyncFingerprint(draft) !== prevFp) {
          markLocalStateUpdated();
          scheduleAutoSync();
        }
        return draft;
      });
    },
    [scheduleAutoSync]
  );

  // Timer interval + Wake Lock + Step Audio
  useEffect(() => {
    if (!state.session.timerRunning) {
      releaseScreenWakeLock();
      return;
    }
    requestScreenWakeLock();
    const id = window.setInterval(() => {
      setState((prev) => {
        if (!prev.session.timerRunning) return prev;
        const nextElapsed = prev.session.elapsedSec + 1;

        if (prev.session.mode === 'drip') {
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
          if (nextElapsed >= sched.totalSec && lastBeepStepRef.current !== 999) {
            lastBeepStepRef.current = 999;
            playChime(1046, 0.25, prev.soundOn);
          }
        }

        return {
          ...prev,
          session: {
            ...prev.session,
            elapsedSec: nextElapsed
          }
        };
      });
    }, 1000);

    return () => {
      window.clearInterval(id);
      releaseScreenWakeLock();
    };
  }, [state.session.timerRunning]);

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

    setAccent: (accent) => updateState((d) => { d.accent = accent; }),
    setCustomAccentHex: (rawHex) => {
      const valid = normalizeHex(rawHex);
      if (!valid) return;
      updateState((d) => {
        d.customAccentHex = valid;
        d.accent = 'custom';
      });
    },
    setFontSize: (size) => updateState((d) => { d.fontSize = size; }),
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
    toggleSound: () => {
      updateState((d) => {
        d.soundOn = !d.soundOn;
        if (d.soundOn) playChime(880, 0.1, true);
      });
    },
    toggleCampingMode: () => {
      updateState((d) => {
        d.session.timerRunning = false;
        d.campingMode = !d.campingMode;
        if (d.campingMode) syncSessionToActiveGearMut(d);
      });
      showToast(
        !state.campingMode
          ? '캠핑 모드 ON · 자연 녹색 테마 및 캠핑 장비만 표시합니다'
          : '캠핑 모드 OFF · 기본 테마 및 전체 장비를 표시합니다'
      );
    },

    selectBean: (beanId) => {
      let msg = '';
      updateState((d) => {
        d.session.beanId = beanId;
        d.session.appliedDialIn = null;
        const bean = d.beans.find((b) => b.id === beanId);
        if (!bean) return;
        if (bean.nextDialIn) {
          applyBeanDialInMut(d, bean);
          msg = `${bean.name} · 이전 맛 피드백 세팅 적용됨`;
        } else {
          const rec = d.recipes.find((r) => r.id === d.session.recipeId) || d.recipes[0];
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
          const tempRec = computeRecommendedTempC(bean, d.session.mode, rec, m);
          d.session.tempC = tempRec.tempC;
          const spec = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG);
          d.session.grinderValue = spec.start;
          msg = `${bean.name} · 권장 수온 ${tempRec.tempC}°C · 분쇄도 자동 적용`;
        }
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

        const grinderPool = getActiveGrindersFor(d).length ? getActiveGrindersFor(d) : d.grinders;
        const lastGId = d.prefs.lastGrinderByMode[mode];
        const defG =
          (lastGId && grinderPool.find((g) => g.id === lastGId)) ||
          (mode === 'drip'
            ? grinderPool.find((g) => g.isDefaultDrip) || grinderPool[0]
            : grinderPool.find((g) => g.isDefaultEspresso) || grinderPool[0]);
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
        if (candidates.length > 0 && !candidates.some((r) => r.id === d.session.recipeId)) {
          applyRecipeMut(d, candidates[0]);
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const spec = getRecipeGrindSpec(g, candidates[0], null, bean, d.session.doseG);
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
          applyRecipeMut(d, candidates[0]);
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
          applyRecipeMut(d, candidates[0]);
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const spec = getRecipeGrindSpec(g, candidates[0], null, bean, d.session.doseG);
          d.session.grinderValue = spec.start;
          d.session.appliedDialIn = null;
        }
      });
    },

    selectEspTier: (tier) => {
      updateState((d) => {
        const bean = getActiveBeanFor(d);
        d.session.espTier = tier;
        const candidates = getFilteredRecipesFor(d);
        if (candidates.length > 0 && !candidates.some((r) => r.id === d.session.recipeId)) {
          applyRecipeMut(d, candidates[0]);
          const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
          const m = d.machines.find((x) => x.id === d.session.machineId) || d.machines[0];
          const spec = getRecipeGrindSpec(g, candidates[0], m, bean, d.session.doseG);
          d.session.grinderValue = spec.start;
          d.session.appliedDialIn = null;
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
          applyRecipeMut(d, rec);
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

    startOrPauseTimer: () => {
      setState((prev) => {
        const draft = structuredClone(prev);
        if (draft.session.timerRunning) {
          draft.session.timerRunning = false;
          return draft;
        }
        if (draft.session.timerFinished) {
          draft.session.elapsedSec = 0;
          draft.session.preInfusionSec = 0;
          draft.session.timerFinished = false;
          lastBeepStepRef.current = -1;
        }
        draft.session.timerRunning = true;
        playChime(660, 0.12, draft.soundOn);
        return draft;
      });
    },

    resetTimer: () => {
      lastBeepStepRef.current = -1;
      setState((prev) => ({
        ...prev,
        session: {
          ...prev.session,
          timerRunning: false,
          elapsedSec: 0,
          preInfusionSec: 0,
          timerFinished: false
        }
      }));
    },

    markPreInfusion: () => {
      if (state.session.elapsedSec <= 0) return;
      const pi = state.session.elapsedSec;
      playChime(920, 0.08, state.soundOn);
      setState((prev) => ({
        ...prev,
        session: { ...prev.session, preInfusionSec: prev.session.elapsedSec }
      }));
      showToast(`프리인퓨전 ${pi}초 기록됨`);
    },

    finishBrew: () => {
      playChime(880, 0.18, state.soundOn);
      updateState((d) => {
        d.session.timerRunning = false;
        d.session.timerFinished = true;
        if (d.session.elapsedSec === 0) {
          const rec = getEffectiveRecipeFor(d);
          const bean = getActiveBeanFor(d);
          d.session.elapsedSec =
            d.session.mode === 'espresso'
              ? Math.round(((rec.targetMinSec || 26) + (rec.targetMaxSec || 30)) / 2)
              : computeDripSchedule(rec, d.session.doseG * d.session.ratio, d.session.isIced, bean, d.session.doseG).totalSec;
        }
        if (d.session.mode === 'espresso') {
          d.session.actualYieldG = +(d.session.doseG * d.session.ratio).toFixed(1);
        }
      });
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
    setSaveNextDialIn: (val) => updateState((d) => { d.session.saveNextDialIn = val; }),

    saveBrewLog: () => {
      let msg = '';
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

        const newLog: BrewLog = {
          id: 'log_' + Date.now(),
          brewedAt: new Date().toISOString(),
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
          totalTimeSec: s.elapsedSec,
          preInfusionSec: s.preInfusionSec,
          tempC: s.tempC,
          rating: s.rating,
          tasteFeedback: s.tasteFeedback || 'balanced',
          suggestedAction: advice ? advice.primary : '',
          sensory: { ...s.sensory },
          flavors: [...s.flavors],
          notes: s.notes.trim()
        };

        d.logs.unshift(newLog);

        let appliedFeedback = false;
        if (bean) {
          bean.remainingGrams = Math.max(0, +(bean.remainingGrams - Number(s.doseG)).toFixed(1));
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
              doseG: Number(s.doseG),
              bypassWaterMl: rec.bypassWaterMl || s.bypassWaterMl,
              feedbackId: s.tasteFeedback || 'balanced',
              feedbackLabel: advice.feedbackLabel,
              changes: advice.changes
            };
            applyBeanDialInMut(d, bean);
            appliedFeedback = true;
          }
        }

        s.notes = '';
        s.flavors = [];
        s.tasteFeedback = '';
        s.elapsedSec = 0;
        s.preInfusionSec = 0;
        s.timerRunning = false;
        s.timerFinished = false;
        lastBeepStepRef.current = -1;

        msg = appliedFeedback
          ? `기록 저장 완료 · 다음 추출 세팅(${advice?.changes[0] || ''})에 자동 반영됨`
          : bean
            ? `추출 기록 저장 완료 · ${bean.name} ${s.doseG}g 차감됨`
            : '추출 기록이 저장되었습니다';
      });
      if (msg) showToast(msg);
    },

    deleteLog: (logId) => {
      updateState((d) => {
        d.logs = d.logs.filter((l) => l.id !== logId);
      });
      showToast('추출 기록이 삭제되었습니다');
    },

    addBean: (bean) => {
      let recTemp = 92;
      updateState((d) => {
        d.beans.unshift(bean);
        d.session.beanId = bean.id;
        d.session.appliedDialIn = null;
        const rec = getEffectiveRecipeFor(d);
        const g = d.grinders.find((x) => x.id === d.session.grinderId) || d.grinders[0];
        const m = d.session.mode === 'espresso' ? d.machines.find((x) => x.id === d.session.machineId) || d.machines[0] : null;
        recTemp = computeRecommendedTempC(bean, d.session.mode, rec, m).tempC;
        d.session.tempC = recTemp;
        d.session.grinderValue = getRecipeGrindSpec(g, rec, m, bean, d.session.doseG).start;
      });
      setModal(null);
      showToast(`${bean.name} 등록 완료 · 권장 수온 ${recTemp}°C 적용됨`);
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
        if (b) b.isFrozen = !b.isFrozen;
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
