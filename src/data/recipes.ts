import type { Recipe } from "../types";

export const DEFAULT_RECIPES: Recipe[] = [
  {
    "id": "r_bb_official",
    "title": "블루보틀 공식 4단 푸어",
    "category": "drip",
    "dripTier": "official",
    "brewer": "bluebottle",
    "grindZone": "drip_med",
    "doseG": 22,
    "sweetSpotRangeG": [20, 24],
    "doseReason": "블루보틀 공식 싱글컵 표준 22~23g(물 350g) · 모세관 리브 유속과 대나무 필터 베드 두께가 가장 안정적인 용량",
    "ratio": 15.9,
    "tempC": 93,
    "grindNote": "중간 분쇄 (모세관 리브 밸런스)",
    "guideUrl": "https://bluebottlecoffee.com/us/eng/brew-guides/pour-over",
    "guideLabel": "블루보틀 공식 푸어오버 가이드",
    "techniques": [
      "bloom_swirl",
      "spiral",
      "center"
    ],
    "desc": "대나무 필터와 모세관 리브를 활용한 블루보틀 공식 싱글컵(22g : 350ml) 4단 추출",
    "steps": [
      {
        "label": "1차 뜸 들이기",
        "durationSec": 45,
        "waterRatio": 0.17,
        "tip": "중앙에서 바깥으로 원두를 고르게 적시기"
      },
      {
        "label": "2차 나선형 푸어",
        "durationSec": 45,
        "waterRatio": 0.26,
        "tip": "일정한 속도로 나선형을 그리며 붓기"
      },
      {
        "label": "3차 센터-외곽 푸어",
        "durationSec": 40,
        "waterRatio": 0.285,
        "tip": "수위를 일정하게 유지하며 부드럽게 붓기"
      },
      {
        "label": "4차 마무리 & 드로우다운",
        "durationSec": 50,
        "waterRatio": 0.285,
        "tip": "중앙 위주로 마무리 후 물 빠짐 대기"
      }
    ]
  },
  {
    "id": "r_bb_beginner",
    "title": "블루보틀 이지 1컵 3단",
    "category": "drip",
    "dripTier": "beginner",
    "brewer": "bluebottle",
    "grindZone": "drip_med",
    "doseG": 15,
    "sweetSpotRangeG": [15, 18],
    "doseReason": "머그 1잔(240ml) 분량을 3단 푸어로 과다추출 없이 깔끔하게 내리기 좋은 1인 스윗스팟",
    "ratio": 16,
    "tempC": 92,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://bluebottlecoffee.com/us/eng/brew-guides/pour-over",
    "guideLabel": "블루보틀 푸어오버 가이드",
    "techniques": [
      "bloom_swirl",
      "center"
    ],
    "desc": "물줄기 편차에 덜 민감하게 3단계로 단순화한 실패 없는 데일리 레시피",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 40,
        "waterRatio": 0.2,
        "tip": "원두 무게의 2~3배 물로 부드럽게 적시기"
      },
      {
        "label": "1차 메인 푸어",
        "durationSec": 45,
        "waterRatio": 0.45,
        "tip": "중앙에 동전 크기 원을 그리며 안정적으로 붓기"
      },
      {
        "label": "2차 마무리 푸어",
        "durationSec": 65,
        "waterRatio": 0.35,
        "tip": "천천히 채우고 물이 완전히 빠질 때까지 대기"
      }
    ]
  },
  {
    "id": "r_bb_champ",
    "title": "블루보틀 하이클라리티 펄스",
    "category": "drip",
    "dripTier": "championship",
    "brewer": "bluebottle",
    "grindZone": "drip_med_fine",
    "doseG": 16,
    "sweetSpotRangeG": [15, 18],
    "doseReason": "5회 짧은 펄스 푸어 시 배수가 막히지 않으면서 약배전 단맛·선명도가 극대화되는 16g 베드",
    "ratio": 15.5,
    "tempC": 94,
    "grindNote": "중세분쇄 (살짝 곱게)",
    "guideUrl": "https://www.youtube.com/watch?v=rxR34mURRJE",
    "guideLabel": "블루보틀 푸어오버 테크닉 영상",
    "techniques": [
      "bloom_swirl",
      "pulse",
      "spiral"
    ],
    "desc": "5회 짧은 펄스 푸어로 약배전 싱글오리진의 단맛과 선명도를 극대화",
    "steps": [
      {
        "label": "블룸 + 가벼운 스월",
        "durationSec": 40,
        "waterRatio": 0.18,
        "tip": "물 붓고 드리퍼를 2회 부드럽게 스월링"
      },
      {
        "label": "1차 펄스 푸어",
        "durationSec": 30,
        "waterRatio": 0.22,
        "tip": "높은 유속으로 짧게 교반 유도"
      },
      {
        "label": "2차 펄스 푸어",
        "durationSec": 30,
        "waterRatio": 0.2,
        "tip": "수위가 1/3 남았을 때 원형 푸어"
      },
      {
        "label": "3차 펄스 푸어",
        "durationSec": 30,
        "waterRatio": 0.2,
        "tip": "부드러운 물줄기로 단맛 추출"
      },
      {
        "label": "마무리 & 평탄화",
        "durationSec": 40,
        "waterRatio": 0.2,
        "tip": "중앙 붓기 후 가볍게 탭하여 베드 평탄화"
      }
    ]
  },
  {
    "id": "r_k155_official",
    "title": "칼리타 웨이브 155 공식 3단",
    "category": "drip",
    "dripTier": "official",
    "brewer": "kalita155",
    "grindZone": "drip_med",
    "doseG": 15,
    "sweetSpotRangeG": [15, 18],
    "doseReason": "소형 155 웨이브 바스켓에서 물 넘침 없이 평평한 원두 베드 높이가 이상적으로 유지되는 공식 용량",
    "ratio": 16,
    "tempC": 92,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://ozonecoffee.co.uk/pages/kalita-wave-brew-guide",
    "guideLabel": "칼리타 155/185 브루 가이드",
    "techniques": [
      "bloom_swirl",
      "spiral"
    ],
    "desc": "1~2인용 155 플랫베드의 균일한 베드 두께를 살리는 표준 3단 추출",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 35,
        "waterRatio": 0.18,
        "tip": "웨이브 필터 벽면에 닿지 않게 중앙부터 적시기"
      },
      {
        "label": "1차 푸어",
        "durationSec": 45,
        "waterRatio": 0.42,
        "tip": "작은 원을 그리며 일정한 수위 유지"
      },
      {
        "label": "2차 푸어 & 완료",
        "durationSec": 65,
        "waterRatio": 0.4,
        "tip": "부드럽게 마무리 후 2분 25초 내외 종료"
      }
    ]
  },
  {
    "id": "r_k155_beginner",
    "title": "칼리타 155 심플 2단 안정 추출",
    "category": "drip",
    "dripTier": "beginner",
    "brewer": "kalita155",
    "grindZone": "drip_med",
    "doseG": 15,
    "sweetSpotRangeG": [14, 17],
    "doseReason": "155 드리퍼의 70% 수위를 유지하며 원푸어로 단맛 밸런스를 잡기 가장 쉬운 1인 정량",
    "ratio": 15.5,
    "tempC": 91,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://www.stumptowncoffee.com/pages/brew-guide-kalita-wave",
    "guideLabel": "스텀프타운 칼리타 가이드",
    "techniques": [
      "bloom_swirl",
      "center"
    ],
    "desc": "뜸 들이기 후 한 번에 천천히 붓는 초보자용 균일 밸런스 레시피",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 40,
        "waterRatio": 0.2,
        "tip": "천천히 골고루 적셔 가스 배출"
      },
      {
        "label": "안정 1회 메인 푸어",
        "durationSec": 95,
        "waterRatio": 0.8,
        "tip": "드리퍼 70% 수위를 유지하며 일정 속도로 붓기"
      }
    ]
  },
  {
    "id": "r_k155_champ",
    "title": "칼리타 155 4-푸어 스위트",
    "category": "drip",
    "dripTier": "championship",
    "brewer": "kalita155",
    "grindZone": "drip_med_fine",
    "doseG": 15,
    "sweetSpotRangeG": [15, 17],
    "doseReason": "좁고 깊은 155 플랫베드에서 4회 분할 푸어로 실키한 단맛을 뽑아내는 최적 도징",
    "ratio": 16.5,
    "tempC": 93,
    "grindNote": "중세분쇄",
    "guideUrl": "https://ozonecoffee.co.uk/pages/kalita-wave-brew-guide",
    "guideLabel": "칼리타 웨이브 펄스 가이드",
    "techniques": [
      "bloom_swirl",
      "pulse",
      "center"
    ],
    "desc": "플랫베드 특유의 단맛과 실키한 바디감을 끌어올리는 4단 정밀 프로토콜",
    "steps": [
      {
        "label": "블룸",
        "durationSec": 40,
        "waterRatio": 0.2,
        "tip": "3배수 물로 충분한 뜸 들이기"
      },
      {
        "label": "2차 푸어 (산미)",
        "durationSec": 30,
        "waterRatio": 0.25,
        "tip": "빠른 원형 푸어"
      },
      {
        "label": "3차 푸어 (단맛)",
        "durationSec": 35,
        "waterRatio": 0.3,
        "tip": "낮은 높이에서 조용히 붓기"
      },
      {
        "label": "4차 마무리",
        "durationSec": 45,
        "waterRatio": 0.25,
        "tip": "중앙 집중 푸어 후 드로우다운"
      }
    ]
  },
  {
    "id": "r_k185_official",
    "title": "칼리타 웨이브 185 공식 4단",
    "category": "drip",
    "dripTier": "official",
    "brewer": "kalita185",
    "grindZone": "drip_med_coarse",
    "doseG": 24,
    "sweetSpotRangeG": [20, 28],
    "doseReason": "넓은 185 플랫베드에서 베드가 너무 얕아 물이 헛도는 채널링을 막아주는 공식 표준 용량 (20g 이상 권장)",
    "ratio": 16,
    "tempC": 93,
    "grindNote": "중굵은 분쇄 (24g 대용량)",
    "guideUrl": "https://ozonecoffee.co.uk/pages/kalita-wave-brew-guide",
    "guideLabel": "칼리타 185 브루 가이드",
    "techniques": [
      "bloom_swirl",
      "spiral"
    ],
    "desc": "2~3인용 185 바스켓에 최적화된 안정적 유속의 4단 추출",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 40,
        "waterRatio": 0.16,
        "tip": "24g 베드가 충분히 젖도록 고르게 푸어"
      },
      {
        "label": "1차 메인 푸어",
        "durationSec": 40,
        "waterRatio": 0.3,
        "tip": "안쪽에서 바깥쪽으로 넓은 원형 붓기"
      },
      {
        "label": "2차 메인 푸어",
        "durationSec": 40,
        "waterRatio": 0.28,
        "tip": "일정 수위를 유지하며 교반 최소화"
      },
      {
        "label": "3차 마무리 & 드로우다운",
        "durationSec": 60,
        "waterRatio": 0.26,
        "tip": "총 3분 전후 종료를 목표로 부드럽게 마무리"
      }
    ]
  },
  {
    "id": "r_k185_beginner",
    "title": "칼리타 185 데일리 밸런스 3단",
    "category": "drip",
    "dripTier": "beginner",
    "brewer": "kalita185",
    "grindZone": "drip_med",
    "doseG": 20,
    "sweetSpotRangeG": [18, 24],
    "doseReason": "칼리타 185 최소 권장 베드 두께(20g)를 확보하면서 넉넉한 1~2잔(310ml)을 내리는 데일리 스윗스팟",
    "ratio": 15.5,
    "tempC": 92,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://www.stumptowncoffee.com/pages/brew-guide-kalita-wave",
    "guideLabel": "칼리타 웨이브 스탠다드 가이드",
    "techniques": [
      "bloom_swirl",
      "spiral",
      "center"
    ],
    "desc": "부담 없이 2잔을 균일하게 내리는 초보자용 185 표준 레시피",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 40,
        "waterRatio": 0.2,
        "tip": "부드럽게 전체 적시기"
      },
      {
        "label": "1차 푸어",
        "durationSec": 50,
        "waterRatio": 0.45,
        "tip": "중앙부터 원형으로 천천히 붓기"
      },
      {
        "label": "2차 마무리 푸어",
        "durationSec": 70,
        "waterRatio": 0.35,
        "tip": "수위가 내려올 때 나머지 물량 채우기"
      }
    ]
  },
  {
    "id": "r_k185_champ",
    "title": "칼리타 185 WBrC 멀티펄스",
    "category": "drip",
    "dripTier": "championship",
    "brewer": "kalita185",
    "grindZone": "drip_med",
    "doseG": 22,
    "sweetSpotRangeG": [20, 25],
    "doseReason": "5단 펄스 푸어의 반복 교반을 안정적으로 받아내며 클린컵과 쥬시함을 살리는 185 최적 두께",
    "ratio": 16,
    "tempC": 94,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://dabov.us/blog/how-to-perfect-your-pour-tips-for-even-extraction",
    "guideLabel": "멀티펄스 푸어 테크닉 가이드",
    "techniques": [
      "bloom_swirl",
      "pulse",
      "spiral"
    ],
    "desc": "고온 5단 펄스 푸어로 클린컵과 쥬시한 산미를 동시 구현",
    "steps": [
      {
        "label": "블룸",
        "durationSec": 40,
        "waterRatio": 0.18,
        "tip": "원두 전체 습윤 + 가벼운 스월링"
      },
      {
        "label": "2차 펄스",
        "durationSec": 30,
        "waterRatio": 0.22,
        "tip": "나선형 푸어로 추출 가속"
      },
      {
        "label": "3차 펄스",
        "durationSec": 30,
        "waterRatio": 0.2,
        "tip": "물줄기를 얇게 유지하며 붓기"
      },
      {
        "label": "4차 펄스",
        "durationSec": 30,
        "waterRatio": 0.2,
        "tip": "단맛 밸런스 구간"
      },
      {
        "label": "5차 피니시",
        "durationSec": 50,
        "waterRatio": 0.2,
        "tip": "중앙 푸어 후 자연 배수"
      }
    ]
  },
  {
    "id": "r_v60_official",
    "title": "하리오 V60 공식 스탠다드",
    "category": "drip",
    "dripTier": "official",
    "brewer": "v60",
    "grindZone": "drip_med_fine",
    "doseG": 15,
    "sweetSpotRangeG": [14, 18],
    "doseReason": "V60 원뿔 리브에서 나선형 3단 푸어 유속(2분 20초 내외)이 가장 깔끔하게 떨어지는 1컵 표준",
    "ratio": 16,
    "tempC": 92,
    "grindNote": "중세분쇄",
    "guideUrl": "https://dabov.us/blog/how-to-perfect-your-pour-tips-for-even-extraction",
    "guideLabel": "V60 나선형 푸어 가이드",
    "techniques": [
      "bloom_swirl",
      "spiral"
    ],
    "desc": "하리오 V60 원뿔 리브의 빠른 유속을 살린 깔끔한 공식 3단 푸어",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 35,
        "waterRatio": 0.18,
        "tip": "중앙에서 나선형으로 천천히 적시기"
      },
      {
        "label": "1차 나선형 푸어",
        "durationSec": 45,
        "waterRatio": 0.42,
        "tip": "필터 벽면을 피해 원두층 중심으로 붓기"
      },
      {
        "label": "2차 마무리 푸어",
        "durationSec": 60,
        "waterRatio": 0.4,
        "tip": "가늘고 일정한 물줄기로 마무리"
      }
    ]
  },
  {
    "id": "r_v60_beginner",
    "title": "V60 실패 없는 2단 푸어",
    "category": "drip",
    "dripTier": "beginner",
    "brewer": "v60",
    "grindZone": "drip_med",
    "doseG": 15,
    "sweetSpotRangeG": [14, 18],
    "doseReason": "원뿔 중앙 베드 두께를 적당히 확보해 2단 주수만으로도 떫은맛 없이 고르게 추출되는 용량",
    "ratio": 15.5,
    "tempC": 91,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://dabov.us/blog/how-to-perfect-your-pour-tips-for-even-extraction",
    "guideLabel": "푸어오버 안정 추출 가이드",
    "techniques": [
      "bloom_swirl",
      "center"
    ],
    "desc": "푸어 횟수를 줄여 과다추출과 떫은맛을 방지하는 입문자용 V60",
    "steps": [
      {
        "label": "뜸 들이기",
        "durationSec": 40,
        "waterRatio": 0.2,
        "tip": "전체 원두가 잠길 정도로 부드럽게 붓기"
      },
      {
        "label": "안정 메인 푸어",
        "durationSec": 95,
        "waterRatio": 0.8,
        "tip": "낮은 높이에서 천천히 원형으로 붓고 대기"
      }
    ]
  },
  {
    "id": "r_v60_46",
    "title": "테츠 카츠야 4:6 메서드",
    "category": "drip",
    "dripTier": "championship",
    "brewer": "v60",
    "grindZone": "drip_med_coarse",
    "doseG": 20,
    "sweetSpotRangeG": [18, 24],
    "doseReason": "2016 WBrC 우승 원본 규격(원두 20g : 물 300g) · 굵은 분쇄와 5회 완전 배수 시 수율을 지켜주는 필수 베드량",
    "ratio": 15,
    "tempC": 92,
    "grindNote": "중굵은 분쇄 (평소보다 굵게)",
    "guideUrl": "https://honestcoffeeguide.com/brew-recipes/tetsu-kasuya-4-6-method/",
    "guideLabel": "테츠 카츠야 4:6 공식 해설",
    "techniques": [
      "four_six",
      "pulse"
    ],
    "desc": "2016 WBrC 우승 레시피 · 전반 40%로 산미/단맛, 후반 60%로 농도 제어",
    "steps": [
      {
        "label": "1차 푸어 (산미/단맛)",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "물 빠짐 완료까지 대기 (단맛 강화 시 비율 조정)"
      },
      {
        "label": "2차 푸어 (밸런스 40% 완성)",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "전반부 40% 누적 완료"
      },
      {
        "label": "3차 푸어 (농도 1)",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "물이 다 빠진 뒤 다음 푸어 시작"
      },
      {
        "label": "4차 푸어 (농도 2)",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "균일한 속도로 원형 붓기"
      },
      {
        "label": "5차 푸어 (마무리)",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "총 3분 30초~45초 완료"
      }
    ]
  },
  {
    "id": "r_v60_hoffmann",
    "title": "제임스 호프만 1컵 V60",
    "category": "drip",
    "dripTier": "championship",
    "brewer": "v60",
    "grindZone": "drip_med_fine",
    "doseG": 15,
    "sweetSpotRangeG": [15, 18],
    "doseReason": "제임스 호프만 Better 1-Cup 공식 설계(15g : 250g, 50g×5회 펄스) · 고온 스월링에 최적화된 1컵 정량",
    "ratio": 16.7,
    "tempC": 95,
    "grindNote": "중세분쇄 (고온·고수율)",
    "guideUrl": "https://www.hario-usa.com/blogs/recipes-and-more-from-friends/james-hoffmann-1-cup-v60-technique",
    "guideLabel": "제임스 호프만 1컵 V60 가이드",
    "techniques": [
      "bloom_swirl",
      "pulse",
      "spiral"
    ],
    "desc": "5회 펄스 푸어와 부드러운 스월링으로 높은 추출 수율과 클린컵 달성",
    "steps": [
      {
        "label": "1차 블룸 + 스월",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "물 붓고 10초 뒤 부드럽게 스월링"
      },
      {
        "label": "2차 펄스 푸어",
        "durationSec": 25,
        "waterRatio": 0.2,
        "tip": "0:45~1:00 사이 40%까지 빠르게 채우기"
      },
      {
        "label": "3차 펄스 푸어",
        "durationSec": 20,
        "waterRatio": 0.2,
        "tip": "1:10~1:20 구간 60% 도달"
      },
      {
        "label": "4차 펄스 푸어",
        "durationSec": 20,
        "waterRatio": 0.2,
        "tip": "1:30~1:40 구간 80% 도달"
      },
      {
        "label": "5차 마무리 + 스월",
        "durationSec": 70,
        "waterRatio": 0.2,
        "tip": "100% 도달 후 가볍게 스월링하고 3:00 완료"
      }
    ]
  },
  {
    "id": "r_clever_official",
    "title": "클레버 공식 침출 추출",
    "category": "drip",
    "dripTier": "official",
    "brewer": "clever",
    "grindZone": "drip_med",
    "doseG": 16,
    "sweetSpotRangeG": [15, 20],
    "doseReason": "클레버 챔버 보온성과 침출 농도 밸런스가 가장 뛰어나며 배수 막힘이 적은 표준 용량",
    "ratio": 16,
    "tempC": 94,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://dabov.us/blog/how-to-perfect-your-pour-tips-for-even-extraction",
    "guideLabel": "침출·여과 추출 원리 가이드",
    "techniques": [
      "water_first"
    ],
    "desc": "침출과 여과를 결합한 클레버 드리퍼 표준 레시피",
    "steps": [
      {
        "label": "전량 주수 & 저어주기",
        "durationSec": 30,
        "waterRatio": 1,
        "tip": "모든 물을 붓고 스푼으로 가볍게 크러스트 풀기"
      },
      {
        "label": "뚜껑 닫고 침출 대기",
        "durationSec": 120,
        "waterRatio": 0,
        "tip": "2분간 열 손실을 막고 균일하게 침출"
      },
      {
        "label": "서버에 올려 드로우다운",
        "durationSec": 60,
        "waterRatio": 0,
        "tip": "살짝 저어준 뒤 서버 위에 올려 추출 완료"
      }
    ]
  },
  {
    "id": "r_clever_beginner",
    "title": "워터 퍼스트 클레버 (초보자 최강)",
    "category": "drip",
    "dripTier": "beginner",
    "brewer": "clever",
    "grindZone": "drip_med",
    "doseG": 15,
    "sweetSpotRangeG": [14, 18],
    "doseReason": "물 240g 선투입 후 원두를 띄워 침출할 때 미분 막힘 없이 빠르게 배수되는 최적 1컵 용량",
    "ratio": 16,
    "tempC": 94,
    "grindNote": "중간 분쇄",
    "guideUrl": "https://dabov.us/blog/how-to-perfect-your-pour-tips-for-even-extraction",
    "guideLabel": "워터 퍼스트 추출 가이드",
    "techniques": [
      "water_first"
    ],
    "desc": "물을 먼저 붓고 원두를 넣어 미분 막힘을 원천 차단하는 초간편 추출",
    "steps": [
      {
        "label": "물 먼저 붓기 → 원두 투입",
        "durationSec": 20,
        "waterRatio": 1,
        "tip": "물 전량을 먼저 넣은 뒤 원두를 붓고 살짝 잠기게 젓기"
      },
      {
        "label": "침출 대기",
        "durationSec": 100,
        "waterRatio": 0,
        "tip": "총 2분 도달까지 안정 침출"
      },
      {
        "label": "배수 & 완료",
        "durationSec": 50,
        "waterRatio": 0,
        "tip": "서버에 올려 깔끔하게 배수 (막힘 없음)"
      }
    ]
  },
  {
    "id": "r_sd_official",
    "title": "심플드립 공식 3단 샤워",
    "category": "drip",
    "dripTier": "official",
    "brewer": "universal_pour",
    "pourMethod": "simpledrip",
    "compatibleBrewers": [
      "bluebottle",
      "kalita155",
      "kalita185",
      "v60"
    ],
    "grindZone": "drip_med_fine",
    "doseG": 15,
    "sweetSpotRangeG": [14, 16],
    "doseReason": "심플드립 상단 물통 한계(최대 250ml) 안에서 1:16 비율(240ml)을 넘침 없이 안정 추출하는 최적 용량",
    "ratio": 16,
    "tempC": 95,
    "grindNote": "중세분쇄 (초저교반 보정)",
    "guideUrl": "https://www.bunacoffee.co.za/products/timemore-simpledrip-pour-over-water-dropper",
    "guideLabel": "TIMEMORE SimpleDrip 공식 가이드",
    "techniques": [
      "simpledrip",
      "bloom_swirl"
    ],
    "desc": "V60·블루보틀·칼리타 위에 13홀 샤워 어시스트를 올려 3단계 초저교반 균일 추출",
    "steps": [
      {
        "label": "1차 뜸 들이기 (심플드립 샤워)",
        "durationSec": 40,
        "waterRatio": 0.1875,
        "tip": "드리퍼 위에 심플드립을 올리고 45g을 부어 고르게 적신 뒤 40초 대기"
      },
      {
        "label": "2차 메인 샤워 푸어",
        "durationSec": 45,
        "waterRatio": 0.4167,
        "tip": "심플드립 상단에 100g을 채워 13홀 샤워로 부드럽게 추출 (수온 손실 보정 95°C)"
      },
      {
        "label": "3차 마무리 샤워 & 배수",
        "durationSec": 65,
        "waterRatio": 0.3958,
        "tip": "남은 95g을 채워 깔끔한 클린컵으로 마무리 후 완전 배수"
      }
    ]
  },
  {
    "id": "r_sd_beginner",
    "title": "심플드립 원푸어 오토 샤워",
    "category": "drip",
    "dripTier": "beginner",
    "brewer": "universal_pour",
    "pourMethod": "simpledrip",
    "compatibleBrewers": [
      "bluebottle",
      "kalita155",
      "kalita185",
      "v60"
    ],
    "grindZone": "drip_med_fine",
    "doseG": 15,
    "sweetSpotRangeG": [13, 15],
    "doseReason": "뜸 45g 후 남은 195g을 심플드립(250ml 한계)에 한 번에 다 부어 자동 추출할 수 있는 마지노선 스윗스팟",
    "ratio": 16,
    "tempC": 95,
    "grindNote": "중세분쇄 (구즈넥 불필요)",
    "guideUrl": "https://thecupculture.com/products/timemore-simpledrip-brew-assist",
    "guideLabel": "SimpleDrip 초간편 오토 추출 가이드",
    "techniques": [
      "simpledrip"
    ],
    "desc": "구즈넥 주전자·물줄기 기술 없이 드리퍼 위 심플드립에 한 번에 물을 채워 완성하는 최강 재현성 레시피",
    "steps": [
      {
        "label": "뜸 들이기 (오토 샤워)",
        "durationSec": 35,
        "waterRatio": 0.1875,
        "tip": "심플드립에 45g을 일반 전기포트나 컵으로 가볍게 부어 35초 뜸 들이기"
      },
      {
        "label": "전량 원푸어 오토 샤워 & 배수",
        "durationSec": 105,
        "waterRatio": 0.8125,
        "tip": "남은 물 195g을 심플드립(최대 250ml)에 한 번에 채운 뒤 자동으로 다 빠질 때까지 대기"
      }
    ]
  },
  {
    "id": "r_sd_champ",
    "title": "하이브리드 블룸 + 심플드립 클린컵",
    "category": "drip",
    "dripTier": "championship",
    "brewer": "universal_pour",
    "pourMethod": "simpledrip",
    "compatibleBrewers": [
      "bluebottle",
      "kalita155",
      "kalita185",
      "v60"
    ],
    "grindZone": "drip_med_fine",
    "doseG": 15,
    "sweetSpotRangeG": [14, 16],
    "doseReason": "직접 블룸 50g + 심플드립 100g×2회 샤워(총 250ml)가 정확히 맞아떨어지는 클린컵 황금 도징",
    "ratio": 16.7,
    "tempC": 96,
    "grindNote": "중세분쇄 (약배전 선명도 극대화)",
    "guideUrl": "https://www.bunacoffee.co.za/products/timemore-simpledrip-pour-over-water-dropper",
    "guideLabel": "SimpleDrip 하이브리드 브루잉 가이드",
    "techniques": [
      "bloom_swirl",
      "simpledrip"
    ],
    "desc": "1차 드리퍼 직접 블룸+스월링으로 탄산을 뺀 뒤 심플드립 초저교반 샤워로 단맛·향미 선명도 극대화",
    "steps": [
      {
        "label": "직접 블룸 & 2회 스월링",
        "durationSec": 45,
        "waterRatio": 0.2,
        "tip": "심플드립을 올리기 전 드리퍼에 직접 50g을 붓고 2회 부드럽게 스월링 후 45초 대기"
      },
      {
        "label": "심플드립 1차 클린 샤워",
        "durationSec": 40,
        "waterRatio": 0.4,
        "tip": "드리퍼 위에 심플드립을 얹고 96°C 물 100g을 채워 미분 교반 없이 산미·단맛 추출"
      },
      {
        "label": "심플드립 2차 피니시 샤워",
        "durationSec": 55,
        "waterRatio": 0.4,
        "tip": "수위가 절반 내려오면 남은 100g을 채워 떫은맛 ZERO 클린컵으로 마무리"
      }
    ]
  },
  {
    "id": "r_esp_classic",
    "title": "클래식 에스프레소",
    "category": "espresso",
    "espTier": "classic",
    "brewer": "espresso",
    "grindZone": "esp_std",
    "doseG": 18,
    "sweetSpotRangeG": [17, 19],
    "doseReason": "58mm 더블 바스켓 헤드스페이스를 채워 9bar 압력 저항과 단맛·크레마 밀도를 완성하는 정량 (51mm는 15g)",
    "ratio": 2,
    "tempC": 93,
    "targetMinSec": 25,
    "targetMaxSec": 32,
    "pressureNote": "9 bar 일정압",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "에스프레소 표준 미세 분쇄",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "에스프레소 프리인퓨전·추출 가이드",
    "techniques": [
      "espresso_prep"
    ],
    "desc": "단맛·산미·바디감이 조화를 이루는 1:2 스탠다드 9bar 더블샷",
    "phases": [
      {
        "label": "저압 프리인퓨전 (퍽 습윤)",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "9 bar 본 추출 (밸런스)",
        "startSec": 6,
        "endSec": 28,
        "pressure": "9 bar"
      }
    ]
  },
  {
    "id": "r_esp_ristretto",
    "title": "리스트레토",
    "category": "espresso",
    "espTier": "classic",
    "brewer": "espresso",
    "grindZone": "esp_fine",
    "doseG": 18,
    "sweetSpotRangeG": [18, 20],
    "doseReason": "1:1.5 짧은 농축 추출에서 시럽 같은 점성과 묵직한 바디감을 확보하는 더블 도징 (51mm는 15~16g)",
    "ratio": 1.5,
    "tempC": 92,
    "targetMinSec": 24,
    "targetMaxSec": 30,
    "pressureNote": "9 bar · 고농도",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "클래식보다 소폭 곱게 (극세)",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "에스프레소 추출 비율 가이드",
    "techniques": [
      "espresso_prep"
    ],
    "desc": "진하고 시럽 같은 바디감과 묵직한 단맛 · 초콜릿 뉘앙스 강조",
    "phases": [
      {
        "label": "저압 프리인퓨전",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "9 bar 농축 추출 (1:1.5)",
        "startSec": 6,
        "endSec": 27,
        "pressure": "9 bar"
      }
    ]
  },
  {
    "id": "r_esp_lungo",
    "title": "룽고",
    "category": "espresso",
    "espTier": "classic",
    "brewer": "espresso",
    "grindZone": "esp_coarse",
    "doseG": 18,
    "sweetSpotRangeG": [17, 18.5],
    "doseReason": "1:2.7 롱 추출 후반부의 과다추출·떫은맛을 억제하면서 화사한 향미를 뽑아내는 표준 도징 (51mm는 15g)",
    "ratio": 2.7,
    "tempC": 93,
    "targetMinSec": 28,
    "targetMaxSec": 36,
    "pressureNote": "8~9 bar · 롱 비율",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "클래식보다 소폭 굵게",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "에스프레소 비율·추출 가이드",
    "techniques": [
      "espresso_prep"
    ],
    "desc": "약배전 싱글오리진의 화사한 산미와 여운을 길게 뽑아내는 1:2.7 추출",
    "phases": [
      {
        "label": "저압 프리인퓨전",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "8~9 bar 롱 추출 (1:2.7)",
        "startSec": 6,
        "endSec": 32,
        "pressure": "8~9 bar"
      }
    ]
  },
  {
    "id": "r_esp_turbo",
    "title": "터보 샷 (Turbo Shot)",
    "category": "espresso",
    "espTier": "specialty",
    "brewer": "espresso",
    "grindZone": "esp_coarse",
    "doseG": 18,
    "sweetSpotRangeG": [17, 19],
    "doseReason": "굵은 분쇄 + 6bar 고속 추출(15~20초)에서도 퍽 두께를 유지해 채널링 없이 고수율을 내는 용량 (51mm는 15g)",
    "ratio": 3,
    "tempC": 93,
    "targetMinSec": 15,
    "targetMaxSec": 20,
    "pressureNote": "6 bar 저압 고속",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "에스프레소 대비 눈에 띄게 굵게",
    "guideUrl": "https://noto-studio.de/blogs/news/turbo-shot-espresso-pressure",
    "guideLabel": "터보 샷 6bar 완벽 가이드",
    "techniques": [
      "espresso_turbo",
      "espresso_prep"
    ],
    "desc": "굵은 분쇄 + 6bar 저압 + 15~20초 고속 추출로 채널링 없이 높은 수율과 단맛 구현",
    "phases": [
      {
        "label": "빠른 퍽 습윤",
        "startSec": 0,
        "endSec": 3,
        "pressure": "3 bar"
      },
      {
        "label": "6 bar 고속 본 추출 (1:3)",
        "startSec": 3,
        "endSec": 17,
        "pressure": "6 bar"
      }
    ]
  },
  {
    "id": "r_esp_blooming",
    "title": "블루밍 에스프레소 (Blooming)",
    "category": "espresso",
    "espTier": "specialty",
    "brewer": "espresso",
    "grindZone": "esp_fine",
    "doseG": 18,
    "sweetSpotRangeG": [18, 19.5],
    "doseReason": "약배전 원두의 낮은 용해도와 12초 블룸 후 퍽 저항 감소를 보완하기 위해 18~19g 도징이 유리 (51mm는 15g)",
    "ratio": 2.5,
    "tempC": 93,
    "targetMinSec": 34,
    "targetMaxSec": 44,
    "pressureNote": "블룸 12초 → 8~9 bar",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "표준보다 소폭 곱게 (긴 뜸 들이기)",
    "guideUrl": "https://www.moustachecoffeeclub.com/blog/blooming-espresso",
    "guideLabel": "블루밍 에스프레소 공식 가이드",
    "techniques": [
      "espresso_bloom",
      "espresso_prep"
    ],
    "desc": "12초간 퍽을 촉촉히 적셔 뜸 들인 뒤 추출 · 약배전 단맛과 과일 향미 폭발",
    "phases": [
      {
        "label": "저압 습윤 (첫 방울 직전)",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "블룸 휴지 (뜸 들이기)",
        "startSec": 6,
        "endSec": 18,
        "pressure": "0~2 bar"
      },
      {
        "label": "본 추출 (1:2.5)",
        "startSec": 18,
        "endSec": 38,
        "pressure": "8~9 bar"
      }
    ]
  },
  {
    "id": "r_esp_slayer",
    "title": "슬레이어 롱 프리인퓨전",
    "category": "espresso",
    "espTier": "specialty",
    "brewer": "espresso",
    "grindZone": "esp_fine",
    "doseG": 18,
    "sweetSpotRangeG": [18, 19.5],
    "doseReason": "10초 저압 프리인퓨전 동안 퍽 전체가 무너지지 않고 균일하게 습윤되는 탄탄한 퍽 두께 (51mm는 15g)",
    "ratio": 2.2,
    "tempC": 93,
    "targetMinSec": 32,
    "targetMaxSec": 40,
    "pressureNote": "저압 PI 10초 → 9 bar",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "표준보다 미세하게 곱게",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "롱 프리인퓨전 완벽 가이드",
    "techniques": [
      "espresso_slayer",
      "espresso_prep"
    ],
    "desc": "브레빌 920 저압 프리인퓨전(10초)에 최적 · 실키한 크레마와 진한 시럽 단맛",
    "phases": [
      {
        "label": "저유량 롱 프리인퓨전",
        "startSec": 0,
        "endSec": 10,
        "pressure": "2~3 bar"
      },
      {
        "label": "9 bar 피크 추출 (1:2.2)",
        "startSec": 10,
        "endSec": 35,
        "pressure": "9 bar"
      }
    ]
  },
  {
    "id": "r_esp_declining",
    "title": "수동 감압 프로파일링 (팝앤프레스 추천)",
    "category": "espresso",
    "espTier": "specialty",
    "brewer": "espresso",
    "grindZone": "esp_std",
    "doseG": 15,
    "sweetSpotRangeG": [14, 16],
    "doseReason": "팝앤프레스 51mm 바스켓 엄격 권장량(14~16g) · 18g 초과 시 피스톤 과부하 및 스크린 간섭이 발생하므로 15g이 최적",
    "ratio": 2.2,
    "tempC": 95,
    "targetMinSec": 26,
    "targetMaxSec": 33,
    "pressureNote": "PI 5초 → 8 bar → 5 bar 감압",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "51mm 싱글월 표준 미세 분쇄",
    "guideUrl": "https://abrahamcoffee.com/product/%EC%B6%94%EA%B0%80%EC%88%98%EB%9F%89-%ED%8C%9D%EC%95%A4%ED%94%84%EB%A0%88%EC%8A%A4ver2-%EB%B8%94%EB%9E%99/535/category/70/display/1/",
    "guideLabel": "팝앤프레스 Ver.2 공식 페이지",
    "techniques": [
      "espresso_declining",
      "espresso_prep"
    ],
    "desc": "초반 8bar 피크 후 후반 5bar로 힘을 서서히 빼며 떫은맛 없이 달콤하게 마무리",
    "phases": [
      {
        "label": "수동 저압 프리인퓨전",
        "startSec": 0,
        "endSec": 5,
        "pressure": "2 bar"
      },
      {
        "label": "8 bar 피크 프레스",
        "startSec": 5,
        "endSec": 18,
        "pressure": "8 bar"
      },
      {
        "label": "5 bar 부드러운 감압 마무리",
        "startSec": 18,
        "endSec": 28,
        "pressure": "5 bar ↘"
      }
    ]
  },
  {
    "id": "r_esp_allonge",
    "title": "알론제 필터 스타일 (Allongé)",
    "category": "espresso",
    "espTier": "specialty",
    "brewer": "espresso",
    "grindZone": "esp_coarse",
    "doseG": 18,
    "sweetSpotRangeG": [16.5, 18.5],
    "doseReason": "1:4.2 대용량 워터 패스에서도 깔끔한 티 라이크 클린컵을 유지하는 스페셜티 도징 (51mm는 14~15g)",
    "ratio": 4.2,
    "tempC": 94,
    "targetMinSec": 26,
    "targetMaxSec": 34,
    "pressureNote": "5~6 bar · 1:4.2 롱 추출",
    "bypassWaterMl": 0,
    "waterOrder": "none",
    "grindNote": "터보/룽고 구간 (굵은 에스프레소)",
    "guideUrl": "https://noto-studio.de/blogs/news/turbo-shot-espresso-pressure",
    "guideLabel": "저압·롱비율 스페셜티 추출 해설",
    "techniques": [
      "espresso_allonge",
      "espresso_turbo"
    ],
    "desc": "에스프레소 머신으로 드립처럼 깔끔하고 화사한 1:4.2 한 잔을 바로 뽑아내는 기법",
    "phases": [
      {
        "label": "저압 습윤",
        "startSec": 0,
        "endSec": 4,
        "pressure": "2 bar"
      },
      {
        "label": "5~6 bar 롱 클라리티 추출",
        "startSec": 4,
        "endSec": 30,
        "pressure": "5~6 bar"
      }
    ]
  },
  {
    "id": "r_esp_americano",
    "title": "아메리카노",
    "category": "espresso",
    "espTier": "drink",
    "brewer": "espresso",
    "grindZone": "esp_std",
    "doseG": 18,
    "sweetSpotRangeG": [17.5, 19],
    "doseReason": "물 130ml 희석 후에도 커피 중심축과 고소한 단맛이 밍밍해지지 않는 58mm 더블샷 기준량 (51mm는 15g)",
    "ratio": 2,
    "tempC": 93,
    "targetMinSec": 25,
    "targetMaxSec": 32,
    "pressureNote": "9 bar → 후(後)가수",
    "bypassWaterMl": 130,
    "waterOrder": "shot_first",
    "grindNote": "에스프레소 표준 분쇄",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "에스프레소 베이스 추출 가이드",
    "techniques": [
      "longblack_order",
      "espresso_prep"
    ],
    "desc": "샷을 먼저 추출한 뒤 물(또는 얼음+찬물)을 부어 부드럽고 깔끔하게 즐기는 방식",
    "phases": [
      {
        "label": "저압 프리인퓨전",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "9 bar 샷 추출 → 물 희석",
        "startSec": 6,
        "endSec": 28,
        "pressure": "9 bar"
      }
    ]
  },
  {
    "id": "r_esp_longblack",
    "title": "롱블랙 (Long Black)",
    "category": "espresso",
    "espTier": "drink",
    "brewer": "espresso",
    "grindZone": "esp_std",
    "doseG": 18,
    "sweetSpotRangeG": [18, 19],
    "doseReason": "선가수 100ml 위에 샷을 얹을 때 두꺼운 크레마 층과 응축된 아로마를 살리는 표준 도징 (51mm는 15g)",
    "ratio": 2,
    "tempC": 93,
    "targetMinSec": 25,
    "targetMaxSec": 32,
    "pressureNote": "선(先)가수 → 9 bar 추출",
    "bypassWaterMl": 100,
    "waterOrder": "water_first",
    "grindNote": "에스프레소 표준 분쇄",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "에스프레소 베이스 추출 가이드",
    "techniques": [
      "longblack_order",
      "espresso_prep"
    ],
    "desc": "잔에 물을 먼저 담고 그 위에 샷을 추출해 풍성한 크레마와 진한 아로마를 보존",
    "phases": [
      {
        "label": "저압 프리인퓨전 (물 잔 아래 배치)",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "9 bar 물 위 직접 추출 (크레마 유지)",
        "startSec": 6,
        "endSec": 28,
        "pressure": "9 bar"
      }
    ]
  },
  {
    "id": "r_esp_flatwhite",
    "title": "플랫화이트 · 라떼 베이스",
    "category": "espresso",
    "espTier": "drink",
    "brewer": "espresso",
    "grindZone": "esp_fine",
    "doseG": 18,
    "sweetSpotRangeG": [18, 19.5],
    "doseReason": "우유 단백질·유당을 뚫고 초콜릿·캐러멜 풍미가 선명하게 올라오도록 밀도를 높인 베이스 도징 (51mm는 15.5g)",
    "ratio": 1.6,
    "tempC": 92,
    "targetMinSec": 25,
    "targetMaxSec": 31,
    "pressureNote": "9 bar · 리스트레토 베이스",
    "bypassWaterMl": 150,
    "waterOrder": "milk_after",
    "grindNote": "클래식보다 소폭 곱게 (밀도 강화)",
    "guideUrl": "https://www.brewedbarista.com/guides/espresso-pre-infusion-complete-guide",
    "guideLabel": "라떼·플랫화이트 베이스 가이드",
    "techniques": [
      "milk_base",
      "espresso_prep"
    ],
    "desc": "우유(60~65°C)와 만났을 때 초콜릿·고소함이 가장 잘 살아나는 1:1.6 베이스 샷",
    "phases": [
      {
        "label": "저압 프리인퓨전",
        "startSec": 0,
        "endSec": 6,
        "pressure": "2~3 bar"
      },
      {
        "label": "9 bar 진한 베이스 추출 → 스팀 밀크",
        "startSec": 6,
        "endSec": 27,
        "pressure": "9 bar"
      }
    ]
  }
];
