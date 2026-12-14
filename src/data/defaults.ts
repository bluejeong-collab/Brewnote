import type { AppState, AccentPresetId } from "../types";
import { DEFAULT_GRINDERS, DEFAULT_MACHINES } from "./equipment";
import { DEFAULT_RECIPES } from "./recipes";

export const STORAGE_KEY = "brewnote_fold8_v1";

export const FLAVOR_CHIPS: string[] = ["플로럴","시트러스","베리","복숭아","초콜릿","카라멜","견과류","꿀/단맛","스파이시","클린컵"];

export const ACCENT_PRESETS: Array<{ id: Exclude<AccentPresetId, "custom">; name: string; hex: string }> = [
  {
    "id": "red",
    "name": "시그니처 레드",
    "hex": "#E03E36"
  },
  {
    "id": "cobalt",
    "name": "코발트 블루",
    "hex": "#2563EB"
  },
  {
    "id": "steel_cyan",
    "name": "스틸 시안 블루",
    "hex": "#0EA5E9"
  },
  {
    "id": "white",
    "name": "퓨어 화이트",
    "hex": "#F5F5F3"
  },
  {
    "id": "bronze",
    "name": "에스프레소 브론즈",
    "hex": "#D48C4E"
  },
  {
    "id": "sage",
    "name": "세이지 그린",
    "hex": "#5E9E76"
  }
];

