import type { DripperDef, PourMethodDef, Grinder, EspressoMachine, GrindZoneKey } from "../types";

export const DRIPPERS: DripperDef[] = [
  {
    "id": "bluebottle",
    "name": "블루보틀",
    "desc": "플랫베드 · 대나무 필터"
  },
  {
    "id": "kalita155",
    "name": "칼리타 155",
    "desc": "1~2인용 웨이브 플랫베드"
  },
  {
    "id": "kalita185",
    "name": "칼리타 185",
    "desc": "2~4인용 웨이브 플랫베드"
  },
  {
    "id": "v60",
    "name": "하리오 V60",
    "desc": "원뿔형 · 산미/향미 극대화"
  },
  {
    "id": "clever",
    "name": "클레버",
    "desc": "침출식 · 초보자 안정 추출"
  }
];

export const POUR_METHODS: PourMethodDef[] = [
  {
    "id": "kettle",
    "name": "직접 푸어 (드립포트)",
    "desc": "구즈넥 케틀로 물줄기 직접 제어"
  },
  {
    "id": "simpledrip",
    "name": "TIMEMORE SimpleDrip",
    "desc": "13홀 샤워 어시스트 · 초저교반"
  }
];

export const DRIP_TIERS = [
  {
    "id": "all",
    "name": "전체"
  },
  {
    "id": "official",
    "name": "공식"
  },
  {
    "id": "beginner",
    "name": "초보자용 안정"
  },
  {
    "id": "championship",
    "name": "챔피언십"
  }
] as const;

export const ESP_TIERS = [
  {
    "id": "all",
    "name": "전체"
  },
  {
    "id": "classic",
    "name": "기본 샷"
  },
  {
    "id": "specialty",
    "name": "스페셜티 프로토콜"
  },
  {
    "id": "drink",
    "name": "베이스 음료"
  }
] as const;

export const GRIND_ZONE_META: Record<GrindZoneKey, { label: string; short: string; micron: string }> = {
  "esp_fine": {
    "label": "에스프레소 극세 (리스트레토·약배전)",
    "short": "리스트레토·극세",
    "micron": "200~280㎛"
  },
  "esp_std": {
    "label": "에스프레소 표준 (클래식·아메·롱블랙)",
    "short": "클래식 표준",
    "micron": "260~360㎛"
  },
  "esp_coarse": {
    "label": "에스프레소 중세 (룽고·터보 샷)",
    "short": "룽고·터보",
    "micron": "360~480㎛"
  },
  "drip_med_fine": {
    "label": "핸드드립 중세분쇄 (고수율·V60)",
    "short": "드립 중세",
    "micron": "550~700㎛"
  },
  "drip_med": {
    "label": "핸드드립 중간 분쇄 (표준 밸런스)",
    "short": "드립 중간",
    "micron": "700~850㎛"
  },
  "drip_med_coarse": {
    "label": "핸드드립 중굵은 분쇄 (4:6·대용량)",
    "short": "드립 중굵",
    "micron": "850~1050㎛"
  }
};

