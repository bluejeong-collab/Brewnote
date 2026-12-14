import type { ParsedBeanInfo } from './beanParser';

const GEMINI_KEY_STORAGE = 'brewnote_gemini_api_key_v1';
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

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
    if (!clean) {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    }
  } catch {
    // Ignore storage quota errors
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

export async function testGeminiApiKey(apiKey: string): Promise<{ ok: boolean; model?: string; error?: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return { ok: false, error: 'API 키를 입력해 주세요.' };

  for (const model of GEMINI_MODELS) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}?key=${encodeURIComponent(cleanKey)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (resp.ok) {
        return { ok: true, model };
      }
      if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
        const errJson = await resp.json().catch(() => null);
        return {
          ok: false,
          error: errJson?.error?.message || `API 키 인증 실패 (HTTP ${resp.status})`
        };
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : '네트워크 오류' };
    }
  }
  return { ok: false, error: '사용 가능한 Gemini 모델을 확인하지 못했습니다.' };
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

  for (const model of GEMINI_MODELS) {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(30000)
      }
    );

    if (!resp.ok) {
      const errJson = await resp.json().catch(() => null);
      const msg = errJson?.error?.message || `HTTP ${resp.status}`;
      lastError = msg;
      if (resp.status === 404) continue; // Try fallback model
      throw new Error(`Gemini API 오류: ${msg}`);
    }

    const json = await resp.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!rawText) {
      throw new Error('AI가 이미지에서 원두 정보를 추출하지 못했습니다.');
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
  }

  throw new Error(lastError);
}