export const CURATED_PALETTE_SWATCHES: Array<{ name: string; hex: string }> = [
  {
    "name": "일렉트릭 블루",
    "hex": "#3B82F6"
  },
  {
    "name": "딥 로열 블루",
    "hex": "#1D4ED8"
  },
  {
    "name": "아이스 블루",
    "hex": "#38BDF8"
  },
  {
    "name": "인디고",
    "hex": "#6366F1"
  },
  {
    "name": "바이올렛",
    "hex": "#8B5CF6"
  },
  {
    "name": "틸 민트",
    "hex": "#14B8A6"
  },
  {
    "name": "에메랄드",
    "hex": "#10B981"
  },
  {
    "name": "라임 올리브",
    "hex": "#84CC16"
  },
  {
    "name": "앰버 골드",
    "hex": "#F59E0B"
  },
  {
    "name": "코랄 오렌지",
    "hex": "#F97316"
  },
  {
    "name": "로즈 핑크",
    "hex": "#EC4899"
  },
  {
    "name": "쿨 슬레이트",
    "hex": "#94A3B8"
  }
];

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function createDefaultState(): AppState {
  return {
    accent: "red",
    customAccentHex: "#2563EB",
    fontSize: "normal",
    brewStep: 1,
    tab: "brew",
    gearSubTab: "beans",
    simMode: "wide",
    soundOn: true,
    campingMode: false,
    campingDrippers: ["v60", "kalita155", "bluebottle"],
    campingPourMethods: ["kettle", "simpledrip"],
    prefs: {
      dripDoseG: null,
      machineDoseMap: {},
      lastGrinderByMode: {},
      lastRecipeByMode: {},
      lastTempByMode: {},
      lastRpmByMode: {}
    },
    beans: [
  {
    "id": "bean_ethiopia",
    "name": "에티오피아 예가체프 워시드",
    "roastery": "프릳츠 커피",
    "origin": "에티오피아",
    "process": "워시드",
    "roastLevel": "약배전",
    "roastDate": "2026-12-04",
    "totalGrams": 200,
    "remainingGrams": 164,
    "isFrozen": false,
    "flavorNotes": [
      "자스민",
      "베르가못",
      "복숭아"
    ],
    "nextDialInNote": "블루보틀 공식 · K-Ultra 8.0 · 93°C (밸런스 우수)",
    "nextDialIn": {
      "mode": "drip",
      "recipeId": "r_bb_official",
      "dripperId": "bluebottle",
      "machineId": "m_breville920",
      "grinderId": "g_kultra",
      "grinderValue": 8,
      "tempC": 93,
      "ratio": 15,
      "doseG": 18,
      "bypassWaterMl": 0,
      "feedbackId": "balanced",
      "feedbackLabel": "밸런스 우수 세팅 유지",
      "changes": [
        "K-Ultra 8.0 다이얼",
        "수온 93°C",
        "비율 1:15"
      ]
    }
  },
  {
    "id": "bean_guatemala",
    "name": "과테말라 안티구아 블렌드",
    "roastery": "테라로사",
    "origin": "과테말라",
    "process": "워시드",
    "roastLevel": "중강배전",
    "roastDate": "2026-12-01",
    "totalGrams": 250,
    "remainingGrams": 178,
    "isFrozen": false,
    "flavorNotes": [
      "다크초콜릿",
      "구운아몬드",
      "카라멜"
    ],
    "nextDialInNote": "브레빌 920 롱블랙 · 말코닉 X64 SD 1.0 · 94°C 추천",
    "nextDialIn": {
      "mode": "espresso",
      "recipeId": "r_esp_longblack",
      "dripperId": "bluebottle",
      "machineId": "m_breville920",
      "grinderId": "g_x64sd",
      "grinderValue": 1,
      "tempC": 94,
      "ratio": 2,
      "doseG": 18,
      "bypassWaterMl": 100,
      "feedbackId": "under",
      "feedbackLabel": "이전 피드백(시고 밍밍함) 반영",
      "changes": [
        "말코닉 X64 SD 1.2 → 1.0 눈금",
        "PID 수온 93°C → 94°C"
      ]
    }
  },
  {
    "id": "bean_colombia",
    "name": "콜롬비아 핑크버번 내추럴",
    "roastery": "모모스 커피",
    "origin": "콜롬비아",
    "process": "내추럴",
    "roastLevel": "중약배전",
    "roastDate": "2026-12-11",
    "totalGrams": 200,
    "remainingGrams": 200,
    "isFrozen": false,
    "flavorNotes": [
      "라즈베리",
      "적포도",
      "홍차"
    ],
    "nextDialInNote": "",
    "nextDialIn": null
  }
],
    grinders: structuredClone(DEFAULT_GRINDERS),
    machines: structuredClone(DEFAULT_MACHINES),
    recipes: structuredClone(DEFAULT_RECIPES),
    logs: [
  {
    "id": "log_init_1",
    "brewedAt": "2026-12-12T23:10:50.982Z",
    "category": "espresso",
    "beanId": "bean_guatemala",
    "beanName": "과테말라 안티구아 블렌드",
    "recipeId": "r_esp_longblack",
    "recipeTitle": "롱블랙 (Long Black)",
    "equipmentName": "브레빌 920",
    "grinderId": "g_x64sd",
    "grinderName": "말코닉 X64 SD",
    "grinderSetting": "1.2 눈금",
    "doseG": 18,
    "yieldG": 36,
    "bypassWaterMl": 100,
    "totalTimeSec": 28,
    "preInfusionSec": 6,
    "tempC": 93,
    "rating": 4,
    "tasteFeedback": "under",
    "suggestedAction": "말코닉 X64 SD 눈금 1.2 → 1.0으로 미세하게 조여 추출 시간 +3~4초 확보",
    "sensory": {
      "acidity": 4,
      "sweetness": 3,
      "body": 4,
      "bitterness": 2,
      "aftertaste": 4
    },
    "flavors": [
      "초콜릿",
      "견과류"
    ],
    "notes": "크레마 아주 풍성함. 끝맛 산미가 살짝 뾰족해서 다음엔 1.0으로 내려보기."
  },
  {
    "id": "log_init_2",
    "brewedAt": "2026-12-11T23:10:50.982Z",
    "category": "drip",
    "beanId": "bean_ethiopia",
    "beanName": "에티오피아 예가체프 워시드",
    "recipeId": "r_bb_official",
    "recipeTitle": "블루보틀 공식 4단 푸어",
    "equipmentName": "블루보틀",
    "grinderId": "g_kultra",
    "grinderName": "1Zpresso K-Ultra",
    "grinderSetting": "8.0 다이얼",
    "doseG": 18,
    "yieldG": 270,
    "bypassWaterMl": 0,
    "totalTimeSec": 176,
    "preInfusionSec": 0,
    "tempC": 93,
    "rating": 5,
    "tasteFeedback": "balanced",
    "suggestedAction": "밸런스가 완벽합니다! 현재 세팅(K-Ultra 8.0 / 93°C)을 유지하세요.",
    "sensory": {
      "acidity": 4,
      "sweetness": 5,
      "body": 3,
      "bitterness": 1,
      "aftertaste": 5
    },
    "flavors": [
      "플로럴",
      "시트러스",
      "복숭아",
      "꿀/단맛"
    ],
    "notes": "자스민 향과 복숭아 단맛이 깔끔하게 떨어짐."
  }
],
    session: {
  "beanId": "bean_guatemala",
  "mode": "espresso",
  "dripperId": "bluebottle",
  "pourMethod": "kettle",
  "dripTier": "all",
  "espTier": "all",
  "machineId": "m_breville920",
  "popPressMedia": "분쇄 원두",
  "grinderId": "g_x64sd",
  "grinderValue": 1,
  "grinderRpm": 900,
  "recipeId": "r_esp_longblack",
  "doseG": 18,
  "ratio": 2,
  "tempC": 94,
  "isIced": false,
  "bypassWaterMl": 100,
  "tdsPercent": "",
  "showEyCalc": false,
  "appliedDialIn": {
    "beanId": "bean_guatemala",
    "feedbackLabel": "이전 피드백(시고 밍밍함) 반영",
    "changes": [
      "말코닉 X64 SD 1.2 → 1.0 눈금",
      "PID 수온 93°C → 94°C"
    ]
  },
  "elapsedSec": 0,
  "preInfusionSec": 0,
  "timerRunning": false,
  "timerFinished": false,
  "actualYieldG": 36,
  "rating": 4,
  "tasteFeedback": "",
  "sensory": {
    "acidity": 3,
    "sweetness": 3,
    "body": 3,
    "bitterness": 2,
    "aftertaste": 3
  },
  "flavors": [],
  "notes": "",
  "saveNextDialIn": true
}
  };
}