export const DEFAULT_GRINDERS: Grinder[] = [
  {
    "id": "g_x64sd",
    "name": "말코닉 X64 SD",
    "type": "electric",
    "burr": "64mm 스페셜 스틸 플랫버",
    "unit": "눈금",
    "scaleLabel": "0~12 스텝리스",
    "stepSize": 0.1,
    "dialStepFine": 0.2,
    "dripRange": [
      3.2,
      5.6
    ],
    "dripDefault": 4.2,
    "espRange": [
      0.6,
      1.9
    ],
    "espDefault": 1.1,
    "zones": {
      "esp_fine": {
        "range": [
          0.6,
          0.9
        ],
        "start": 0.8
      },
      "esp_std": {
        "range": [
          0.9,
          1.3
        ],
        "start": 1.1
      },
      "esp_coarse": {
        "range": [
          1.4,
          1.9
        ],
        "start": 1.6
      },
      "drip_med_fine": {
        "range": [
          3.2,
          3.8
        ],
        "start": 3.5
      },
      "drip_med": {
        "range": [
          3.9,
          4.6
        ],
        "start": 4.2
      },
      "drip_med_coarse": {
        "range": [
          4.8,
          5.6
        ],
        "start": 5.2
      }
    },
    "rpm": null,
    "isDefaultDrip": false,
    "isDefaultEspresso": true,
    "isCamping": false,
    "note": "싱글도즈 · 제로 리텐션 · 에스프레소(0.6~1.9) / 드립(3.2~5.6) 세분화"
  },
  {
    "id": "g_064s",
    "name": "타임모어 064S",
    "type": "electric",
    "burr": "64mm 플랫버 (가변 RPM)",
    "unit": "눈금",
    "scaleLabel": "0~16 (10세분화)",
    "stepSize": 0.1,
    "dialStepFine": 0.2,
    "dripRange": [
      8,
      12
    ],
    "dripDefault": 9.8,
    "espRange": [
      1,
      2.8
    ],
    "espDefault": 1.8,
    "zones": {
      "esp_fine": {
        "range": [
          1,
          1.4
        ],
        "start": 1.2
      },
      "esp_std": {
        "range": [
          1.5,
          2
        ],
        "start": 1.8
      },
      "esp_coarse": {
        "range": [
          2.1,
          2.8
        ],
        "start": 2.4
      },
      "drip_med_fine": {
        "range": [
          8,
          9
        ],
        "start": 8.5
      },
      "drip_med": {
        "range": [
          9.2,
          10.4
        ],
        "start": 9.8
      },
      "drip_med_coarse": {
        "range": [
          10.6,
          12
        ],
        "start": 11.3
      }
    },
    "rpm": 900,
    "isDefaultDrip": false,
    "isDefaultEspresso": false,
    "isCamping": false,
    "note": "드립 800~900 RPM / 에스프레소 1000~1200 RPM 권장"
  },
  {
    "id": "g_kultra",
    "name": "1Zpresso K-Ultra",
    "type": "manual",
    "burr": "48mm 칠각 코니컬",
    "unit": "다이얼",
    "scaleLabel": "0.0~10.0 (20㎛/클릭)",
    "stepSize": 0.1,
    "dialStepFine": 0.3,
    "dripRange": [
      7,
      9
    ],
    "dripDefault": 8,
    "espRange": [
      2.5,
      4.4
    ],
    "espDefault": 3.3,
    "zones": {
      "esp_fine": {
        "range": [
          2.5,
          3
        ],
        "start": 2.8
      },
      "esp_std": {
        "range": [
          3.1,
          3.6
        ],
        "start": 3.3
      },
      "esp_coarse": {
        "range": [
          3.7,
          4.4
        ],
        "start": 4
      },
      "drip_med_fine": {
        "range": [
          7,
          7.6
        ],
        "start": 7.3
      },
      "drip_med": {
        "range": [
          7.7,
          8.3
        ],
        "start": 8
      },
      "drip_med_coarse": {
        "range": [
          8.4,
          9
        ],
        "start": 8.7
      }
    },
    "rpm": null,
    "isDefaultDrip": true,
    "isDefaultEspresso": false,
    "isCamping": true,
    "note": "외부 다이얼 1회전 100클릭 · 0.1단위 = 1클릭(20㎛)"
  },
  {
    "id": "g_c3",
    "name": "타임모어 C3",
    "type": "manual",
    "burr": "S2C660 코니컬",
    "unit": "클릭",
    "scaleLabel": "내부 클릭 조절",
    "stepSize": 1,
    "dialStepFine": 1,
    "dripRange": [
      13,
      18
    ],
    "dripDefault": 15,
    "espRange": [
      7,
      10
    ],
    "espDefault": 8,
    "zones": {
      "esp_fine": {
        "range": [
          7,
          7
        ],
        "start": 7
      },
      "esp_std": {
        "range": [
          8,
          8
        ],
        "start": 8
      },
      "esp_coarse": {
        "range": [
          9,
          10
        ],
        "start": 9
      },
      "drip_med_fine": {
        "range": [
          13,
          14
        ],
        "start": 13
      },
      "drip_med": {
        "range": [
          15,
          16
        ],
        "start": 15
      },
      "drip_med_coarse": {
        "range": [
          17,
          18
        ],
        "start": 17
      }
    },
    "rpm": null,
    "isDefaultDrip": false,
    "isDefaultEspresso": false,
    "isCamping": true,
    "note": "영점(완전 잠금) 기준 시계 반대 방향 클릭"
  },
  {
    "id": "g_s3",
    "name": "타임모어 S3",
    "type": "manual",
    "burr": "S2C890 코니컬",
    "unit": "눈금",
    "scaleLabel": "0.0~9.0 (외부 0.1눈금)",
    "stepSize": 0.1,
    "dialStepFine": 0.3,
    "dripRange": [
      5.2,
      7.4
    ],
    "dripDefault": 6.2,
    "espRange": [
      0.5,
      1.6
    ],
    "espDefault": 1,
    "zones": {
      "esp_fine": {
        "range": [
          0.5,
          0.8
        ],
        "start": 0.7
      },
      "esp_std": {
        "range": [
          0.9,
          1.2
        ],
        "start": 1
      },
      "esp_coarse": {
        "range": [
          1.3,
          1.6
        ],
        "start": 1.4
      },
      "drip_med_fine": {
        "range": [
          5.2,
          5.8
        ],
        "start": 5.5
      },
      "drip_med": {
        "range": [
          5.9,
          6.5
        ],
        "start": 6.2
      },
      "drip_med_coarse": {
        "range": [
          6.7,
          7.4
        ],
        "start": 7
      }
    },
    "rpm": null,
    "isDefaultDrip": false,
    "isDefaultEspresso": false,
    "isCamping": true,
    "note": "외부 정밀 링 조절 · 핸드드립 균일도 특화"
  },
  {
    "id": "g_k6",
    "name": "킹그라인더 K6",
    "type": "manual",
    "burr": "48mm 칠각 코니컬",
    "unit": "클릭",
    "scaleLabel": "1회전 60클릭 (16㎛)",
    "stepSize": 1,
    "dialStepFine": 4,
    "dripRange": [
      85,
      110
    ],
    "dripDefault": 96,
    "espRange": [
      30,
      46
    ],
    "espDefault": 37,
    "zones": {
      "esp_fine": {
        "range": [
          30,
          34
        ],
        "start": 32
      },
      "esp_std": {
        "range": [
          35,
          40
        ],
        "start": 37
      },
      "esp_coarse": {
        "range": [
          41,
          46
        ],
        "start": 43
      },
      "drip_med_fine": {
        "range": [
          85,
          92
        ],
        "start": 88
      },
      "drip_med": {
        "range": [
          93,
          100
        ],
        "start": 96
      },
      "drip_med_coarse": {
        "range": [
          102,
          110
        ],
        "start": 105
      }
    },
    "rpm": null,
    "isDefaultDrip": false,
    "isDefaultEspresso": false,
    "isCamping": true,
    "note": "외부 숫자 다이얼 · 1클릭 16㎛ 정밀 조절"
  }
];

