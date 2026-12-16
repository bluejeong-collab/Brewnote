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
  computeRecommendedTempC,
  formatGrinderVal,
  getRecipeGrindSpec
} from './brewCalc';
import { getBaristaSkillConfig } from './baristaSkill';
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
  isCampingMode?: boolean;
  baseRecipe: Recipe;
  recentLogs?: BrewLog[];
  styleHint?: string;
}

export interface GenerateAiRecipeResult {
  recipe: Recipe;
  model: string;
  skillName?: string;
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

  const skill = getBaristaSkillConfig();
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
        `현재 선택된 베이스 스타일: ${baseRecipe.title}`,
        styleHint ? `추가 요청 성향: ${styleHint}` : '추가 요청 성향: 커스텀 스킬의 기본 입맛 취향 최우선 적용'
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

  const systemInstructionText = skill.enabled
    ? [
        skill.content,
        '',
        '---',
        '[BREWNOTE 앱 실시간 연동 규칙]',
        '- 위 커스텀 바리스타 스킬의 입맛 취향, 장비/그라인더 캘리브레이션 기준, 원두 케미스트리 매트릭스, 드리퍼/머신 보정 규칙, 그리고 저장된 추출 후기(Dialed-In Tasting Notes)를 100% 최우선으로 적용해 레시피를 계산하세요.',
        '- 단, 이 응답은 BREWNOTE 앱의 실시간 레시피 카드와 4단계 타이머에 직접 자동 연동되므로, 마크다운 표 대신 반드시 지정된 JSON 스키마로만 출력하세요.',
        '- 스킬에 기재된 현재 그라인더의 정확한 눈금/클릭(예: Timemore 064s, Mahlkonig X64 SD, 1Zpresso K-Ultra, Kingrinder K6, Timemore S3)을 `recommendedGrindVal` 숫자로 반환하세요.',
        '- 저장된 추출 후기(스킬 내 후기 또는 앱 최근 로그)가 현재 원두와 일치하면 후기 수치를 우선 반영하고 `title` 또는 `summary`에 `(후기 반영)`을 표기하세요.'
      ].join('\n')
    : '당신은 세계 바리스타 챔피언십(WBC/WBrC) 수준의 한국 스페셜티 커피 추출 코치입니다. 주어진 원두·도징량·장비·그라인더 조건에 맞춘 실시간 추출 레시피를 지정된 JSON 스키마로만 출력하세요.';

  const userPrompt = [
    '아래 현재 추출 조건에 맞는 실시간 맞춤 레시피를 JSON으로 생성해 주세요.',
    '',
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
    'JSON 출력 세부 규칙:',
    '1. title: 원두명·도징량·장비·핵심 전략이 드러나는 간결한 한국어 레시피 제목.',
    '2. summary: 원두 배전도·가공방식·숙성도·도징량·장비 특성을 근거로 이 수온·분쇄도·추출 전략을 선택한 이유를 한국어 2문장으로 명확히 설명.',
    `3. tempC: 최적 추출 수온(정수, ${isDrip ? '84~96' : '87~96'}°C).`,
    `4. ratio: 추출 비율 1:X 의 X값 (${isDrip ? '11.5~17.5 소수 1자리' : '1.4~3.2 소수 1자리'}).`,
    `5. recommendedGrindVal: 현재 그라인더(${grinder.name}, 단위: ${grinder.unit}) 기준 추천 시작 숫자.`,
    '6. grindAdvice: 현재 그라인더 버 특성, 도징량(딥베드 여부), 배전도/디카페인 등을 고려한 분쇄도 한 줄 조언.',
    isDrip
      ? [
          '7. steps: 핸드드립 3~5단계 배열 { label, durationSec, waterMl, tip }.',
          `   - 모든 단계의 waterMl 합계는 반드시 ${isIced ? '뜨거운 추출수(총 물량의 약 60%)' : '총 물량(doseG * ratio)'}에 정확히 일치시켜 주세요.`,
          '   - 1단계는 뜸 들이기(Bloom)로 원두량·로스팅 일수에 맞는 물량과 시간을 설정하고, 각 단계별 물줄기 굵기·동선·수위 제어 팁을 구체적으로 적으세요.'
        ].join('\n')
      : [
          '7. targetMinSec, targetMaxSec: 목표 샷 추출 시간 범위(초).',
          '8. pressureNote: 머신(브레빌 BES920 / 팝앤프레스 Ver.2 등)에 맞는 예열·프리인퓨전·압력 프로파일 요약.',
          '9. bypassWaterMl & waterOrder: 롱블랙("water_first"), 아메리카노("shot_first"), 라떼("milk_after")는 스킬의 음용 비율을 도징량에 맞춰 산출하고, 스트레이트 샷이면 bypassWaterMl은 0, waterOrder는 "none".',
          '10. phases: 에스프레소 추출 2~3구간 배열 { label, startSec, endSec, pressure } (startSec은 0부터 연속).'
        ].join('\n'),
    '11. baristaTips: 이 조합에서 최고의 맛을 끌어내기 위한 핵심 실행 포인트 2~3개 (한국어 배열).',
    '12. troubleshootBitter: 맛이 쓰거나 떫을 때 한 번에 1가지 변수로 조정하는 구체적 수치 1줄 (예: 그라인더 눈금 상향 또는 온도 하향).',
    '13. troubleshootSour: 산미가 튀거나 밍밍할 때 한 번에 1가지 변수로 조정하는 구체적 수치 1줄 (예: 그라인더 눈금 조임 또는 온도 상향).'
  ]
    .filter(Boolean)
    .join('\n');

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
          },
          troubleshootBitter: { type: 'STRING' },
          troubleshootSour: { type: 'STRING' }
        },
        required: [
          'title',
          'summary',
          'tempC',
          'ratio',
          'recommendedGrindVal',
          'grindAdvice',
          'steps',
          'baristaTips',
          'troubleshootBitter',
          'troubleshootSour'
        ]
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
          },
          troubleshootBitter: { type: 'STRING' },
          troubleshootSour: { type: 'STRING' }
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
          'baristaTips',
          'troubleshootBitter',
          'troubleshootSour'
        ]
      };

  const requestBody = {
    systemInstruction: {
      parts: [{ text: systemInstructionText }]
    },
    contents: [{ parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.3,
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
        ? Math.max(10.5, Math.min(18.5, Number((Number(data.ratio) || baseRecipe.ratio || 15.0).toFixed(1))))
        : Math.max(1.2, Math.min(3.8, Number((Number(data.ratio) || baseRecipe.ratio || 2.0).toFixed(1))));

      // 커스텀 스킬의 실전 그라인더 눈금을 존중하되 0~200 범위로 안전 검증
      const rawGrind = Number(data.recommendedGrindVal);
      const safeGrind =
        !Number.isNaN(rawGrind) && rawGrind > 0 && rawGrind <= 250
          ? Number(rawGrind.toFixed(dec))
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
        aiContextKey: contextKey,
        steps,
        phases
      };

      return { recipe: aiRecipe, model, skillName: skill.enabled ? skill.name : undefined };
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
