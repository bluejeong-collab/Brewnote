import type { AppState, AccentPresetId, DesignEditionId } from "../types";
import { DEFAULT_GRINDERS, DEFAULT_MACHINES } from "./equipment";
import { DEFAULT_RECIPES } from "./recipes";

export const STORAGE_KEY = "brewnote_fold8_v1";

export const FLAVOR_CHIPS: string[] = ["플로럴","시트러스","베리","복숭아","초콜릿","카라멜","견과류","꿀/단맛","스파이시","클린컵"];

export interface DesignEditionMeta {
  id: DesignEditionId;
  code: string;
  name: string;
  enName: string;
  badge: string;
  desc: string;
  navStyle: string;
  ctaStyle: string;
  swatches: [string, string, string, string, string];
  prefersDarkByDefault?: boolean;
}

export interface BrothLiquidPreset {
  id: string;
  label: string;
  hex: string;
}

export const DEFAULT_BROTH_LIQUID_COLOR = "#D97706";

export const BROTH_LIQUID_PRESETS: BrothLiquidPreset[] = [
  { id: "amber", label: "앰버 브루", hex: "#D97706" },
  { id: "crema", label: "에스프레소 크레마", hex: "#B45309" },
  { id: "caramel", label: "카라멜 로스트", hex: "#C97A3E" },
  { id: "hazelnut", label: "헤이즐넛 라떼", hex: "#B57B4C" },
  { id: "coldbrew", label: "콜드브루 다크", hex: "#7C4A26" },
  { id: "honey", label: "허니 시럽", hex: "#E09F3E" }
];

export const DESIGN_EDITIONS: DesignEditionMeta[] = [
  {
    id: "lumina",
    code: "EDITION C · DEFAULT",
    name: "루미나 프리즘",
    enName: "Lumina Iridescence",
    badge: "기본 · 스페이셜 크리스탈",
    desc: "원형 프리즘 발광 다이얼 + 다음 단계 미리보기 브루잉 가이드 + 좌측 스페이셜 독 & 할로 림 필 CTA",
    navStyle: "중앙 크리스탈 필 + 사이드 독",
    ctaStyle: "프리즘 할로 림 화이트 필",
    swatches: ["#F4F5FB", "#EAEAF7", "#111326", "#4F46E5", "#EC4899"]
  },
  {
    id: "atelier",
    code: "EDITION A",
    name: "아틀리에 로스터리",
    enName: "Atelier Roastery",
    badge: "웜 에디토리얼 · 콰이어트 럭셔리",
    desc: "0.5px 매거진 북 스프레드 레이아웃 + 세로 기둥형 수위 상승 차트 + 드리퍼 라인 스케치 & 분리형 원형 화살표 CTA",
    navStyle: "중앙 플로팅 리넨 캡슐 바",
    ctaStyle: "분리형 원형 테라코타 화살표(→)",
    swatches: ["#F6F2EA", "#EDE5D8", "#1C1815", "#C85A32", "#3F6E52"]
  },
  {
    id: "chrono",
    code: "EDITION B-1",
    name: "크로노 인스트루먼트",
    enName: "Chrono Instrument",
    badge: "시네마틱 다크 · 하드웨어 계기판",
    desc: "아노다이즈드 건메탈 듀얼 크로노그래프 + 28단 LED 프로그레스 + 2x2 리세스 게이지 & 메탈 베벨 트리거 스위치",
    navStyle: "텔레메트리 슬롯 LED 레일",
    ctaStyle: "머신 베벨 물리 트리거 스위치",
    swatches: ["#0B0C0E", "#161920", "#F5F6F8", "#FF5A26", "#E2B979"],
    prefersDarkByDefault: true
  },
  {
    id: "kinetic",
    code: "EDITION C-1",
    name: "키네틱 커피 랩",
    enName: "Kinetic Coffee Lab",
    badge: "스위스 노출 그리드 · 하이컨트라스트",
    desc: "2px 노출 직교 도면 격자 & 제로 마진 50/50 히어로 시계 + 애시드 말차 풀셀 와이프 & 하드 오프셋 블록 CTA",
    navStyle: "스위스 2px 아키텍처 레일",
    ctaStyle: "오프셋 하드섀도우 & 말차 태그",
    swatches: ["#F8F9FC", "#DCE0E8", "#0A0C10", "#1E40FF", "#B8F33B"]
  },
  {
    id: "puck",
    code: "EDITION D",
    name: "소프트 퍽",
    enName: "Soft Puck",
    badge: "쿨그레이 3D 입체 · 뉴모피즘",
    desc: "쿨그레이 음양각 베벨 카드 + 원형 퍽 캡 프로그레스 바 + 오렌지 LED 도트 촉각 스위치 & 음각 하단 독",
    navStyle: "음각 트레이 + 양각 퍽 슬라이더 · LED",
    ctaStyle: "입체 베벨 퍽 + LED 인디케이터",
    swatches: ["#E4E7EC", "#DBE0E8", "#2A2E36", "#FF6A2B", "#1C1F26"]
  },
  {
    id: "broth",
    code: "EDITION E",
    name: "스모크 브로스",
    enName: "Smoked Broth",
    badge: "스모크 글래스 · 커피 리퀴드 타이머",
    desc: "추출량에 맞춰 차오르는 커피 액체 파도·기포·스팀 용기 타이머 + 롤링 카운터 숫자 & 커스텀 커피 톤 팔레트",
    navStyle: "스모크 글래스 + 리퀴드 슬라이더",
    ctaStyle: "스모크 리퀴드 그라디언트 글로우",
    swatches: ["#EDE5DA", "#1C1714", "#FAF4EC", "#D97706", "#7C4A26"],
    prefersDarkByDefault: true
  }
];