export const DEFAULT_MACHINES: EspressoMachine[] = [
  {
    "id": "m_breville920",
    "name": "브레빌 920",
    "subtitle": "Breville Dual Boiler BES920",
    "type": "semi_auto",
    "portafilterMm": 58,
    "basketType": "비가압(싱글월)",
    "recommendedDoseG": 18,
    "pressureBar": 9,
    "hasPid": true,
    "defaultTempC": 93,
    "hasPreInfusion": true,
    "defaultPreInfusionSec": 6,
    "mediaModes": [
      "분쇄 원두"
    ],
    "isDefault": true,
    "isCamping": false,
    "warmupNote": "액티브 히팅 그룹헤드 · 약 10~15분 예열 후 공추출 1회 권장"
  },
  {
    "id": "m_poppress2",
    "name": "팝앤프레스 Ver.2",
    "subtitle": "아브라함커피 · 무전력 휴대용",
    "type": "manual_press",
    "portafilterMm": 51,
    "basketType": "51mm 업그레이드 싱글월",
    "recommendedDoseG": 15,
    "pressureBar": 8,
    "hasPid": false,
    "defaultTempC": 95,
    "hasPreInfusion": true,
    "defaultPreInfusionSec": 5,
    "mediaModes": [
      "분쇄 원두",
      "캡슐",
      "파드"
    ],
    "isDefault": false,
    "isCamping": true,
    "warmupNote": "추출 전 뜨거운 물로 본체·51mm 바스켓 예열 필수 · 나사산 체결 확인"
  }
];
