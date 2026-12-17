import type { ParsedBeanInfo } from './beanParser';

const GEMINI_KEY_STORAGE = 'brewnote_gemini_api_key_v1';
const GEMINI_MODEL_STORAGE = 'brewnote_gemini_model_v1';
const AUTO_AI_RECIPE_STORAGE = 'brewnote_auto_ai_recipe_v1';
export const FALLBACK_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-4-neon',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite'
];

export function getAutoAiRecipeEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_AI_RECIPE_STORAGE) !== 'false';
  } catch {
    return true;
  }
}

export function saveAutoAiRecipeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_AI_RECIPE_STORAGE, String(enabled));
  } catch {
    // Ignore storage quota errors
  }
}

let cachedDiscoveredModels: { keyHash: string; models: string[] } | null = null;

export function getSavedGeminiApiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const clean = key.trim();
    cachedDiscoveredModels = null;
    if (!clean) {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedGeminiModel(): string {
  try {
    return (localStorage.getItem(GEMINI_MODEL_STORAGE) || 'auto').trim() || 'auto';
  } catch {
    return 'auto';
  }
}

export function saveGeminiModel(model: string): void {
  try {
    const clean = model.trim() || 'auto';
    localStorage.setItem(GEMINI_MODEL_STORAGE, clean);
  } catch {
    // Ignore storage quota errors
  }
}

function scoreGeminiModel(modelId: string): number {
  const id = modelId.toLowerCase();
  if (
    !id.startsWith('gemini-') ||
    /embedding|imagen|veo|tts|audio|live|aqa|bison|gecko|learnlm|robotics|computer-use|nano|gemma|argon|^gemini-(?:1\.|2\.0|2\.5)/.test(
      id
    )
  ) {
    return -1;
  }
  const verMatch = id.match(/^gemini-(\d+(?:\.\d+)?)/);
  const ver = verMatch ? parseFloat(verMatch[1]) : id.includes('latest') ? 3.8 : 1;
  let score = ver * 100;
  if (id.includes('hydrogen')) score += 65;
  else if (id === 'gemini-3.5-flash-lite') score += 58;
  else if (id.includes('flash') && !id.includes('lite')) score += 50;
  else if (id.includes('neon')) score += 45;
  else if (id.includes('flash-lite')) score += 38;
  else if (id.includes('carbon') || id.includes('pro')) score += 25;
  if (id.includes('exp') || id.includes('preview') || id.includes('thinking')) score -= 8;
  if (/-\d{3,}$/.test(id)) score -= 5;
  return score;
}

export async function discoverCandidateModels(cleanKey: string): Promise<{ models: string[]; authError?: string }> {
  const keyHash = cleanKey.slice(0, 8) + ':' + cleanKey.slice(-4);
  if (cachedDiscoveredModels && cachedDiscoveredModels.keyHash === keyHash && cachedDiscoveredModels.models.length > 0) {
    return { models: cachedDiscoveredModels.models };
  }

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(cleanKey)}`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!resp.ok) {
      const errJson = await resp.json().catch(() => null);
      const msg = errJson?.error?.message || `HTTP ${resp.status}`;
      if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
        return { models: [], authError: msg };
      }
      return { models: FALLBACK_GEMINI_MODELS };
    }
    const json = await resp.json();
    const list: Array<{ name?: string; supportedGenerationMethods?: string[] }> = Array.isArray(json?.models)
      ? json.models
      : [];

    const ranked = list
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .map((id) => ({ id, score: scoreGeminiModel(id) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.id);

    const merged = Array.from(new Set([...ranked, ...FALLBACK_GEMINI_MODELS]));
    if (ranked.length > 0) {
      cachedDiscoveredModels = { keyHash, models: merged };
    }
    return { models: merged };
  } catch {
    return { models: FALLBACK_GEMINI_MODELS };
  }
}

async function compressImageToBase64(file: File, maxDim = 1400, quality = 0.85): Promise<{ mimeType: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('지원하지 않는 이미지 형식입니다.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('이미지 변환 컨텍스트를 생성하지 못했습니다.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ mimeType: 'image/jpeg', data: base64 });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const VALID_PROCESSES = ['워시드', '내추럴', '허니', '애너로빅', '디카페인'] as const;
const VALID_ROAST_LEVELS = ['약배전', '중약배전', '중배전', '중강배전', '강배전'] as const;

function normalizeProcess(raw: string | undefined): string {
  const s = String(raw || '').trim();
  if ((VALID_PROCESSES as readonly string[]).includes(s)) return s;
  if (/디카페인|decaf/i.test(s)) return '디카페인';
  if (/애너로빅|무산소|카보닉|anaerobic|carbonic|co-?ferment/i.test(s)) return '애너로빅';
  if (/허니|펄프드|honey|pulped/i.test(s)) return '허니';
  if (/내추럴|네추럴|natural/i.test(s)) return '내추럴';
  if (/워시드|워쉬드|washed/i.test(s)) return '워시드';
  return '';
}

function normalizeRoastLevel(raw: string | undefined): string {
  const s = String(raw || '').trim();
  if ((VALID_ROAST_LEVELS as readonly string[]).includes(s)) return s;
  if (/중강|미디엄\s*다크|medium[\s-]*dark/i.test(s)) return '중강배전';
  if (/중약|미디엄\s*라이트|medium[\s-]*light/i.test(s)) return '중약배전';
  if (/약배전|라이트|light|필터/i.test(s)) return '약배전';
  if (/강배전|다크|dark|프렌치/i.test(s)) return '강배전';
  if (/중배전|미디엄|medium/i.test(s)) return '중배전';
  return '';
}

function isFallbackableGeminiError(status: number, msg: string): boolean {
  if (status === 404 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return /no longer available|not found|deprecated|not supported|high demand|overloaded|unavailable|try again|resource exhausted|rate limit|quota/i.test(
    msg
  );
}

export async function testGeminiApiKey(
  apiKey: string,
  preferredModel = 'auto'
): Promise<{ ok: boolean; model?: string; skippedBusy?: string[]; availableModels?: string[]; error?: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return { ok: false, error: 'API 키를 입력해 주세요.' };

  const { models, authError } = await discoverCandidateModels(cleanKey);
  if (authError) {
    return { ok: false, error: authError };
  }
  if (models.length === 0) {
    return { ok: false, error: '사용 가능한 Gemini 모델을 찾지 못했습니다.' };
  }

  const testOrder =
    preferredModel && preferredModel !== 'auto'
      ? Array.from(new Set([preferredModel, ...models]))
      : models;

  const skippedBusy: string[] = [];
  let lastMsg = '사용 가능한 Gemini 모델을 확인하지 못했습니다.';

  for (const model of testOrder.slice(0, 8)) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'ping' }] }],
            generationConfig: { maxOutputTokens: 4 }
          }),
          signal: AbortSignal.timeout(10000)
        }
      );
      if (resp.ok) {
        return { ok: true, model, skippedBusy, availableModels: models };
      }
      const errJson = await resp.json().catch(() => null);
      const msg = String(errJson?.error?.message || `HTTP ${resp.status}`);
      lastMsg = msg;
      if (isFallbackableGeminiError(resp.status, msg)) {
        if (resp.status === 503 || /high demand|overloaded|unavailable/i.test(msg)) {
          skippedBusy.push(model);
        }
        continue;
      }
      return { ok: false, availableModels: models, error: msg };
    } catch (e) {
      lastMsg = e instanceof Error ? e.message : '네트워크 오류';
      continue;
    }
  }
  return {
    ok: false,
    skippedBusy,
    availableModels: models,
    error: skippedBusy.length
      ? `API 키는 유효하지만 현재 Google 서버가 일시적으로 혼잡합니다(${skippedBusy.join(', ')}). 아래 모델 목록에서 flash-lite 등 다른 모델을 고르거나 잠시 후 다시 시도해 주세요.`
      : lastMsg
  };
}

export interface GeminiBeanVisionResult {
  parsed: ParsedBeanInfo;
  model: string;
  aiSummary?: string;
}

export async function analyzeBeanImagesWithGemini(
  files: File[],
  apiKey: string,
  urlHint = ''
): Promise<GeminiBeanVisionResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. 설정 탭에서 무료 API 키를 먼저 등록해 주세요.');
  }
  if (!files || files.length === 0) {
    throw new Error('분석할 이미지를 1장 이상 선택해 주세요.');
  }

  const { models: discovered, authError } = await discoverCandidateModels(cleanKey);
  if (authError) {
    throw new Error(`Gemini API 인증 오류: ${authError}`);
  }
  const preferred = getSavedGeminiModel();
  const models =
    preferred && preferred !== 'auto'
      ? Array.from(new Set([preferred, ...discovered]))
      : discovered;

  const targetFiles = files.slice(0, 4);
  const inlineParts = await Promise.all(
    targetFiles.map(async (file) => {
      const { mimeType, data } = await compressImageToBase64(file);
      return {
        inline_data: {
          mime_type: mimeType,
          data
        }
      };
    })
  );

  const prompt = [
    '당신은 한국 스페셜티 커피 원두 정보 추출 전문가입니다.',
    '첨부된 이미지(네이버 스마트스토어/쇼핑몰 상품 상세 캡처 또는 원두 봉투 라벨 사진)를 꼼꼼히 읽고 아래 JSON 스키마로만 정확히 추출하세요.',
    urlHint ? `참고 URL: ${urlHint}` : '',
    '추출 규칙:',
    '1. name(원두명): [무료배송], [로스터리명], 용량(200g, 1kg), 할인 문구 등 수식어를 제외한 핵심 원두 이름만 깔끔하게 한국어로 작성하세요. (예: "커넥츠 블렌드", "에티오피아 예가체프 워시드")',
    '2. roastery(로스터리/제조사): 이미지의 제조사, 브랜드, 판매처, 로스터리 로고에서 정확한 한국어 로스터리 이름을 추출하세요. (예: "커넥츠커피", "프릳츠 커피")',
    '3. origin(원산지): 싱글 오리진 국가 또는 블렌드 구성 국가들을 한국어로 간결하게 적으세요. (예: "콜롬비아, 과테말라, 인도, 에티오피아" 또는 "에티오피아")',
    '4. process(가공방식): 이미지에 명시된 가공법을 반드시 다음 5개 중 가장 가까운 하나로 매핑하세요: "워시드", "내추럴", "허니", "애너로빅", "디카페인". 블렌드이거나 명시되지 않았다면 빈 문자열 ""을 반환하세요.',
    '5. roastLevel(배전도): 텍스트 표기뿐 아니라 배전도 그래프/단계 게이지(예: 5단계 중 4단계, Light~Dark 바)도 시각적으로 판독해 반드시 다음 5개 중 하나로 매핑하세요: "약배전", "중약배전", "중배전", "중강배전", "강배전". 확인 불가하면 빈 문자열 "".',
    '6. grams(용량): 상품의 대표 용량(숫자, g 단위, 예: 200, 250, 500, 1000). 확인 불가하면 0.',
    '7. flavorNotes(맛/컵노트): 이미지 속 Tasting Notes, Cup Notes, 맛 표현, 향미 그래프/아이콘에서 핵심 맛 키워드 2~6개를 짧은 한국어 명사 배열로 추출하세요. (예: ["건과일", "밀크초콜릿", "구운아몬드", "고소함"])',
    '8. summary(한 줄 요약): 이미지에서 확인된 핵심 특징을 한국어 1문장으로 짧게 요약하세요.'
  ]
    .filter(Boolean)
    .join('\n');

  const requestBody = {
    contents: [
      {
        parts: [{ text: prompt }, ...inlineParts]
      }
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          roastery: { type: 'STRING' },
          origin: { type: 'STRING' },
          process: { type: 'STRING' },
          roastLevel: { type: 'STRING' },
          grams: { type: 'INTEGER' },
          flavorNotes: {
            type: 'ARRAY',
            items: { type: 'STRING' }
          },
          summary: { type: 'STRING' }
        },
        required: ['name', 'roastery', 'origin', 'process', 'roastLevel', 'grams', 'flavorNotes', 'summary']
      }
    }
  };

  let lastError = 'Gemini API 호출에 실패했습니다.';

  for (const model of models.slice(0, 8)) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: AbortSignal.timeout(30000)
        }
      );

      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        const msg = String(errJson?.error?.message || `HTTP ${resp.status}`);
        lastError = msg;
        if (isFallbackableGeminiError(resp.status, msg)) {
          continue;
        }
        throw new Error(`Gemini API 오류: ${msg}`);
      }

      const json = await resp.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) {
        lastError = 'AI가 이미지에서 원두 정보를 추출하지 못했습니다.';
        continue;
      }

      let extracted: {
        name?: string;
        roastery?: string;
        origin?: string;
        process?: string;
        roastLevel?: string;
        grams?: number;
        flavorNotes?: string[];
        summary?: string;
      };
      try {
        extracted = JSON.parse(rawText);
      } catch {
        const m = rawText.match(/\{[\s\S]*\}/);
        if (!m) throw new Error('AI 응답 형식을 해석하지 못했습니다.');
        extracted = JSON.parse(m[0]);
      }

      const gramsVal =
        typeof extracted.grams === 'number' && extracted.grams >= 20 && extracted.grams <= 5000
          ? Math.round(extracted.grams)
          : '';

      const notes = Array.isArray(extracted.flavorNotes)
        ? extracted.flavorNotes
            .map((s) => String(s || '').replace(/^#/, '').trim())
            .filter((s) => s.length >= 1 && s.length <= 20)
            .slice(0, 6)
        : [];

      return {
        model,
        aiSummary: String(extracted.summary || '').trim(),
        parsed: {
          name: String(extracted.name || '').trim(),
          roastery: String(extracted.roastery || '').trim(),
          origin: String(extracted.origin || '').trim(),
          process: normalizeProcess(extracted.process),
          roastLevel: normalizeRoastLevel(extracted.roastLevel),
          grams: gramsVal,
          notes,
          sourceUrl: urlHint.trim()
        }
      };
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('Gemini API 오류:')) {
        throw e;
      }
      lastError = e instanceof Error ? e.message : '네트워크 오류';
      continue;
    }
  }

  throw new Error(`Gemini API 오류: ${lastError}`);
}
