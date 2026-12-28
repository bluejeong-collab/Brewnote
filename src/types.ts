export type DesignEditionId = 'lumina' | 'atelier' | 'chrono' | 'kinetic' | 'puck' | 'broth';
export type AccentPresetId = 'edition' | 'christmas' | 'red' | 'cobalt' | 'steel_cyan' | 'white' | 'bronze' | 'sage' | 'custom';
export type TabId = 'brew' | 'recipes' | 'gear' | 'logs' | 'settings';
export type GearSubTabId = 'beans' | 'grinders' | 'machines' | 'drippers';
export type SettingsSubTabId = 'display' | 'brew' | 'integrations' | 'sync';
export type SimMode = 'wide' | 'unfolded' | 'folded';
export type FontSizeMode = 'normal' | 'large' | 'xlarge';
export type FontFamilyMode = 'default' | 'system';
export type ThemeMode = 'system' | 'dark' | 'light';
export type BrewStep = 1 | 2 | 3 | 4 | 5 | 6;
export type BrewMode = 'drip' | 'espresso';
export type PourMethodId = 'kettle' | 'simpledrip';
export type DripTierId = 'all' | 'official' | 'beginner' | 'championship';
export type EspTierId = 'all' | 'classic' | 'specialty' | 'drink';
export type GrindZoneKey =
  | 'esp_fine'
  | 'esp_std'
  | 'esp_coarse'
  | 'drip_med_fine'
  | 'drip_med'
  | 'drip_med_coarse';

export interface DripperDef {
  id: string;
  name: string;
  desc: string;
}

export interface PourMethodDef {
  id: PourMethodId;
  name: string;
  desc: string;
}

export interface GrindZoneEntry {
  range: [number, number];
  start: number;
}

export interface Grinder {
  id: string;
  name: string;
  type: 'electric' | 'manual';
  burr: string;
  unit: string;
  scaleLabel: string;
  stepSize: number;
  dialStepFine: number;
  dripRange: [number, number];
  dripDefault: number;
  espRange: [number, number];
  espDefault: number;
  zones?: Record<GrindZoneKey, GrindZoneEntry>;
  rpm: number | null;
  isDefaultDrip: boolean;
  isDefaultEspresso: boolean;
  isCamping: boolean;
  note: string;
}

export interface EspressoMachine {
  id: string;
  name: string;
  subtitle: string;
  type: 'semi_auto' | 'manual_press';
  portafilterMm: number;
  basketType: string;
  recommendedDoseG: number;
  pressureBar: number;
  hasPid: boolean;
  defaultTempC: number;
  hasPreInfusion: boolean;
  defaultPreInfusionSec: number;
  mediaModes: string[];
  isDefault: boolean;
  isCamping: boolean;
  warmupNote: string;
}

export interface DripStep {
  label: string;
  durationSec: number;
  waterRatio: number;
  tip: string;
}

export interface EspressoPhase {
  label: string;
  startSec: number;
  endSec: number;
  pressure: string;
}

export interface Recipe {
  id: string;
  title: string;
  category: BrewMode;
  dripTier?: Exclude<DripTierId, 'all'>;
  espTier?: Exclude<EspTierId, 'all'>;
  hidden?: boolean;
  brewer: string;
  pourMethod?: PourMethodId;
  compatibleBrewers?: string[];
  grindZone?: GrindZoneKey;
  doseG: number;
  sweetSpotRangeG?: [number, number];
  doseReason?: string;
  ratio: number;
  tempC: number;
  targetMinSec?: number;
  targetMaxSec?: number;
  pressureNote?: string;
  bypassWaterMl?: number;
  waterOrder?: 'none' | 'water_first' | 'shot_first' | 'milk_after';
  grindNote: string;
  guideUrl?: string;
  guideLabel?: string;
  techniques?: string[];
  desc: string;
  isCustom?: boolean;
  isAiGenerated?: boolean;
  aiModel?: string;
  aiSkillName?: string;
  aiSummary?: string;
  aiBaristaTips?: string[];
  aiTroubleshootBitter?: string;
  aiTroubleshootSour?: string;
  aiRecommendedGrindVal?: number;
  aiGrindAdvice?: string;
  aiRecommendedDoseG?: number;
  aiDoseAdvice?: string;
  aiContextKey?: string;
  steps?: DripStep[];
  phases?: EspressoPhase[];
}

export interface BeanNextDialIn {
  mode: BrewMode;
  recipeId: string;
  dripperId: string;
  pourMethod?: PourMethodId;
  machineId: string;
  grinderId: string;
  grinderValue: number;
  tempC: number;
  ratio: number;
  doseG: number;
  bypassWaterMl: number;
  feedbackId: string;
  feedbackLabel: string;
  changes: string[];
}

