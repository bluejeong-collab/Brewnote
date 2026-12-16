import type {
  Bean,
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
  computeRecommendedTempC,
  formatGrinderVal,
  getRecipeGrindSpec
} from './brewCalc';
import { discoverCandidateModels, getSavedGeminiApiKey, getSavedGeminiModel } from './geminiVision';

function isFallbackableError(status: number, msg: string): boolean {
  if (status === 404 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return /no longer available|not found|deprecated|not supported|high demand|overloaded|unavailable|try again|resource exhausted|rate limit|quota/i.test(
    msg
  );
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
  baseRecipe: Recipe;
  styleHint?: string;
}

export interface GenerateAiRecipeResult {
  recipe: Recipe;
  model: string;
}

export async function generateRealtimeAiRecipe(
  input: GenerateAiRecipeInput,
  apiKeyOverride?: string
): Promise<GenerateAiRecipeResult> {
  const cleanKey = (apiKeyOverride ?? getSavedGeminiApiKey()).trim();
  if (!cleanKey) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. 설정 탭에서 무료 API 키를 먼저 등록해 주세요.');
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

  const { bean, mode, dripper, pourMethod, machine, grinder, doseG, isIced, baseRecipe, styleHint } = input;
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
        `숙성상태: ${freshness?.label || '미상'}`,
        `컵노트/맛: ${bean.flavorNotes?.length ? bean.flavorNotes.join(', ') : '미상'}`,
        bean.nextDialInNote ? `최근 맛 피드백 기록: ${bean.nextDialInNote}` : ''
      ]
        .filter(Boolean)
        .join('\n')
    : '원두 정보 미지정 (스페셜티 중약배전 기준)';

  const equipDesc = isDrip
    ? [
        `추출 방식: 핸드드립 (${isIced ? 'ICE 급랭 - 뜨거운 물 60% + 얼음 40%' : 'HOT'})`,
        `드리퍼: ${dripper.name} (${dripper.desc})`,
        `푸어 도구: ${pourMethod === 'simpledrip' ? 'TIMEMORE SimpleDrip (13홀 샤워 어시스트)' : '드립포트 (구스넥 케틀)'}`,
        `원두 도징량: ${doseG}g`,
        `참고 베이스 스타일: ${baseRecipe.title}`,
        styleHint ? `사용자 요청 성향: ${styleHint}` : ''
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `추출 방식: 에스프레소`,
        `에스프레소 머신: ${machine.name} (${machine.portafilterMm}mm 바스켓, ${machine.pressureBar}bar, ${machine.subtitle})`,
        `원두 도징량: ${doseG}g`,
        `참고 베이스 메뉴: ${baseRecipe.title}${baseRecipe.bypassWaterMl ? ` (기존 가수량 ${baseRecipe.bypassWaterMl}ml)` : ''}`,
        styleHint ? `사용자 요청 성향: ${styleHint}` : ''
      ]
        .filter(Boolean)
        .join('\n');

  const grinderDesc = [
    `그라인더: ${grinder.name} (${grinder.burr}, 단위: ${grinder.unit}, 최소조절: ${grinder.stepSize})`,
    `현재 조합 계산 권장 구간: ${formatGrinderVal(grinder, grindSpec.min)} ~ ${formatGrinderVal(grinder, grindSpec.max)} (기준 시작값 ${formatGrinderVal(grinder, grindSpec.start)})`,
    `원두 특성 권장 수온 기준: ${tempRec.tempC}°C (${tempRec.reason})`
  ].join('\n');

  const prompt = [
    '당신은 세계 바리스타 챔피언십(WBC/WBrC) 수준의 한국 스페셜티 커피 추출 코치입니다.',
    '아래의 [원두], [원두량 및 추출 장비], [그라인더] 조건에 딱 맞춘 **실시간 맞춤 추출 레시피**를 설계하고 반드시 지정된 JSON 스키마로만 답변하세요.',
    '',
    '[원두 정보]',
    beanDesc,
    '',
    '[원두량 및 추출 장비]',
    equipDesc,
    '',
    '[그라인더 및 기준]',
    grinderDesc,
    '',
    '설계 규칙:',
    '1. title: 원두·도징량·장비 특징이 드러나는 간결한 한국어 레시피 제목 (예: "에티오피아 예가체프 18g · V60 플로럴 강조")',
    '2. summary: 왜 이 온도·분쇄도·푸어/압력 전략을 선택했는지 원두의 배전도·가공방식·숙성도·도징량을 근거로 한국어 2문장으로 명확하게 설명.',
    `3. tempC: 원두 배전도·가공방식에 맞는 최적 추출 수온(정수, ${isDrip ? '84~96' : '87~96'}°C).`,
    `4. ratio: 추출 비율 1:X 의 X값 (${isDrip ? '12.5~17.5 사이 소수 1자리' : '1.5~3.2 사이 소수 1자리'}).`,
    `5. recommendedGrindVal: 현재 그라인더(${grinder.name}, 단위: ${grinder.unit}) 기준 추천 시작 숫자(반드시 ${grindSpec.min} ~ ${grindSpec.max} 부근의 현실적인 숫자).`,
    '6. grindAdvice: 현재 도징량과 원두 밀도(배전도)를 고려한 분쇄도 한 줄 조언.',
    isDrip
      ? [
          `7. steps: 핸드드립 3~5단계 배열. 각 항목은 { label, durationSec, waterMl, tip }.`,
          `   - 중요: 모든 단계의 waterMl 합계는 반드시 ${isIced ? '뜨거운 물(doseG * ratio * 0.6)' : '총 물량(doseG * ratio)'}에 정확히 일치해야 합니다.`,
          '   - 1단계는 반드시 뜸 들이기(Bloom)로 원두량의 2~2.5배 물량과 숙성일에 맞는 시간을 지정하세요.',
          pourMethod === 'simpledrip'
            ? '   - TIMEMORE SimpleDrip 사용 중이므로 13홀 샤워 어시스트 상단 수위·회전 없이 수직 붓기 팁을 반영하세요.'
            : '   - 각 푸어 단계의 물줄기(중앙/나선형), 높이, 스월링 여부를 구체적이고 실행 가능하게 작성하세요.'
        ].join('\n')
      : [
          '7. targetMinSec, targetMaxSec: 목표 샷 추출 시간 범위(초, 예: 26 ~ 32).',
          '8. pressureNote: 머신 특성에 맞춘 압력·프리인퓨전 요약 (예: "저압 6초 프리인퓨전 → 9bar 본추출").',
          '9. bypassWaterMl & waterOrder: 아메리카노("shot_first")/롱블랙("water_first")/라떼("milk_after")가 아니면 bypassWaterMl은 0, waterOrder는 "none".',
          '10. phases: 에스프레소 추출 2~3구간 배열 { label, startSec, endSec, pressure } (startSec은 0부터 연속).'
        ].join('\n'),
    '11. baristaTips: 이 원두의 컵노트를 가장 잘 끌어내기 위한 핵심 팁 2~3개 (짧은 한국어 문장 배열).'
  ].join('\n');

  const responseSchema = isDrip
    ? {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          summary: { type: 'STRING' },
          tempC: { type: 'INTEGER' },
          ratio: { type: 'NUMBER' },
          recommendedGrindVal: { type: 'NUMBER' },
          grindAdvice: { type: 'STRING' },
          steps: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                label: { type: 'STRING' },
                durationSec: { type: 'INTEGER' },
                waterMl: { type: 'INTEGER' },
                tip: { type: 'STRING' }
              },
              required: ['label', 'durationSec', 'waterMl', 'tip']
            }
          },
          baristaTips: {
            type: 'ARRAY',
            items: { type: 'STRING' }
          }
        },
        required: ['title', 'summary', 'tempC', 'ratio', 'recommendedGrindVal', 'grindAdvice', 'steps', 'baristaTips']
      }
    : {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          summary: { type: 'STRING' },
          tempC: { type: 'INTEGER' },
          ratio: { type: 'NUMBER' },
          recommendedGrindVal: { type: 'NUMBER' },
          grindAdvice: { type: 'STRING' },
          targetMinSec: { type: 'INTEGER' },
          targetMaxSec: { type: 'INTEGER' },
          pressureNote: { type: 'STRING' },
          bypassWaterMl: { type: 'INTEGER' },
          waterOrder: { type: 'STRING' },
          phases: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                label: { type: 'STRING' },
                startSec: { type: 'INTEGER' },
                endSec: { type: 'INTEGER' },
                pressure: { type: 'STRING' }
              },
              required: ['label', 'startSec', 'endSec', 'pressure']
            }
          },
          baristaTips: {
            type: 'ARRAY',
            items: { type: 'STRING' }
          }
        },
        required: [
          'title',
          'summary',
          'tempC',
          'ratio',
          'recommendedGrindVal',
          'grindAdvice',
          'targetMinSec',
          'targetMaxSec',
          'pressureNote',
          'bypassWaterMl',
          'waterOrder',
          'phases',
          'baristaTips'
        ]
      };

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.35,
      responseMimeType: 'application/json',
      responseSchema
    }
  };

  let lastError = 'AI 맞춤 레시피 생성에 실패했습니다.';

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
        if (isFallbackableError(resp.status, msg)) {
          continue;
        }
        throw new Error(`Gemini API 오류: ${msg}`);
      }

      const json = await resp.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) {
        lastError = 'AI가 레시피 응답을 비워 반환했습니다.';
        continue;
      }

      let data: Record<string, unknown>;
      try {
        data = JSON.parse(rawText);
      } catch {
        const m = rawText.match(/\{[\s\S]*\}/);
        if (!m) throw new Error('AI 레시피 응답 형식을 해석하지 못했습니다.');
        data = JSON.parse(m[0]);
      }

      const safeTemp = Math.max(
        isDrip ? 84 : 87,
        Math.min(96, Math.round(Number(data.tempC) || tempRec.tempC))
      );
      const safeRatio = isDrip
        ? Math.max(11.0, Math.min(18.5, Number((Number(data.ratio) || baseRecipe.ratio || 15.5).toFixed(1))))
        : Math.max(1.2, Math.min(3.8, Number((Number(data.ratio) || baseRecipe.ratio || 2.0).toFixed(1))));

      const rawGrind = Number(data.recommendedGrindVal);
      const safeGrind =
        !Number.isNaN(rawGrind) && rawGrind > 0
          ? Number(
              Math.max(
                Math.max(0, grindSpec.min - grinder.dialStepFine * 2),
                Math.min(grindSpec.max + grinder.dialStepFine * 2, rawGrind)
              ).toFixed(dec)
            )
          : grindSpec.start;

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
        desc: String(data.summary || '원두·도징량·장비에 맞춰 Gemini AI가 실시간 생성한 맞춤 레시피입니다.').trim(),
        isCustom: true,
        isAiGenerated: true,
        aiModel: model,
        aiSummary: String(data.summary || '').trim(),
        aiBaristaTips: baristaTips,
        aiRecommendedGrindVal: safeGrind,
        aiGrindAdvice: String(data.grindAdvice || '').trim(),
        aiContextKey: contextKey,
        steps,
        phases
      };

      return { recipe: aiRecipe, model };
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
