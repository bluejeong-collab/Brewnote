import type { TechniqueGuide } from "../types";

export const POUR_TECHNIQUES: Record<string, TechniqueGuide> = {
  "bloom_swirl": {
    "title": "뜸 들이기 & 스월링 (Bloom & Swirl)",
    "summary": "원두 무게의 2~3배 물로 가스를 빼주고, 드리퍼를 부드럽게 2회 돌려 마른 덩어리를 없앱니다.",
    "steps": [
      "중앙에서 나선형으로 천천히 원두 전체를 적십니다.",
      "물을 붓고 5~10초 내 드리퍼를 수평으로 2회 가볍게 회전(스월링)합니다.",
      "탄산가스가 빠지며 표면이 안정될 때까지 35~45초 대기합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><circle cx=\"60\" cy=\"36\" r=\"26\" fill=\"none\" stroke=\"rgba(255,255,255,0.14)\" stroke-width=\"1.5\"/><path d=\"M40 36 A20 20 0 1 1 78 44\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\"/><polygon points=\"75,47 83,45 78,39\" fill=\"var(--bn-accent)\"/><circle cx=\"60\" cy=\"36\" r=\"5\" fill=\"rgba(255,255,255,0.2)\"/></svg>"
  },
  "spiral": {
    "title": "나선형 푸어 (Spiral / Concentric Pour)",
    "summary": "중앙에서 시작해 천천히 동심원을 그리며 외곽으로 넓혔다가 다시 중앙으로 돌아오는 표준 기법입니다.",
    "steps": [
      "주전자 노즐은 커피 수면에서 3~5cm 높이로 낮게 유지합니다.",
      "필터 종이 벽면에 직접 닿지 않게 안쪽 80% 영역까지만 원을 그립니다.",
      "일정한 굵기의 물줄기(약 4~6g/s)로 천천히 회전해 균일 추출을 유도합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><circle cx=\"60\" cy=\"36\" r=\"26\" fill=\"none\" stroke=\"rgba(255,255,255,0.12)\" stroke-width=\"1.5\"/><path d=\"M60 36 m0 0 a4 4 0 1 1 4 4 a8 8 0 1 1 -10 -4 a14 14 0 1 1 18 4 a20 20 0 1 1 -26 -6\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>"
  },
  "center": {
    "title": "중앙 집중 푸어 (Center Pour)",
    "summary": "드리퍼 한가운데 동전 크기 영역에만 조용히 물을 부어 교반을 최소화하고 단맛·바디감을 살립니다.",
    "steps": [
      "수면 가까이에서 가는 물줄기로 중앙에만 수직으로 붓습니다.",
      "미분이 벽면으로 밀려나는 현상을 줄여 떫은맛을 방지합니다.",
      "초보자용 안정 레시피나 마무리 푸어 구간에 특히 효과적입니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><circle cx=\"60\" cy=\"36\" r=\"26\" fill=\"none\" stroke=\"rgba(255,255,255,0.12)\" stroke-width=\"1.5\"/><circle cx=\"60\" cy=\"36\" r=\"14\" fill=\"none\" stroke=\"rgba(255,255,255,0.18)\" stroke-dasharray=\"3 3\" stroke-width=\"1.2\"/><circle cx=\"60\" cy=\"36\" r=\"5\" fill=\"var(--bn-accent)\"/><circle cx=\"60\" cy=\"36\" r=\"9\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"1.5\" opacity=\"0.5\"/></svg>"
  },
  "pulse": {
    "title": "다단 펄스 푸어 (Pulse Pour)",
    "summary": "물을 3~5회 나누어 부어 드리퍼 내부 온도를 높게 유지하고 추출 수율과 선명도를 끌어올립니다.",
    "steps": [
      "이전 푸어의 수위가 1/2~1/3 내려왔을 때 다음 푸어를 시작합니다.",
      "짧고 리드미컬하게 나누어 부어 약배전 원두의 향미를 선명하게 뽑습니다.",
      "마지막 푸어 직후 가볍게 탭하거나 1회 스월링해 커피 베드를 평탄화합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><path d=\"M12 56 L28 24 L42 48 L58 22 L72 46 L88 22 L106 54\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><line x1=\"10\" y1=\"58\" x2=\"110\" y2=\"58\" stroke=\"rgba(255,255,255,0.15)\" stroke-width=\"1\"/></svg>"
  },
  "four_six": {
    "title": "4:6 분할 제어 (Tetsu Kasuya 4:6)",
    "summary": "총 물량의 전반 40%로 산미·단맛 밸런스를, 후반 60%의 분할 횟수로 농도를 조절하는 챔피언십 기법입니다.",
    "steps": [
      "반드시 평소보다 굵게(중굵은 분쇄) 갈아 매 푸어 후 물이 완전히 빠지도록 합니다.",
      "전반 40%: 1차 물량을 줄이고 2차를 늘리면 단맛↑, 1차를 늘리면 산미↑.",
      "후반 60%: 2회로 나누면 가볍게, 3회로 나누면 진한 농도로 완성됩니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><rect x=\"14\" y=\"24\" width=\"36\" height=\"24\" rx=\"4\" fill=\"var(--bn-accent-soft)\" stroke=\"var(--bn-accent)\" stroke-width=\"1.5\"/><rect x=\"56\" y=\"24\" width=\"50\" height=\"24\" rx=\"4\" fill=\"rgba(255,255,255,0.05)\" stroke=\"rgba(255,255,255,0.22)\" stroke-width=\"1.5\"/><text x=\"32\" y=\"40\" text-anchor=\"middle\" fill=\"#F5F5F3\" font-size=\"11\" font-weight=\"600\">40%</text><text x=\"81\" y=\"40\" text-anchor=\"middle\" fill=\"#A0A0A8\" font-size=\"11\" font-weight=\"600\">60%</text></svg>"
  },
  "water_first": {
    "title": "워터 퍼스트 침출 (Water-First Immersion)",
    "summary": "클레버에 뜨거운 물을 먼저 붓고 분쇄 원두를 나중에 넣어 미분이 필터를 막는 현상을 없앱니다.",
    "steps": [
      "필터 린싱 후 드리퍼에 목표 물량 전부를 먼저 붓습니다.",
      "분쇄된 원두를 물 위에 붓고 스푼으로 가볍게 3~4회 저어 적십니다.",
      "2분 침출 후 서버에 올려 배수하면 누구나 균일한 맛을 얻습니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><path d=\"M34 16 L86 16 L76 54 L44 54 Z\" fill=\"none\" stroke=\"rgba(255,255,255,0.25)\" stroke-width=\"1.6\"/><path d=\"M39 30 L81 30 L76 54 L44 54 Z\" fill=\"var(--bn-accent-soft)\"/><line x1=\"40\" y1=\"30\" x2=\"80\" y2=\"30\" stroke=\"var(--bn-accent)\" stroke-width=\"2\"/></svg>"
  },
  "simpledrip": {
    "title": "TIMEMORE SimpleDrip (13홀 샤워 어시스트)",
    "summary": "드리퍼(V60·블루보틀·칼리타·B75 등) 위에 250ml 13-홀 어시스트를 올려 초저교반으로 일정하게 샤워 추출합니다.",
    "steps": [
      "심플드립 본체를 거치며 물 온도가 약 2~3°C 식으므로 평소보다 +2~3°C 높게(94~96°C) 준비하세요.",
      "교반이 극도로 적어 떫은맛이 거의 없으므로 분쇄도를 한 단계 곱게(중세분쇄) 맞추면 단맛이 확 살아납니다.",
      "구즈넥 주전자 기술 없이도 매번 완벽히 동일한 클린컵과 평탄한 커피 베드를 재현할 수 있습니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><rect x=\"34\" y=\"8\" width=\"52\" height=\"16\" rx=\"3\" fill=\"var(--bn-accent-soft)\" stroke=\"var(--bn-accent)\" stroke-width=\"1.4\"/><line x1=\"44\" y1=\"26\" x2=\"44\" y2=\"38\" stroke=\"var(--bn-accent)\" stroke-dasharray=\"2 2\" stroke-width=\"1.4\"/><line x1=\"54\" y1=\"26\" x2=\"54\" y2=\"38\" stroke=\"var(--bn-accent)\" stroke-dasharray=\"2 2\" stroke-width=\"1.4\"/><line x1=\"66\" y1=\"26\" x2=\"66\" y2=\"38\" stroke=\"var(--bn-accent)\" stroke-dasharray=\"2 2\" stroke-width=\"1.4\"/><line x1=\"76\" y1=\"26\" x2=\"76\" y2=\"38\" stroke=\"var(--bn-accent)\" stroke-dasharray=\"2 2\" stroke-width=\"1.4\"/><path d=\"M30 40 L90 40 L74 64 L46 64 Z\" fill=\"none\" stroke=\"rgba(255,255,255,0.24)\" stroke-width=\"1.5\"/><line x1=\"42\" y1=\"54\" x2=\"78\" y2=\"54\" stroke=\"rgba(255,255,255,0.35)\" stroke-width=\"1.5\"/></svg>"
  },
  "longblack_order": {
    "title": "롱블랙 vs 아메리카노 가수 순서",
    "summary": "물과 에스프레소를 합치는 순서만으로 크레마 보존량과 첫 모금의 아로마 인상이 크게 달라집니다.",
    "steps": [
      "롱블랙(물 먼저): 잔에 90°C 물(90~120ml)을 먼저 담고, 그 위에 샷을 추출해 크레마 층을 온전히 보존합니다.",
      "아메리카노(샷 먼저): 샷을 추출한 뒤 뜨거운 물(120~150ml)을 부어 크레마를 섞어 부드럽고 깔끔하게 마십니다.",
      "아이스 롱블랙도 얼음+찬물 위에 샷을 추출하면 층이 예쁘고 향이 진합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><rect x=\"22\" y=\"18\" width=\"28\" height=\"38\" rx=\"4\" fill=\"none\" stroke=\"rgba(255,255,255,0.22)\" stroke-width=\"1.5\"/><rect x=\"24\" y=\"28\" width=\"24\" height=\"26\" rx=\"2\" fill=\"rgba(255,255,255,0.08)\"/><rect x=\"24\" y=\"22\" width=\"24\" height=\"7\" rx=\"2\" fill=\"var(--bn-accent)\"/><text x=\"36\" y=\"66\" text-anchor=\"middle\" fill=\"#A0A0A8\" font-size=\"9\">롱블랙</text><rect x=\"70\" y=\"18\" width=\"28\" height=\"38\" rx=\"4\" fill=\"none\" stroke=\"rgba(255,255,255,0.22)\" stroke-width=\"1.5\"/><rect x=\"72\" y=\"24\" width=\"24\" height=\"30\" rx=\"2\" fill=\"var(--bn-accent-soft)\"/><text x=\"84\" y=\"66\" text-anchor=\"middle\" fill=\"#A0A0A8\" font-size=\"9\">아메리카노</text></svg>"
  },
  "espresso_prep": {
    "title": "에스프레소 퍽 프렙 & 프리인퓨전",
    "summary": "균일한 도징·분배(WDT)·수평 탬핑과 저압 프리인퓨전이 채널링을 방지하고 단맛을 극대화합니다.",
    "steps": [
      "WDT(칠침봉)로 바스켓 바닥까지 뭉친 가루를 고르게 풀어줍니다.",
      "수평을 유지해 일정한 힘으로 탬핑합니다 (브레빌 58mm / 팝앤프레스 51mm).",
      "5~7초 저압 프리인퓨전으로 퍽을 적신 뒤 본압 추출로 이어가면 신맛·쓴맛 혼재가 줄어듭니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><rect x=\"24\" y=\"20\" width=\"72\" height=\"14\" rx=\"3\" fill=\"rgba(255,255,255,0.08)\" stroke=\"rgba(255,255,255,0.22)\"/><path d=\"M46 36 L46 52 M60 36 L60 56 M74 36 L74 52\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>"
  },
  "espresso_bloom": {
    "title": "블루밍 에스프레소 (Blooming Espresso)",
    "summary": "저압(2~3bar)으로 퍽을 충분히 적신 뒤 10~15초간 휴지(블룸)를 거쳐 추출하는 현대 스페셜티 대표 기법입니다.",
    "steps": [
      "약배전·중약배전 싱글오리진의 단맛과 과일 산미를 필터 커피처럼 선명하게 뽑아냅니다.",
      "브레빌 920: 프리인퓨전 시간을 12~15초(저압 55~60%)로 길게 설정해 활용합니다.",
      "팝앤프레스 Ver.2: 첫 방울이 맺힐 정도로 살짝 가압 후 10초 멈췄다가 부드럽게 끝까지 프레스합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><line x1=\"12\" y1=\"56\" x2=\"110\" y2=\"56\" stroke=\"rgba(255,255,255,0.14)\" stroke-width=\"1\"/><path d=\"M14 56 L24 40 L34 40 L38 50 L62 50 L70 18 L96 22 L106 56\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"50\" y=\"45\" text-anchor=\"middle\" fill=\"#A4A4AC\" font-size=\"8\">블룸 12s</text><text x=\"83\" y=\"15\" text-anchor=\"middle\" fill=\"#F5F5F3\" font-size=\"8\">8~9 bar</text></svg>"
  },
  "espresso_turbo": {
    "title": "터보 샷 (Turbo Shot · 6 bar 고속 추출)",
    "summary": "기존보다 확실히 굵게 갈고 6 bar 안팎의 낮은 압력으로 15~20초 만에 1:3 비율을 뽑아내는 과학적 고수율 기법입니다.",
    "steps": [
      "지나치게 고운 분쇄로 생기는 채널링과 미분 막힘을 원천 차단해 맛 편차가 거의 없습니다.",
      "바디감은 클래식보다 가볍지만, 단맛과 향미 투명도(Clarity)가 압도적으로 뛰어납니다.",
      "브레빌 920이나 팝앤프레스 Ver.2 모두 분쇄도만 굵게 올리면 쉽게 성공할 수 있습니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><line x1=\"12\" y1=\"56\" x2=\"110\" y2=\"56\" stroke=\"rgba(255,255,255,0.14)\" stroke-width=\"1\"/><path d=\"M14 56 L24 30 L74 30 L84 56\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"49\" y=\"24\" text-anchor=\"middle\" fill=\"#F5F5F3\" font-size=\"8\">6 bar · 15~20s (1:3)</text></svg>"
  },
  "espresso_slayer": {
    "title": "슬레이어 스타일 롱 프리인퓨전 (Long PI)",
    "summary": "8~10초간 아주 낮은 유량·압력으로 퍽 전체를 완전히 적신 뒤 9 bar로 추출해 시럽 같은 질감을 만듭니다.",
    "steps": [
      "브레빌 920의 저압 프리인퓨전(10초 설정) 기능과 궁합이 가장 뛰어난 프로토콜입니다.",
      "퍽이 충분히 젖어 투과성이 높아지므로 기존보다 소폭 더 곱게 갈아 높은 수율을 얻을 수 있습니다.",
      "초콜릿·견과류 계열의 중배전/중강배전 원두에서 벨벳 같은 크레마와 단맛을 극대화합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><line x1=\"12\" y1=\"56\" x2=\"110\" y2=\"56\" stroke=\"rgba(255,255,255,0.14)\" stroke-width=\"1\"/><path d=\"M14 56 L22 44 L54 44 L62 18 L98 18 L106 56\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"38\" y=\"39\" text-anchor=\"middle\" fill=\"#A4A4AC\" font-size=\"8\">저압 PI 10s</text><text x=\"80\" y=\"14\" text-anchor=\"middle\" fill=\"#F5F5F3\" font-size=\"8\">9 bar</text></svg>"
  },
  "espresso_declining": {
    "title": "수동 감압 프로파일링 (Lever / Declining)",
    "summary": "초반 8~9 bar 피크 압력으로 단맛을 끌어낸 뒤, 후반부로 갈수록 압력을 5 bar 이하로 서서히 낮춰 떫은맛을 차단합니다.",
    "steps": [
      "팝앤프레스 Ver.2 같은 수동 압력 추출기에서 손끝 감각으로 구현할 수 있는 최고의 기법입니다.",
      "0~5초: 가볍게 눌러 프리인퓨전 → 5~18초: 일정한 힘으로 8 bar 피크 유지.",
      "18~28초: 추출 후반부 힘을 서서히 빼며 5 bar 감압으로 마무리하면 깔끔한 여운이 남습니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><line x1=\"12\" y1=\"56\" x2=\"110\" y2=\"56\" stroke=\"rgba(255,255,255,0.14)\" stroke-width=\"1\"/><path d=\"M14 56 L22 44 L34 44 L44 18 L60 20 L104 42 L108 56\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"48\" y=\"14\" text-anchor=\"middle\" fill=\"#F5F5F3\" font-size=\"8\">8 bar 피크</text><text x=\"84\" y=\"30\" text-anchor=\"middle\" fill=\"#A4A4AC\" font-size=\"8\">점진 감압 ↘</text></svg>"
  },
  "espresso_allonge": {
    "title": "알론제 / 필터 스타일 샷 (Allongé · 1:4.2)",
    "summary": "에스프레소 머신으로 드립 커피 같은 깔끔함과 꽃·과일 향을 뽑아내는 롱 비율(1:4~1:5) 고수율 추출입니다.",
    "steps": [
      "룽고·터보 구간으로 굵게 분쇄해 28~35초 내에 1:4.2(예: 18g → 75g)까지 길게 뽑습니다.",
      "아메리카노처럼 물을 따로 타지 않아도 한 잔 자체로 풍미가 선명하고 쥬시합니다.",
      "약배전 에티오피아·케냐·게이샤 원두를 에스프레소 머신으로 즐길 때 강력 추천합니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><line x1=\"12\" y1=\"56\" x2=\"110\" y2=\"56\" stroke=\"rgba(255,255,255,0.14)\" stroke-width=\"1\"/><path d=\"M14 56 L22 32 L100 32 L106 56\" fill=\"none\" stroke=\"var(--bn-accent)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"61\" y=\"25\" text-anchor=\"middle\" fill=\"#F5F5F3\" font-size=\"8\">5~6 bar · 1:4.2 롱 추출</text></svg>"
  },
  "milk_base": {
    "title": "플랫화이트 · 라떼 베이스 추출 가이드",
    "summary": "우유 단맛에 커피 향이 묻히지 않도록 1:1.6 리스트레토 베이스로 밀도 높은 샷을 뽑는 기법입니다.",
    "steps": [
      "18g → 29g(1:1.6) 정도로 진하게 뽑아 우유와 만났을 때 초콜릿·카라멜 뉘앙스가 또렷합니다.",
      "플랫화이트: 우유 130~150ml(얇은 마이크로폼 0.5cm) / 카페라떼: 우유 180~210ml(부드러운 폼 1cm).",
      "스팀 우유 온도는 60~65°C에서 멈춰야 유당의 단맛이 가장 살아납니다."
    ],
    "svg": "<svg viewBox=\"0 0 120 72\" class=\"w-full h-16\"><rect x=\"34\" y=\"16\" width=\"52\" height=\"40\" rx=\"6\" fill=\"none\" stroke=\"rgba(255,255,255,0.22)\" stroke-width=\"1.5\"/><rect x=\"36\" y=\"42\" width=\"48\" height=\"12\" rx=\"2\" fill=\"var(--bn-accent)\"/><rect x=\"36\" y=\"22\" width=\"48\" height=\"19\" rx=\"2\" fill=\"rgba(245,245,243,0.14)\"/><text x=\"60\" y=\"34\" text-anchor=\"middle\" fill=\"#D8D8DE\" font-size=\"8\">스팀 밀크 150ml</text><text x=\"60\" y=\"51\" text-anchor=\"middle\" fill=\"#FFFFFF\" font-size=\"8\">샷 1:1.6</text></svg>"
  }
};