export interface Bean {
  id: string;
  name: string;
  roastery: string;
  origin: string;
  process: string;
  roastLevel: string;
  roastDate: string;
  totalGrams: number;
  remainingGrams: number;
  isFrozen: boolean;
  sourceUrl?: string;
  flavorNotes: string[];
  nextDialInNote: string;
  nextDialIn: BeanNextDialIn | null;
  updatedAt?: string;
}

export interface SensoryProfile {
  acidity: number;
  sweetness: number;
  body: number;
  bitterness: number;
  aftertaste: number;
}

export interface BrewLog {
  id: string;
  brewedAt: string;
  category: BrewMode;
  beanId: string;
  beanName: string;
  recipeId: string;
  recipeTitle: string;
  equipmentName: string;
  grinderId: string;
  grinderName: string;
  grinderSetting: string;
  doseG: number;
  yieldG: number;
  bypassWaterMl: number;
  totalTimeSec: number;
  preInfusionSec: number;
  tempC: number;
  rating: number;
  tasteFeedback: string;
  suggestedAction: string;
  sensory: SensoryProfile;
  flavors: string[];
  notes: string;
  updatedAt?: string;
  photoDataUrl?: string;
  googlePhotoUploaded?: boolean;
  googlePhotoAlbum?: string;
  googlePhotoAlbumId?: string;
  googlePhotoMediaItemId?: string;
  googlePhotoFileName?: string;
  googlePhotoUrl?: string;
  googlePhotoError?: string;
}

export interface UserPrefs {
  dripDoseG: number | null;
  machineDoseMap: Record<string, number>;
  lastGrinderByMode: Partial<Record<BrewMode, string>>;
  lastRecipeByMode: Partial<Record<BrewMode, string>>;
  lastTempByMode: Partial<Record<BrewMode, number>>;
  lastRpmByMode: Partial<Record<BrewMode, number>>;
}

export interface AppliedDialInBanner {
  beanId: string;
  feedbackLabel: string;
  changes: string[];
}

export interface BrewSession {
  beanId: string;
  mode: BrewMode;
  dripperId: string;
  pourMethod: PourMethodId;
  dripTier: DripTierId;
  espTier: EspTierId;
  machineId: string;
  popPressMedia: string;
  grinderId: string;
  grinderValue: number;
  grinderRpm: number;
  recipeId: string;
  doseG: number;
  ratio: number;
  tempC: number;
  isIced: boolean;
  bypassWaterMl: number;
  tdsPercent: string;
  showEyCalc: boolean;
  appliedDialIn: AppliedDialInBanner | null;
  liveAiRecipe?: Recipe | null;
  elapsedSec: number;
  preInfusionSec: number;
  timerRunning: boolean;
  timerFinished: boolean;
  actualYieldG: number;
  rating: number;
  tasteFeedback: string;
  sensory: SensoryProfile;
  flavors: string[];
  notes: string;
  photoDataUrl?: string;
  saveNextDialIn: boolean;
}

export interface AppState {
  designEdition?: DesignEditionId;
  brothLiquidColor?: string;
  accent: AccentPresetId;
  customAccentHex: string;
  fontSize: FontSizeMode;
  fontFamily?: FontFamilyMode;
  themeMode?: ThemeMode;
  brewStep: BrewStep;
  tab: TabId;
  gearSubTab: GearSubTabId;
  settingsSubTab?: SettingsSubTabId;
  simMode: SimMode;
  soundOn: boolean;
  campingMode: boolean;
  christmasMode?: boolean;
  auroraBg?: boolean;
  campingDrippers: string[];
  campingPourMethods: PourMethodId[];
  prefs: UserPrefs;
  beans: Bean[];
  grinders: Grinder[];
  machines: EspressoMachine[];
  recipes: Recipe[];
  logs: BrewLog[];
  session: BrewSession;
}

export interface TechniqueGuide {
  title: string;
  summary: string;
  steps: string[];
  svg: string;
}

export type ActiveModal =
  | null
  | { type: 'addBean'; initialUrl?: string; initialText?: string; initialTitle?: string }
  | { type: 'editBean'; beanId: string }
  | { type: 'addGrinder' }
  | { type: 'addMachine' }
  | { type: 'addRecipe' }
  | { type: 'espressoManage' }
  | { type: 'campingGear' }
  | { type: 'colorPalette' }
  | { type: 'pourGuide'; recipeId: string }
  | { type: 'editLog'; logId: string };
