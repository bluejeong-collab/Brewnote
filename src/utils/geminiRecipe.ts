import type {
  Bean,
  BrewLog,
  BrewMode,
  DripperDef,
  DripStep,
  EspressoMachine,
  EspressoPhase,
  Grinder,
  PourMethodId,
  Recipe
} from '../types';
import {
  beanFreshness,
  buildLiveContextKey,
  computeEquipmentDoseGuide,
  computeRecommendedTempC,
  formatGrinderVal,
  getRecipeGrindSpec
} from './brewCalc';
import { getBaristaSkillConfig } from './baristaSkill';
import {
  discoverCandidateModels,
  extractGeminiResponseText,
  getFastCachedOrFallbackModels,
  getOptimalThinkingConfig,
  getSavedGeminiApiKey,
  getSavedGeminiModel
} from './geminiVision';

const RECIPE_CACHE_STORAGE = 'brewnote_ai_recipe_cache_v2';
const RECIPE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RECIPE_CACHE_MAX_ITEMS = 24;
const MODEL_COOLDOWN_MS = 3 * 60 * 1000;
const PER_ATTEMPT_TIMEOUT_MS = 15000;

const FAST_RECIPE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-4-hydrogen',
  'gemini-3.8-flash'
];

interface CachedRecipeEntry {
  key: string;
  savedAt: number;
  recipe: Recipe;
  model: string;
  skillName?: string;
}

const memoryRecipeCache = new Map<string, CachedRecipeEntry>();
const inFlightRequests = new Map<string, Promise<GenerateAiRecipeResult>>();
const failedModelCooldowns = new Map<string, number>();
let storageHydrated = false;

function fastHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function hydrateRecipeCacheFromStorage(): void {
  if (storageHydrated) return;
  storageHydrated = true;
  try {
    const raw = localStorage.getItem(RECIPE_CACHE_STORAGE);
    if (!raw) return;
    const list = JSON.parse(raw) as CachedRecipeEntry[];
    if (!Array.isArray(list)) return;
    const now = Date.now();
    for (const item of list) {
      if (item && typeof item.key === 'string' && item.recipe && now - item.savedAt < RECIPE_CACHE_TTL_MS) {
        memoryRecipeCache.set(item.key, item);
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistRecipeCacheToStorage(): void {
  try {
    const now = Date.now();
    const entries = Array.from(memoryRecipeCache.values())
      .filter((e) => now - e.savedAt < RECIPE_CACHE_TTL_MS)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, RECIPE_CACHE_MAX_ITEMS);
    memoryRecipeCache.clear();
    for (const e of entries) {
      memoryRecipeCache.set(e.key, e);
    }
    localStorage.setItem(RECIPE_CACHE_STORAGE, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

function readCachedRecipe(cacheKey: string): GenerateAiRecipeResult | null {
  hydrateRecipeCacheFromStorage();
  const entry = memoryRecipeCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.savedAt >= RECIPE_CACHE_TTL_MS) {
    memoryRecipeCache.delete(cacheKey);
    return null;
  }
  return {
    recipe: { ...entry.recipe },
    model: entry.model,
    skillName: entry.skillName,
    fromCache: true,
    elapsedMs: 0
  };
}

function writeCachedRecipe(cacheKey: string, res: GenerateAiRecipeResult): void {
  hydrateRecipeCacheFromStorage();
  memoryRecipeCache.set(cacheKey, {
    key: cacheKey,
    savedAt: Date.now(),
    recipe: { ...res.recipe },
    model: res.model,
    skillName: res.skillName
  });
  persistRecipeCacheToStorage();
}

function markModelCooldown(model: string): void {
  failedModelCooldowns.set(model, Date.now() + MODEL_COOLDOWN_MS);
}

function isModelCoolingDown(model: string): boolean {
  const until = failedModelCooldowns.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    failedModelCooldowns.delete(model);
    return false;
  }
  return true;
}

function isFallbackableError(status: number, msg: string): boolean {
  if (status === 404 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return /no longer available|not found|deprecated|not supported|high demand|overloaded|unavailable|try again|resource exhausted|rate limit|quota/i.test(
    msg
  );
}

/**
 * 모든 모바일/PWA 브라우저에서 안전하게 동작하는 타임아웃 fetch 헬퍼
 */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * JSON 단건 레시피 생성에 불필요하거나 충돌하는 섹션(2개 레시피 동시 출력 지시, 마크다운 출력 포맷,
 * 반대 추출 모드의 미사용 장비 설명)을 슬림화하여 입력 토큰과 추론 지연을 절반 이하로 단축합니다.
 * (입맛 취향, 현재 모드의 장비·그라인더 캘리브레이션, 원두 케미스트리 매트릭스, 저장된 추출 후기는 100% 보존)
 */
function sanitizeSkillForJsonMode(rawSkill: string, mode: BrewMode): string {
  const trimmed = rawSkill.trim();
  // Remove YAML frontmatter
  let body = trimmed.replace(/^---[\s\S]*?---\s*/, '');
  // Remove "## 3. Routing, Defaults & Feedback Persistence" ("Always output BOTH..." rule conflicts with single JSON output)
  body = body.replace(
    /##\s*3\.\s*Routing,\s*Defaults[\s\S]*?(?=##\s*4\.|##\s*Dialed-In Tasting Notes|$)/i,
    ''
  );
  // Remove "## 4. Required Output Formats" section up to "## Dialed-In Tasting Notes" (preserve tasting notes!)
  body = body.replace(
    /##\s*4\.\s*Required Output Formats[\s\S]*?(?=##\s*Dialed-In Tasting Notes|$)/i,
    ''
  );
  // Prune opposite brew mode equipment blocks to reduce prompt tokens while preserving active mode & grinders
  if (mode === 'drip') {
    body = body.replace(/###\s*Espresso Machines[\s\S]*?(?=###\s*Grinders|##\s*2\.)/i, '');
    body = body.replace(/[ \t]*\*\s*\*\*Espresso Beverage Ratios[\s\S]*?(?=\n##\s|$)/i, '');
  } else {
    body = body.replace(/###\s*Drippers\s*&\s*Brewers[\s\S]*?(?=###\s*Espresso Machines|###\s*Grinders|##\s*2\.)/i, '');
    body = body.replace(/[ \t]*\*\s*\*\*Iced Pour-Over \(Flash Brew\)[^\n]*\n?/i, '');
  }
  // Remove internal Gemini Gem tool instructions (system:skill-updater) that don't apply in REST API
  body = body.replace(/immediately expand `system:skill-updater`[^\n]*/gi, '');
  return body.replace(/\n{3,}/g, '\n\n').trim();
}

export interface GenerateAiRecipeInput {
  bean?: Bean;
  mode: BrewMode;
  dripper: DripperDef;
  pourMethod: PourMethodId;
  machine: EspressoMachine;
  grinder: Grinder;
  doseG: number;
  isIced: boolean;
  isCampingMode?: boolean;
  baseRecipe: Recipe;
  recentLogs?: BrewLog[];
  styleHint?: string;
}

export interface GenerateAiRecipeResult {
  recipe: Recipe;
  model: string;
  skillName?: string;
  fromCache?: boolean;
  elapsedMs?: number;
}

export interface GenerateAiRecipeOptions {
  forceRefresh?: boolean;
}

function buildRecipeCacheKey(input: GenerateAiRecipeInput, cleanSkillText: string): string {
  const { bean, mode, dripper, pourMethod, machine, grinder, doseG, isIced, isCampingMode, baseRecipe, recentLogs, styleHint } =
    input;
  const ctxKey = buildLiveContextKey({
    beanId: bean?.id,
    mode,
    dripperId: dripper.id,
    pourMethod,
    machineId: machine.id,
    grinderId: grinder.id,
    doseG,
    isIced
  });
  const beanLogsSig = (recentLogs || [])
    .filter((l) => (bean ? l.beanId === bean.id || l.beanName === bean.name : false))
    .slice(0, 3)
    .map((l) => `${l.id}:${l.grinderSetting}:${l.tempC}:${l.tasteFeedback}:${l.notes || ''}`)
    .join('|');
  const metaSig = [
    bean?.name || '',
    bean?.roastLevel || '',
    bean?.process || '',
    bean?.roastDate || '',
    bean?.nextDialInNote || '',
    (bean?.flavorNotes || []).join(','),
    isCampingMode ? 'camp' : 'home',
    baseRecipe.id,
    baseRecipe.dripTier || baseRecipe.espTier || '',
    (styleHint || '').trim(),
    beanLogsSig,
    cleanSkillText
  ].join('||');
  return `rcp_${ctxKey}_${fastHash(metaSig)}`;
}

export function getCachedRealtimeAiRecipe(input: GenerateAiRecipeInput): GenerateAiRecipeResult | null {
  const skill = getBaristaSkillConfig();
  const cleanSkillText = skill.enabled ? sanitizeSkillForJsonMode(skill.content, input.mode) : '';
  const cacheKey = buildRecipeCacheKey(input, cleanSkillText);
  return readCachedRecipe(cacheKey);
}

export function prefetchRealtimeAiRecipe(input: GenerateAiRecipeInput, apiKeyOverride?: string): void {
  const cleanKey = (apiKeyOverride ?? getSavedGeminiApiKey()).trim();
  if (!cleanKey) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (getCachedRealtimeAiRecipe(input)) return;
  void generateRealtimeAiRecipe(input, cleanKey, { forceRefresh: false }).catch(() => {
    // Background prefetch failures are silent; explicit Step 04 generation will surface errors if needed
  });
}

function buildModelOrder(preferred: string, candidatePool: string[]): string[] {
  const explicitPreferred = preferred && preferred !== 'auto' ? [preferred] : [];
  const base = Array.from(
    new Set([
      ...explicitPreferred,
      ...FAST_RECIPE_MODELS,
      ...candidatePool
    ])
  ).filter(Boolean);

  const healthy = base.filter((m) => !isModelCoolingDown(m));
  const cooling = base.filter((m) => isModelCoolingDown(m));
  return [...healthy, ...cooling].slice(0, 5);
}

export async function generateRealtimeAiRecipe(
  input: GenerateAiRecipeInput,
  apiKeyOverride?: string,
  options?: GenerateAiRecipeOptions
): Promise<GenerateAiRecipeResult> {
  const cleanKey = (apiKeyOverride ?? getSavedGeminiApiKey()).trim();
  if (!cleanKey) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. 설정 탭에서 무료 API 키를 먼저 등록해 주세요.');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('오프라인 상태입니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
  }

  const skill = getBaristaSkillConfig();
  const cleanSkillText = skill.enabled ? sanitizeSkillForJsonMode(skill.content, input.mode) : '';
  const cacheKey = buildRecipeCacheKey(input, cleanSkillText);

  if (!options?.forceRefresh) {
    const cached = readCachedRecipe(cacheKey);
    if (cached) {
      return cached;
    }
    const existingFlight = inFlightRequests.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }
  }

  const taskPromise = executeRealtimeAiRecipeRequest(input, cleanKey, skill, cleanSkillText, cacheKey);
  inFlightRequests.set(cacheKey, taskPromise);
  try {
    return await taskPromise;
  } finally {
    if (inFlightRequests.get(cacheKey) === taskPromise) {
      inFlightRequests.delete(cacheKey);
    }
  }
}

async function executeRealtimeAiRecipeRequest(
  input: GenerateAiRecipeInput,
  cleanKey: string,
  skill: { enabled: boolean; name: string },
  cleanSkillText: string,
  cacheKey: string
): Promise<GenerateAiRecipeResult> {
  const startedAt = Date.now();
  // 사전 /v1beta/models 조회로 블로킹하지 않고 캐시 또는 초고속 기본 모델 풀로 즉시 요청 시작
  const candidatePool = getFastCachedOrFallbackModels(cleanKey);
  const preferred = getSavedGeminiModel();
  let models = buildModelOrder(preferred, candidatePool);

  const {
    bean,
    mode,
    dripper,
    pourMethod,
    machine,
    grinder,
    doseG,
    isIced,
    isCampingMode,
    baseRecipe,
    recentLogs,
    styleHint
  } = input;
  const isDrip = mode === 'drip';
  const tempRec = computeRecommendedTempC(bean, mode, baseRecipe, isDrip ? null : machine);
  const grindSpec = getRecipeGrindSpec(grinder, baseRecipe, isDrip ? null : machine, bean, doseG);
  const freshness = bean ? beanFreshness(bean) : null;
  const dec = grinder.stepSize < 1 ? 1 : 0;

  const beanDesc = bean
    ? [
        `원두명: ${bean.name}`,
        `로스터리: ${bean.roastery || '미상'}`,
        `원산지: ${bean.origin || '미상'}`,
        `가공방식: ${bean.process || '미상'}`,
        `배전도: ${bean.roastLevel || '중배전'}`,
        `로스팅 일자 / 숙성상태: ${bean.roastDate || '미입력'} (${freshness?.label || '미상'})`,
        `컵노트/맛: ${bean.flavorNotes?.length ? bean.flavorNotes.join(', ') : '미상'}`,
        bean.nextDialInNote ? `최근 맛 피드백 세팅 메모: ${bean.nextDialInNote}` : ''
      ]
        .filter(Boolean)
        .join('\n')
    : '원두 정보 미지정 (스페셜티 중배전 기준)';

  const equipDesc = isDrip
    ? [
        `추출 방식: 핸드드립 (${isIced ? 'ICE 급랭 - 얼음 + 뜨거운 물 분할' : 'HOT'})`,
        `환경: ${isCampingMode ? '캠핑 모드 (야외 환경 열손실 고려)' : '홈 카페'}`,
        `드리퍼: ${dripper.name} (${dripper.desc})`,
        `푸어 도구: ${pourMethod === 'simpledrip' ? 'TIMEMORE SimpleDrip (13홀 샤워 어시스트)' : '드립포트 (구스넥 케틀)'}`,
        `원두 도징량: ${doseG}g`,
        `현재 선택된 베이스 스타일: ${baseRecipe.title}${
          baseRecipe.dripTier === 'championship' ? ' (WBrC 챔피언십 기법 성향 반영)' : ''
        }`,
        styleHint ? `추가 요청 성향: ${styleHint}` : '추가 요청 성향: 커스텀 스킬의 기본 입맛 취향(산미 억제·단맛과 묵직한 바디) 최우선 적용'
      ].join('\n')
    : [
        `추출 방식: 에스프레소 (${isIced ? 'ICE' : 'HOT'})`,
        `환경: ${isCampingMode ? '캠핑 모드 (야외 이중 예열 권장)' : '홈 카페'}`,
        `에스프레소 머신: ${machine.name} (${machine.portafilterMm}mm 바스켓, ${machine.pressureBar}bar, ${machine.subtitle})`,
        `원두 도징량: ${doseG}g`,
        `현재 선택된 베이스 메뉴: ${baseRecipe.title}${baseRecipe.bypassWaterMl ? ` (기존 가수량 ${baseRecipe.bypassWaterMl}ml)` : ''}`,
        styleHint ? `추가 요청 성향: ${styleHint}` : '추가 요청 성향: 커스텀 스킬의 기본 입맛 취향 최우선 적용'
      ].join('\n');

  const grinderDesc = [
    `그라인더: ${grinder.name} (${grinder.burr}, 단위: ${grinder.unit}, 최소조절: ${grinder.stepSize})`,
    `앱 계산 참고 구간: ${formatGrinderVal(grinder, grindSpec.min)} ~ ${formatGrinderVal(grinder, grindSpec.max)} (커스텀 스킬에 이 그라인더의 전용 캘리브레이션 수치가 있으면 스킬 수치를 최우선으로 따르세요)`,
    `앱 계산 참고 수온: ${tempRec.tempC}°C (${tempRec.reason})`
  ].join('\n');

  const beanLogs = (recentLogs || [])
    .filter((l) => (bean ? l.beanId === bean.id || l.beanName === bean.name : false))
    .slice(0, 3);
  const logsDesc =
    beanLogs.length > 0
      ? beanLogs
          .map(
            (l) =>
              `- [${l.brewedAt.slice(0, 10)}] ${l.equipmentName} + ${l.grinderName} ${l.grinderSetting}, ${l.doseG}g → ${l.yieldG}g, ${l.tempC}°C, ${l.totalTimeSec}초, 피드백: ${l.tasteFeedback}${l.notes ? ` (${l.notes})` : ''}`
          )
          .join('\n')
      : '';

  const skillGuideBlock = cleanSkillText
    ? [
        '[적용할 커스텀 바리스타 스킬 지침]',
        cleanSkillText,
        '',
        '[중요 적용 규칙]',
        '- 위 바리스타 스킬의 입맛 취향, 장비/그라인더 캘리브레이션, 원두 케미스트리 매트릭스, 드리퍼/머신 보정, 저장된 추출 후기(Dialed-In Tasting Notes)를 최우선으로 반영하세요.',
        '- 저장된 추출 후기가 현재 원두와 일치하면 해당 수치를 우선 반영하고 title 또는 summary에 "(후기 반영)"을 표기하세요.',
        '- 출력은 마크다운이 아니라 오직 순수 JSON 객체 1개만 반환하세요.'
      ].join('\n')
    : '당신은 세계 바리스타 챔피언십(WBC/WBrC) 수준의 한국 스페셜티 커피 추출 코치입니다. 아래 조건에 맞춘 실시간 추출 레시피를 순수 JSON 객체 1개로만 출력하세요.';

  const equipDoseGuide = computeEquipmentDoseGuide({
    mode,
    dripperId: dripper.id,
    dripperName: dripper.name,
    pourMethod,
    machine: isDrip ? null : machine,
    bean,
    currentDoseG: doseG
  });

  const jsonShapeHint = isDrip
    ? `{
  "title": "한국어 레시피 제목",
  "summary": "수온·분쇄도·추출 전략 근거 2문장",
  "tempC": 91,
  "ratio": 15.0,
  "recommendedDoseG": ${equipDoseGuide.recommendedG},
  "doseAdvice": "현재 원두·드리퍼 조합에서 가장 맛있는 최적 원두량과 이유 1문장",
  "recommendedGrindVal": ${grindSpec.start},
  "grindAdvice": "그라인더·도징량·원두 밀도 고려 분쇄도 한 줄 조언",
  "steps": [
    { "label": "1차 뜸 들이기", "durationSec": 45, "waterMl": ${Math.round(doseG * 2.5)}, "tip": "구체적 물줄기·동선 팁" }
  ],
  "baristaTips": ["핵심 팁 1", "핵심 팁 2"],
  "troubleshootBitter": "쓰거나 떫을 때 한 가지 변수 조정 수치",
  "troubleshootSour": "산미가 튀거나 밍밍할 때 한 가지 변수 조정 수치"
}`
    : `{
  "title": "한국어 에스프레소 레시피 제목",
  "summary": "수온·분쇄도·압력 전략 근거 2문장",
  "tempC": 92,
  "ratio": 2.0,
  "recommendedDoseG": ${equipDoseGuide.recommendedG},
  "doseAdvice": "현재 원두 배전도·바스켓 규격에서 가장 맛있는 최적 도징량과 이유 1문장",
  "recommendedGrindVal": ${grindSpec.start},
  "grindAdvice": "그라인더·바스켓·배전도 고려 분쇄도 한 줄 조언",
  "targetMinSec": 26,
  "targetMaxSec": 32,
  "pressureNote": "예열·프리인퓨전·압력 요약",
  "bypassWaterMl": 0,
  "waterOrder": "none",
  "phases": [
    { "label": "프리인퓨전", "startSec": 0, "endSec": 7, "pressure": "저압" },
    { "label": "본 추출", "startSec": 7, "endSec": 30, "pressure": "${machine.pressureBar} bar" }
  ],
  "baristaTips": ["핵심 팁 1", "핵심 팁 2"],
  "troubleshootBitter": "쓰거나 떫을 때 한 가지 변수 조정 수치",
  "troubleshootSour": "산미가 튀거나 밍밍할 때 한 가지 변수 조정 수치"
}`;

  const combinedPrompt = [
    skillGuideBlock,
    '',
    '=== 현재 추출 조건 ===',
    '[원두 정보]',
    beanDesc,
    '',
    '[원두량 및 추출 장비]',
    equipDesc,
    '',
    '[그라인더]',
    grinderDesc,
    logsDesc ? `\n[앱에 기록된 이 원두의 최근 추출 로그]\n${logsDesc}` : '',
    '',
    '=== JSON 출력 규칙 ===',
    isDrip
      ? `- steps는 3~5단계 배열이며 모든 단계의 waterMl 합계가 현재 원두량(${doseG}g) 기준 ${isIced ? '뜨거운 추출수(총 물량의 약 60%)' : '총 물량(doseG * ratio)'}와 정확히 일치해야 합니다.`
      : '- 롱블랙("water_first"), 아메리카노("shot_first"), 라떼("milk_after")는 스킬의 음용 비율을 현재 도징량에 맞춰 bypassWaterMl에 넣고, 스트레이트 샷이면 0과 "none"으로 출력하세요.',
    `- recommendedDoseG(숫자)와 doseAdvice(한국어 1문장)에는 이 원두(배전도·디카페인·숙성도)와 선택 장비(${isDrip ? `${dripper.name}${pourMethod === 'simpledrip' ? ' + 심플드립 250ml 수조' : ''}` : `${machine.name} ${machine.portafilterMm}mm 바스켓`}) 조합에서 가장 맛있게 추출되는 최적 원두량과 물리적·추출적 이유를 안내하세요.${!isDrip && machine.portafilterMm <= 51 ? ' (팝앤프레스 51mm 바스켓은 반드시 14~16g 범위로만 제안하고 절대 18g을 제안하지 마세요.)' : ''}`,
    '- recommendedGrindVal과 recommendedDoseG는 반드시 숫자만 반환하세요.',
    '- 아래 JSON 구조를 정확히 따르고 코드블록이나 설명 없이 JSON 객체만 출력하세요:',
    jsonShapeHint
  ]
    .filter(Boolean)
    .join('\n');

  // 만약 responseMimeType 또는 thinkingConfig를 지원하지 않는 모델용 최소 폴백 바디
  const plainFallbackBody = {
    contents: [{ parts: [{ text: combinedPrompt }] }],
    generationConfig: {
      maxOutputTokens: 4096
    }
  };

  const attemptErrors: string[] = [];
  let refreshedModelsOnce = false;

  for (let mIdx = 0; mIdx < models.length; mIdx += 1) {
    const model = models[mIdx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
    const thinkingConfig = getOptimalThinkingConfig(model);
    const structuredBody = {
      contents: [{ parts: [{ text: combinedPrompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: 4096,
        ...(thinkingConfig ? { thinkingConfig } : {})
      }
    };

    for (const bodyVariant of [structuredBody, plainFallbackBody]) {
      try {
        const resp = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyVariant)
          },
          PER_ATTEMPT_TIMEOUT_MS
        );

        if (!resp.ok) {
          const errJson = await resp.json().catch(() => null);
          const msg = String(errJson?.error?.message || `HTTP ${resp.status}`);
          if (resp.status === 401 || resp.status === 403 || /API key not valid|API_KEY_INVALID/i.test(msg)) {
            throw new Error(`Gemini API 인증 오류: ${msg}`);
          }
          if (
            resp.status === 400 &&
            bodyVariant === structuredBody &&
            /responseMimeType|JSON|schema|thinking|Invalid value|Unknown name/i.test(msg)
          ) {
            continue; // 같은 모델로 plainFallbackBody 재시도
          }
          attemptErrors.push(`${model}: ${msg}`);
          if (isFallbackableError(resp.status, msg)) {
            markModelCooldown(model);
            // 모든 기본 모델이 404일 경우에만 1회 실시간 모델 목록 조회 보강
            if (resp.status === 404 && !refreshedModelsOnce && mIdx === models.length - 1) {
              refreshedModelsOnce = true;
              const { models: freshModels, authError } = await discoverCandidateModels(cleanKey);
              if (authError) {
                throw new Error(`Gemini API 인증 오류: ${authError}`);
              }
              for (const fm of freshModels) {
                if (!models.includes(fm) && models.length < 8) {
                  models = [...models, fm];
                }
              }
            }
            break; // 다음 모델로 우회
          }
          break;
        }

        const json = await resp.json();
        const rawText = extractGeminiResponseText(json);
        if (!rawText) {
          markModelCooldown(model);
          attemptErrors.push(`${model}: 빈 응답`);
          break;
        }

        let data: Record<string, unknown>;
        try {
          data = JSON.parse(rawText);
        } catch {
          const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
          const m = cleaned.match(/\{[\s\S]*\}/);
          if (!m) {
            attemptErrors.push(`${model}: JSON 파싱 실패`);
            break;
          }
          data = JSON.parse(m[0]);
        }

        const safeTemp = Math.max(
          isDrip ? 84 : 87,
          Math.min(96, Math.round(Number(data.tempC) || tempRec.tempC))
        );
        const safeRatio = isDrip
          ? Math.max(10.5, Math.min(18.5, Number((Number(data.ratio) || baseRecipe.ratio || 15.0).toFixed(1))))
          : Math.max(1.2, Math.min(3.8, Number((Number(data.ratio) || baseRecipe.ratio || 2.0).toFixed(1))));

        const rawGrind = Number(data.recommendedGrindVal);
        const safeGrind =
          !Number.isNaN(rawGrind) && rawGrind > 0 && rawGrind <= 250
            ? Number(rawGrind.toFixed(dec))
            : grindSpec.start;

        const rawRecDose = Number(data.recommendedDoseG);
        let safeRecommendedDoseG = equipDoseGuide.recommendedG;
        if (!Number.isNaN(rawRecDose) && rawRecDose > 0) {
          const snapped = +(Math.round(rawRecDose * 2) / 2).toFixed(1);
          if (!isDrip && machine.portafilterMm <= 51) {
            safeRecommendedDoseG = snapped >= 13.5 && snapped <= 16.5 ? Math.max(14, Math.min(16, snapped)) : 15;
          } else if (!isDrip) {
            safeRecommendedDoseG = snapped >= 14 && snapped <= 23 ? snapped : equipDoseGuide.recommendedG;
          } else if (pourMethod === 'simpledrip') {
            safeRecommendedDoseG = snapped >= 12 && snapped <= 16.5 ? Math.round(snapped) : 15;
          } else {
            safeRecommendedDoseG = snapped >= 11 && snapped <= 34 ? Math.round(snapped) : equipDoseGuide.recommendedG;
          }
        }
        const safeDoseAdvice = String(data.doseAdvice || '').trim() || equipDoseGuide.reason;

        const contextKey = buildLiveContextKey({
          beanId: bean?.id,
          mode,
          dripperId: dripper.id,
          pourMethod,
          machineId: machine.id,
          grinderId: grinder.id,
          doseG,
          isIced
        });

        const baristaTips = Array.isArray(data.baristaTips)
          ? data.baristaTips.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 4)
          : [];

        let steps: DripStep[] | undefined;
        if (isDrip) {
          const rawSteps = Array.isArray(data.steps) ? (data.steps as Array<Record<string, unknown>>) : [];
          const validSteps = rawSteps
            .map((st, idx) => ({
              label: String(st.label || `${idx + 1}단계`).trim(),
              durationSec: Math.max(15, Math.min(150, Math.round(Number(st.durationSec) || 40))),
              waterMl: Math.max(0, Math.round(Number(st.waterMl) || 0)),
              tip: String(st.tip || '일정한 물줄기로 천천히 주수하세요.').trim()
            }))
            .filter((st) => st.label.length > 0);

          const sumWater = validSteps.reduce((acc, st) => acc + st.waterMl, 0);
          if (validSteps.length >= 2 && sumWater > 0) {
            steps = validSteps.map((st) => ({
              label: st.label,
              durationSec: st.durationSec,
              waterRatio: Number((st.waterMl / sumWater).toFixed(4)),
              tip: st.tip
            }));
          } else {
            steps = baseRecipe.steps;
          }
        }

        let phases: EspressoPhase[] | undefined;
        if (!isDrip) {
          const rawPhases = Array.isArray(data.phases) ? (data.phases as Array<Record<string, unknown>>) : [];
          const validPhases = rawPhases
            .map((p, idx) => ({
              label: String(p.label || `구간 ${idx + 1}`).trim(),
              startSec: Math.max(0, Math.round(Number(p.startSec) || 0)),
              endSec: Math.max(5, Math.round(Number(p.endSec) || 30)),
              pressure: String(p.pressure || `${machine.pressureBar} bar`).trim()
            }))
            .filter((p) => p.endSec > p.startSec);
          phases = validPhases.length > 0 ? validPhases : baseRecipe.phases;
        }

        const rawWaterOrder = String(data.waterOrder || baseRecipe.waterOrder || 'none');
        const safeWaterOrder: Recipe['waterOrder'] =
          rawWaterOrder === 'water_first' || rawWaterOrder === 'shot_first' || rawWaterOrder === 'milk_after'
            ? rawWaterOrder
            : 'none';

        const aiRecipe: Recipe = {
          id: `ai_live_${Date.now()}`,
          title: String(data.title || `${bean?.name || '맞춤'} ${doseG}g AI 레시피`).trim(),
          category: mode,
          dripTier: isDrip ? baseRecipe.dripTier || 'official' : undefined,
          espTier: !isDrip ? baseRecipe.espTier || 'classic' : undefined,
          brewer: isDrip ? dripper.id : 'espresso',
          pourMethod: isDrip ? pourMethod : undefined,
          grindZone: baseRecipe.grindZone || (isDrip ? 'drip_med' : 'esp_std'),
          doseG,
          ratio: safeRatio,
          tempC: safeTemp,
          targetMinSec: !isDrip ? Math.max(12, Math.min(45, Math.round(Number(data.targetMinSec) || 25))) : undefined,
          targetMaxSec: !isDrip ? Math.max(18, Math.min(60, Math.round(Number(data.targetMaxSec) || 32))) : undefined,
          pressureNote: !isDrip
            ? String(data.pressureNote || `${machine.pressureBar} bar 맞춤 프로파일`).trim()
            : undefined,
          bypassWaterMl: !isDrip ? Math.max(0, Math.round(Number(data.bypassWaterMl) || 0)) : 0,
          waterOrder: !isDrip ? safeWaterOrder : 'none',
          grindNote: String(data.grindAdvice || `${grinder.name} ${formatGrinderVal(grinder, safeGrind)} 추천`).trim(),
          desc: String(data.summary || '커스텀 바리스타 스킬 기준으로 실시간 생성된 맞춤 레시피입니다.').trim(),
          isCustom: true,
          isAiGenerated: true,
          aiModel: model,
          aiSkillName: skill.enabled ? skill.name : undefined,
          aiSummary: String(data.summary || '').trim(),
          aiBaristaTips: baristaTips,
          aiTroubleshootBitter: String(data.troubleshootBitter || '').trim() || undefined,
          aiTroubleshootSour: String(data.troubleshootSour || '').trim() || undefined,
          aiRecommendedGrindVal: safeGrind,
          aiGrindAdvice: String(data.grindAdvice || '').trim(),
          aiRecommendedDoseG: safeRecommendedDoseG,
          aiDoseAdvice: safeDoseAdvice,
          aiContextKey: contextKey,
          steps,
          phases
        };

        failedModelCooldowns.delete(model);
        const result: GenerateAiRecipeResult = {
          recipe: aiRecipe,
          model,
          skillName: skill.enabled ? skill.name : undefined,
          fromCache: false,
          elapsedMs: Date.now() - startedAt
        };
        writeCachedRecipe(cacheKey, result);
        return result;
      } catch (e) {
        if (e instanceof Error && e.message.startsWith('Gemini API 인증 오류:')) {
          throw e;
        }
        markModelCooldown(model);
        const isAbort = e instanceof DOMException && e.name === 'AbortError';
        const reason = isAbort ? '응답 시간 초과(15초)' : e instanceof Error ? e.message : '네트워크 오류';
        attemptErrors.push(`${model}: ${reason}`);
        break; // 다음 모델로 우회
      }
    }
  }

  const uniqueSummary = attemptErrors.slice(0, 3).join(' / ');
  const allNetworkFail = attemptErrors.length > 0 && attemptErrors.every((x) => /failed to fetch|network|시간 초과/i.test(x));
  if (allNetworkFail) {
    throw new Error(
      `Gemini 서버 연결에 실패했습니다 (${uniqueSummary}). Wi-Fi/모바일 데이터·VPN/광고차단 앱 설정을 확인하거나 설정 탭에서 다른 모델(예: gemini-3.5-flash-lite)을 선택해 다시 시도해 주세요.`
    );
  }
  throw new Error(`Gemini API 오류: ${uniqueSummary || '사용 가능한 모델 응답을 받지 못했습니다.'}`);
}