export const ACCENT_PRESETS: Array<{ id: Exclude<AccentPresetId, "custom" | "edition">; name: string; hex: string }> = [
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
    designEdition: "lumina",
    brothLiquidColor: DEFAULT_BROTH_LIQUID_COLOR,
    accent: "edition",
    customAccentHex: "#4F46E5",
    fontSize: "normal",
    fontFamily: "default",
    themeMode: "system",
    brewStep: 1,
    tab: "brew",
    gearSubTab: "beans",
    settingsSubTab: "display",
    simMode: "folded",
    soundOn: true,
    campingMode: false,
    christmasMode: false,
    auroraBg: false,
    campingDrippers: ["kalita155", "v60", "bluebottle"],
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
    "nextDialInNote": "브레빌 920 롱블랙 · 말코닉 X64 SD 1.0 · 90°C 추천",
    "nextDialIn": {
      "mode": "espresso",
      "recipeId": "r_esp_longblack",
      "dripperId": "bluebottle",
      "machineId": "m_breville920",
      "grinderId": "g_x64sd",
      "grinderValue": 1,
      "tempC": 90,
      "ratio": 2,
      "doseG": 18,
      "bypassWaterMl": 100,
      "feedbackId": "under",
      "feedbackLabel": "이전 피드백(시고 밍밍함) 반영",
      "changes": [
        "말코닉 X64 SD 1.2 → 1.0 눈금",
        "PID 수온 89°C → 90°C"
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
  "beanId": "bean_ethiopia",
  "mode": "drip",
  "dripperId": "kalita185",
  "pourMethod": "kettle",
  "dripTier": "all",
  "espTier": "all",
  "machineId": "m_breville920",
  "popPressMedia": "분쇄 원두",
  "grinderId": "g_064s",
  "grinderValue": 11,
  "grinderRpm": 900,
  "recipeId": "r_k185_official",
  "doseG": 18,
  "ratio": 16,
  "tempC": 94,
  "isIced": false,
  "bypassWaterMl": 0,
  "tdsPercent": "",
  "showEyCalc": false,
  "appliedDialIn": null,
  "liveAiRecipe": null,
  "elapsedSec": 0,
  "preInfusionSec": 0,
  "timerRunning": false,
  "timerFinished": false,
  "actualYieldG": 288,
  "rating": 3,
  "tasteFeedback": "",
  "sensory": {
    "acidity": 3,
    "sweetness": 3,
    "body": 3,
    "bitterness": 3,
    "aftertaste": 3
  },
  "flavors": [],
  "notes": "",
  "saveNextDialIn": true
}
  };
}
