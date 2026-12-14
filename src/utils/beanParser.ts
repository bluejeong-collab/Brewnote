export interface ParsedBeanInfo {
  name: string;
  roastery: string;
  origin: string;
  process: string;
  roastLevel: string;
  grams: number | '';
  notes: string[];
  sourceUrl: string;
  fromJson?: boolean;
  pageTitle?: string;
  pageSummary?: string;
}

export type FetchSourceMethod = 'jina' | 'microlink' | 'direct' | 'url_only';

export interface BeanFetchResult {
  parsed: ParsedBeanInfo;
  fetched: boolean;
  method: FetchSourceMethod;
  pageTitle?: string;
  pageSummary?: string;
}

const ROASTERY_DOMAIN_MAP: Array<[string, string]> = [
  ['fritz.co.kr', '프릳츠 커피'],
  ['momos.co.kr', '모모스 커피'],
  ['terarosa.com', '테라로사'],
  ['centercoffee.co.kr', '센터커피'],
  ['alegria.co.kr', '알레그리아 커피'],
  ['feltcoffee.com', '펠트 커피'],
  ['namusairo.com', '나무사이로'],
  ['bluebottle', '블루보틀'],
  ['blackroad.co.kr', '블랙로드'],
  ['elcafe.co.kr', '엘카페'],
  ['abrahamcoffee.com', '아브라함커피'],
  ['coffeelibre.kr', '커피리브레'],
  ['beanbrothers.co.kr', '빈브라더스'],
  ['anthracitecoffee.com', '앤트러사이트'],
  ['lowkeycoffee.com', '로우키'],
  ['180coffeeroasters', '180커피로스터스'],
  ['micoffee', '엠아이커피'],
  ['meshcoffee', '메쉬커피'],
  ['hanyakbang', '커피한약방'],
  ['werk.co.kr', '베르크 로스터스'],
  ['deepblue', '딥블루레이크'],
  ['namaste', '나마스테'],
  ['hertzcoffee', '헤르츠커피'],
  ['manufactcoffee', '매뉴팩트커피'],
  ['koffee.kr', '코피'],
  ['blackupcoffee', '블랙업커피'],
  ['coffeegrap', '커피그래피티'],
  ['coffeemontage', '커피몽타주'],
  ['milo', '마일로커피'],
  ['connectscoffee.com', '커넥츠커피'],
  ['roasting', '로스터스']
];

const BEAN_ORIGIN_KEYWORDS: Array<[string, RegExp]> = [
  ['에티오피아', /에티오피아|예가체프|시다모|시다마|구지|게뎁|코체레|ethiopia|yirgacheffe|sidamo|sidama|guji|gedeb/i],
  ['콜롬비아', /콜롬비아|우일라|카우카|나리뇨|톨리마|핑크버번|엘\s*파라이소|colombia|huila|cauca|narino|tolima/i],
  ['과테말라', /과테말라|안티구아|우에우에테낭고|아카테낭고|guatemala|antigua|huehuetenango|acatenango/i],
  ['케냐', /케냐|키리냐가|니에리|엠부|무랑가|kenya|kirinyaga|nyeri|embu/i],
  ['브라질', /브라질|세하도|모지아나|술\s*데\s*미나스|brazil|cerrado|mogiana|sul\s*de\s*minas/i],
  ['코스타리카', /코스타리카|타라주|웨스트\s*밸리|costa\s*rica|tarrazu/i],
  ['파나마', /파나마|보케테|에스메랄다|볼칸|panama|boquete|esmeralda/i],
  ['온두라스', /온두라스|마르칼라|honduras|marcala/i],
  ['엘살바도르', /엘살바도르|산타\s*아나|el\s*salvador/i],
  ['인도네시아', /인도네시아|만델링|수마트라|가요|자바|indonesia|mandheling|sumatra|gayo/i],
  ['르완다', /르완다|키부|rwanda/i],
  ['부룬디', /부룬디|burundi/i],
  ['페루', /페루|카하마르카|peru/i],
  ['예멘', /예멘|모카\s*마타리|yemen/i],
  ['멕시코', /멕시코|치아파스|mexico|chiapas/i],
  ['니카라과', /니카라과|nicaragua/i],
  ['인도', /인도\s*몬순|인도\s*말라바|india\s*monsoon/i],
  ['블렌드', /블렌드|하우스\s*블렌드|에스프레소\s*블렌드|시그니처\s*블렌드|blend/i]
];

const CUP_NOTE_DICTIONARY: Array<[string, RegExp]> = [
  ['자스민', /자스민|재스민|jasmine/i],
  ['베르가못', /베르가못|bergamot/i],
  ['복숭아', /복숭아|백도|황도|천도복숭아|peach|white\s*peach/i],
  ['살구', /살구|apricot/i],
  ['자몽', /자몽|grapefruit/i],
  ['오렌지', /오렌지|만다린|탠저린|감귤|귤|orange|mandarin|tangerine/i],
  ['레몬', /레몬|라임|시트러스|유자|lemon|lime|citrus|yuzu/i],
  ['블루베리', /블루베리|blueberry/i],
  ['딸기', /딸기|스트로베리|strawberry/i],
  ['라즈베리', /라즈베리|raspberry/i],
  ['베리', /크랜베리|블랙베리|블랙커런트|베리류|베리|berry|blackcurrant|cranberry|blackberry/i],
  ['체리', /체리|블랙체리|cherry/i],
  ['자두', /자두|플럼|plum/i],
  ['포도', /적포도|청포도|포도|머스캣|샤인머스캣|grape|muscat/i],
  ['망고', /망고|열대과일|파인애플|패션후르츠|리치|구아바|mango|tropical|pineapple|passion\s*fruit|lychee/i],
  ['사과', /사과|청사과|홍옥|apple|green\s*apple/i],
  ['배', /(?:^|[\s,·/|])배(?:$|[\s,·/|])|서양배|황금배|pear/i],
  ['멜론', /멜론|수박|참외|melon|watermelon/i],
  ['무화과', /무화과|건포도|건자두|대추|fig|raisin|prune/i],
  ['플로럴', /플로럴|꽃향|화이트\s*플라워|오렌지\s*블라썸|라벤더|장미|히비스커스|floral|blossom|rose|hibiscus|lavender/i],
  ['홍차', /홍차|얼그레이|블랙티|실론티|우롱차|녹차|캐모마일|black\s*tea|earl\s*grey|oolong|chamomile/i],
  ['다크초콜릿', /다크\s*초콜[릿렛]|다크\s*카카오|dark\s*chocolate/i],
  ['밀크초콜릿', /밀크\s*초콜[릿렛]|milk\s*chocolate/i],
  ['초콜릿', /초콜[릿렛]|카카오|코코아|초코|chocolate|cacao|cocoa/i],
  ['카라멜', /카라멜|캐러멜|토피|버터스카치|caramel|toffee|butterscotch/i],
  ['브라운슈가', /브라운\s*슈가|흑설탕|사탕수수|머스코바도|당밀|조청|달고나|brown\s*sugar|cane\s*sugar|molasses/i],
  ['꿀/단맛', /꿀|허니|아카시아꿀|메이플|시럽|honey|maple/i],
  ['바닐라', /바닐라|누가|마시멜로|크림|버터|vanilla|nougat|creamy|butter/i],
  ['아몬드', /아몬드|구운\s*아몬드|로스티드\s*아몬드|almond/i],
  ['헤이즐넛', /헤이즐넛|hazelnut/i],
  ['견과류', /견과|호두|마카다미아|피칸|피스타치오|캐슈넛|땅콩|고소|nutty|walnut|macadamia|pecan|pistachio|peanut/i],
  ['와인', /와인|와이니|레드와인|화이트와인|럼|위스키|브랜디|winey|wine|rum|whiskey/i],
  ['스파이시', /시나몬|계피|정향|카다멈|스파이시|생강|cinnamon|spice|clove|cardamom/i],
  ['클린컵', /클린컵|깔끔한\s*여운|clean\s*cup/i]
];

const STOP_NOTE_PATTERN =
  /^(배송|무료|결제|구매|장바구니|원두|커피|스페셜티|싱글오리진|블렌드|로스팅|로스터리|드립|에스프레소|홀빈|분쇄|선택|옵션|할인|가격|리뷰|후기|문의|안내|상품|제품|추가|수량|한정|신규|추천|베스트|\d+[gGml원개%]+)$/;

function cleanTitleText(raw: string): { title: string; siteSuffix: string } {
  let t = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim();
  let siteSuffix = '';

  // Split site suffix like "에티오피아 예가체프 - 프릳츠 커피" or "상품명 | 모모스커피"
  const sepMatch = t.match(/^(.{3,}?)\s*(?:\||::|—|–| - )\s*([^|\-–—:]{2,35})$/);
  if (sepMatch) {
    const left = sepMatch[1].trim();
    const right = sepMatch[2].trim();
    // Avoid treating cup note or roast suffix as site name unless it looks like a store/brand
    if (!/(워시드|내추럴|허니|애너로빅|디카페인|약배전|중배전|강배전|\d+g)/i.test(right)) {
      t = left;
      siteSuffix = right.replace(/(공식\s*쇼핑몰|공식\s*스토어|온라인\s*스토어|쇼핑몰|스마트스토어|스토어)$/i, '').trim();
    }
  }

  // Remove promo brackets like [무료배송], [한정수량], [신규입고], [NEW]
  t = t
    .replace(/\[(?:무료배송|당일발송|한정|한정수량|추가수량|신규입고|재입고|예약판매|단독|공식|정품|특가|할인|NEW|BEST|HOT|EVENT|원두|싱글오리진|스페셜티)[^\]]*\]/gi, ' ')
    .replace(/\((?:무료배송|당일발송|원두|200g|250g|500g|1kg)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { title: t, siteSuffix };
}

function stripMarkdownNoise(md: string): string {
  const lines = String(md || '').split(/\r?\n/);
  const cleaned: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // Skip markdown images
    if (/^!\[.*\]\(.*\)$/.test(line)) continue;
    // Skip pure navigation bullets with links like "* [원두](https://...)"
    if (/^[\*\-\+]\s*\[[^\]]{1,40}\]\(https?:\/\/[^)]+\)\s*$/.test(line)) continue;
    // Skip standalone short nav links
    if (/^\[[^\]]{1,30}\]\(https?:\/\/[^)]+\)\s*$/.test(line)) continue;
    // Skip pure markdown table separator rows like | --- | --- |
    if (/^\|?[\s:\-|]+\|?$/.test(line)) continue;
    // Strip inline markdown links [label](url) -> label, table pipes, and bold/italic markers
    const plain = line
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .replace(/^#+\s*/, '')
      .replace(/\|/g, ' : ')
      .replace(/\s+/g, ' ')
      .trim();
    if (plain.length < 2) continue;
    if (/^(로그인|회원가입|장바구니|마이페이지|주문조회|고객센터|공지사항|전체상품목록|본문 바로가기|이용약관|개인정보처리방침|사업자등록번호|통신판매업)/.test(plain)) {
      continue;
    }
    cleaned.push(plain);
  }
  return cleaned.join('\n');
}

function extractMainProductSection(plainText: string, titleHint: string): string {
  if (!plainText) return '';
  let text = plainText;

  // Try to start near the title heading if present
  if (titleHint && titleHint.length >= 4) {
    const probe = titleHint.slice(0, Math.min(14, titleHint.length));
    const idx = text.indexOf(probe);
    if (idx > 0 && idx < text.length * 0.7) {
      text = text.slice(Math.max(0, idx - 120));
    }
  }

  // Cut off before related products / reviews / shipping footer sections to avoid noise
  const stopMarkers = [
    /\n(?:관련\s*상품|함께\s*보면\s*좋은|추천\s*상품|비슷한\s*상품|Related\s*Products)/i,
    /\n(?:상품\s*후기|구매\s*후기|리뷰\s*\(\d+|Q\s*&\s*A|상품\s*문의)/i,
    /\n(?:배송\s*안내|교환\s*및\s*반품|반품\s*안내|결제\s*안내|COMPANY\s*INFO)/i
  ];
  for (const rx of stopMarkers) {
    const m = text.match(rx);
    if (m && m.index != null && m.index > 180) {
      text = text.slice(0, m.index);
    }
  }

  return text.slice(0, 5000);
}

function detectOrigin(text: string): string {
  if (!text) return '';
  for (const [label, rx] of BEAN_ORIGIN_KEYWORDS) {
    if (rx.test(text)) return label;
  }
  return '';
}

function detectProcess(text: string): string {
  if (!text) return '';
  if (/애너로빅|무산소|카보닉|코퍼멘|인퓨즈드|anaerobic|carbonic|co2|co-?ferment|infused/i.test(text)) return '애너로빅';
  if (/디카페인|decaf|스위스\s*워터|슈가\s*케인|swiss\s*water|sugar\s*cane/i.test(text)) return '디카페인';
  if (/허니|펄프드\s*내추럴|세미\s*워시드|honey|pulped\s*natural|semi[\s-]*washed/i.test(text)) return '허니';
  if (/내추럴|네추럴|natural/i.test(text)) return '내추럴';
  if (/워시드|워쉬드|washed/i.test(text)) return '워시드';
  return '';
}

function detectRoastLevel(text: string): string {
  if (!text) return '';
  if (/중강배전|미디엄\s*다크|medium[\s-]*dark/i.test(text)) return '중강배전';
  if (/중약배전|미디엄\s*라이트|medium[\s-]*light/i.test(text)) return '중약배전';
  if (/약배전|라이트\s*로스트|light\s*roast|필터\s*로스트|노르딕\s*로스트/i.test(text)) return '약배전';
  if (/강배전|다크\s*로스트|dark\s*roast|프렌치\s*로스트|이탈리안\s*로스트/i.test(text)) return '강배전';
  if (/중배전|미디엄\s*로스트|medium\s*roast/i.test(text)) return '중배전';
  return '';
}

function detectGrams(text: string): number | '' {
  if (!text) return '';
  // Look for explicit weight lines first
  const explicitWeight = text.match(/(?:용량|중량|내용량|무게|weight)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(kg|g)/i);
  if (explicitWeight) {
    const val = parseFloat(explicitWeight[1]);
    const g = explicitWeight[2].toLowerCase() === 'kg' ? Math.round(val * 1000) : Math.round(val);
    if (g >= 20 && g <= 2000) return g;
  }
  const commonG = text.match(/(?:^|[^a-zA-Z0-9])(50|100|120|150|180|200|227|250|300|340|400|500|1000)\s*g(?:\b|[^a-zA-Z])/i);
  if (commonG) return parseInt(commonG[1], 10);
  const kgMatch = text.match(/(?:^|[^a-zA-Z0-9])(0\.5|1(?:\.0)?|2(?:\.0)?)\s*kg(?:\b|[^a-zA-Z])/i);
  if (kgMatch) return Math.min(2000, Math.round(parseFloat(kgMatch[1]) * 1000));
  const anyG = text.match(/(\d{2,4})\s*g(?:\b|[^a-zA-Z])/i);
  if (anyG) {
    const val = parseInt(anyG[1], 10);
    if (val >= 20 && val <= 2000) return val;
  }
  return '';
}

function extractExplicitCupNotes(text: string): string[] {
  if (!text) return [];
  const results = new Set<string>();
  const rx =
    /(?:컵\s*노트|테이스팅\s*노트|플레이버\s*노트|향미\s*노트|향미|노트|맛\s*노트|cup\s*notes?|tasting\s*notes?|flavor\s*notes?|flavors?|taste\s*notes?)\s*[:：\-·]?\s*([^\n\r]{2,120})/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    const rawSegment = m[1]
      .replace(/\(.*?\)/g, ' ')
      .replace(/(?:원산지|가공|배전도|품종|지역|고도|농장|용량|가격|Origin|Process|Variety|Altitude|Roast).*/i, '')
      .trim();
    rawSegment
      .split(/[,·•/|#&]+/)
      .map((s) => s.replace(/^[\s\-–—:]+|[\s\-–—.!?:]+$/g, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 16 && !STOP_NOTE_PATTERN.test(s) && !/^\d+$/.test(s))
      .slice(0, 6)
      .forEach((n) => results.add(n));
    if (results.size >= 6) break;
  }
  return Array.from(results).slice(0, 6);
}

function extractDictCupNotes(text: string, limit = 6): string[] {
  if (!text) return [];
  const found: string[] = [];
  for (const [label, rx] of CUP_NOTE_DICTIONARY) {
    if (found.length >= limit) break;
    if (rx.test(text)) found.push(label);
  }
  return found;
}

export interface PageExtractInput {
  url: string;
  pageTitle?: string;
  description?: string;
  publisher?: string;
  bodyText?: string;
}

export function parseBeanFromPageData(input: PageExtractInput): ParsedBeanInfo {
  const baseFromUrl = parseBeanFromTextAndUrl(input.url, '');
  const { title: cleanedTitle, siteSuffix } = cleanTitleText(input.pageTitle || '');
  const desc = String(input.description || '').replace(/\s+/g, ' ').trim();
  const plainBody = stripMarkdownNoise(input.bodyText || '');
  const mainBody = extractMainProductSection(plainBody, cleanedTitle || baseFromUrl.name);

  const highPriority = [cleanedTitle, desc].filter(Boolean).join('\n');

  // 1. Name: real page title wins over URL slug
  const name = cleanedTitle || baseFromUrl.name;

  // 2. Roastery: domain map > publisher > title site suffix > explicit label in body > URL fallback
  let roastery = '';
  const explicitRoastery = mainBody.match(/(?:로스터리|브랜드|제조사|판매자|roastery|brand)\s*[:：]\s*([^\n\r]{2,36})/i);
  if (baseFromUrl.roastery && ROASTERY_DOMAIN_MAP.some(([, label]) => label === baseFromUrl.roastery)) {
    roastery = baseFromUrl.roastery;
  } else if (input.publisher && input.publisher.trim().length >= 2 && input.publisher.trim().length <= 36) {
    roastery = input.publisher.trim();
  } else if (siteSuffix) {
    roastery = siteSuffix;
  } else if (explicitRoastery && explicitRoastery[1]) {
    roastery = explicitRoastery[1].trim();
  } else {
    roastery = baseFromUrl.roastery;
  }

  // 3. Origin: title+desc -> explicit Origin line -> main product section -> URL slug
  const explicitOriginLine = mainBody.match(/(?:원산지|생산국|국가|지역|origin|country|region)\s*[:：]?\s*([^\n\r]{2,60})/i)?.[1] || '';
  const origin =
    detectOrigin(highPriority) ||
    detectOrigin(explicitOriginLine) ||
    detectOrigin(mainBody) ||
    baseFromUrl.origin;

  // 4. Process: title+desc -> explicit Process line -> main product section -> URL slug
  const explicitProcessLine = mainBody.match(/(?:가공\s*방식|가공법|가공|프로세스|process|processing)\s*[:：]?\s*([^\n\r]{2,60})/i)?.[1] || '';
  const process =
    detectProcess(highPriority) ||
    detectProcess(explicitProcessLine) ||
    detectProcess(mainBody) ||
    baseFromUrl.process;

  // 5. Roast level: title+desc -> explicit Roast line -> main product section -> URL slug
  const explicitRoastLine = mainBody.match(/(?:배전도|로스팅\s*포인트|로스팅|roast(?:\s*level)?)\s*[:：]?\s*([^\n\r]{2,60})/i)?.[1] || '';
  const roastLevel =
    detectRoastLevel(highPriority) ||
    detectRoastLevel(explicitRoastLine) ||
    detectRoastLevel(mainBody) ||
    baseFromUrl.roastLevel;

  // 6. Grams: title+desc -> main product section -> URL slug
  const grams = detectGrams(highPriority) || detectGrams(mainBody) || baseFromUrl.grams;

  // 7. Cup notes: explicit tasting note lines -> dictionary on title+desc -> dictionary on main product block
  const notesSet = new Set<string>();
  extractExplicitCupNotes(highPriority).forEach((n) => notesSet.add(n));
  if (notesSet.size < 3) {
    extractExplicitCupNotes(mainBody).forEach((n) => {
      if (notesSet.size < 6) notesSet.add(n);
    });
  }
  if (notesSet.size < 2) {
    extractDictCupNotes(highPriority, 6).forEach((n) => {
      if (notesSet.size < 6) notesSet.add(n);
    });
  }
  if (notesSet.size < 2) {
    extractDictCupNotes(mainBody.slice(0, 2600), 6).forEach((n) => {
      if (notesSet.size < 6) notesSet.add(n);
    });
  }

  return {
    name,
    roastery,
    origin,
    process,
    roastLevel,
    grams,
    notes: Array.from(notesSet),
    sourceUrl: input.url,
    pageTitle: input.pageTitle || cleanedTitle,
    pageSummary: desc || mainBody.slice(0, 140)
  };
}

export function parseBeanFromTextAndUrl(rawUrl = '', rawText = ''): ParsedBeanInfo {
  const trimmedText = String(rawText || '').trim();
  if (trimmedText.startsWith('{') && trimmedText.endsWith('}')) {
    try {
      const j = JSON.parse(trimmedText);
      const notes = Array.isArray(j.flavorNotes)
        ? j.flavorNotes
        : Array.isArray(j.notes)
          ? j.notes
          : String(j.notes || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
      return {
        name: j.name || '',
        roastery: j.roastery || '',
        origin: j.origin || '',
        process: j.process || '',
        roastLevel: j.roastLevel || '',
        grams: j.grams || j.totalGrams || '',
        notes,
        sourceUrl: j.sourceUrl || rawUrl || '',
        fromJson: true
      };
    } catch {
      // Fall through to normal text parsing
    }
  }

  let decodedSlug = '';
  let host = '';
  let roastery = '';
  let urlTitleGuess = '';
  const cleanUrl = String(rawUrl || '').trim();

  if (cleanUrl) {
    try {
      const u = new URL(/^https?:\/\//i.test(cleanUrl) ? cleanUrl : 'https://' + cleanUrl);
      host = u.hostname.replace(/^www\./i, '').toLowerCase();
      for (const [domainKey, label] of ROASTERY_DOMAIN_MAP) {
        if (host.includes(domainKey)) {
          roastery = label;
          break;
        }
      }
      const pathParts = u.pathname
        .split('/')
        .filter(Boolean)
        .map((seg) => {
          try {
            return decodeURIComponent(seg);
          } catch {
            return seg;
          }
        });
      const isNaverStore = host.includes('smartstore.naver.com') || host.includes('brand.naver.com');
      if (!roastery && isNaverStore && pathParts[0]) {
        const storeSlug = pathParts[0].toLowerCase();
        const mapped = ROASTERY_DOMAIN_MAP.find(([key]) => key.split('.')[0] === storeSlug);
        roastery = mapped ? mapped[1] : pathParts[0].replace(/[-_]+/g, ' ');
      }
      if (!roastery && host) {
        const baseHost = host.split('.')[0];
        if (!['smartstore', 'brand', 'shop', 'mall', 'store', 'm', 'coupang', 'naver'].includes(baseHost)) {
          roastery = baseHost;
        }
      }
      const skipSeg =
        /^(product|products|goods|goods_view|item|items|category|display|shop|detail|list|view|index|main|coffee|beans?|roasting|ko|en|us|eng|\d+)$/i;
      const slugCandidates = isNaverStore ? pathParts.slice(1) : pathParts;
      const meaningful = slugCandidates
        .map((seg) => seg.replace(/\.(html?|php|aspx?|jsp)$/i, '').trim())
        .filter((seg) => !skipSeg.test(seg) && seg.length >= 2);
      if (meaningful.length > 0) {
        const best = [...meaningful].sort((a, b) => b.length - a.length)[0];
        decodedSlug = best.replace(/[-_+]+/g, ' ').trim();
        urlTitleGuess = decodedSlug
          .replace(/\[[^\]]*\]/g, ' ')
          .replace(/\b(원두|커피원두|스페셜티|싱글오리진|200g|250g|500g|100g|1kg)\b/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
    } catch {
      // Ignore malformed URL
    }
  }

  const combined = `${decodedSlug}\n${trimmedText}`;

  let name = '';
  if (trimmedText) {
    const titleLine = trimmedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(
        (l) =>
          l.length >= 3 &&
          l.length <= 80 &&
          !/^https?:\/\//i.test(l) &&
          !/^(장바구니|구매하기|로그인|회원가입|배송|가격|리뷰|문의)/.test(l)
      );
    if (titleLine) {
      name = cleanTitleText(titleLine.replace(/^(상품명|원두명|제품명)\s*[:：]\s*/i, '').trim()).title;
    }
  }
  if (!name) name = urlTitleGuess || decodedSlug;

  const origin = detectOrigin(combined);
  const process = detectProcess(combined);
  const roastLevel = detectRoastLevel(combined);
  const grams = detectGrams(combined);

  const notesSet = new Set<string>();
  extractExplicitCupNotes(trimmedText).forEach((n) => notesSet.add(n));
  if (notesSet.size < 2) {
    extractDictCupNotes(combined, 6).forEach((n) => {
      if (notesSet.size < 6) notesSet.add(n);
    });
  }

  const explicitRoastery = trimmedText.match(/(?:로스터리|브랜드|제조사|판매자|roastery)\s*[:：]\s*([^\n\r]{2,40})/i);
  if (explicitRoastery && explicitRoastery[1]) {
    roastery = explicitRoastery[1].trim();
  }

  return {
    name,
    roastery,
    origin,
    process,
    roastLevel,
    grams,
    notes: Array.from(notesSet),
    sourceUrl: cleanUrl
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const tid = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    window.clearTimeout(tid);
  }
}

function parseHtmlDocument(normUrl: string, htmlText: string): ParsedBeanInfo | null {
  const doc = new DOMParser().parseFromString(htmlText, 'text/html');
  let ldName = '';
  let ldBrand = '';
  let ldDesc = '';

  doc.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => {
    try {
      const parsed = JSON.parse(sc.textContent || '{}');
      const items = Array.isArray(parsed) ? parsed : parsed['@graph'] || [parsed];
      for (const item of items) {
        if (item && (item['@type'] === 'Product' || String(item['@type']).includes('Product'))) {
          if (item.name && !ldName) ldName = String(item.name);
          if (item.description && !ldDesc) ldDesc = String(item.description);
          if (item.brand) {
            ldBrand = typeof item.brand === 'string' ? item.brand : String(item.brand.name || '');
          }
        }
      }
    } catch {
      // Ignore malformed LD+JSON
    }
  });

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
  const ogDesc = doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
  const metaDesc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const ogSite = doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') || '';
  const h1Text = doc.querySelector('h1')?.textContent?.trim() || '';
  const pageTitle = ldName || ogTitle || h1Text || doc.title || '';
  const description = ldDesc || ogDesc || metaDesc || '';
  const bodyText = doc.body?.innerText || doc.body?.textContent || '';

  if (!pageTitle && !description && bodyText.trim().length < 40) return null;

  return parseBeanFromPageData({
    url: normUrl,
    pageTitle,
    description,
    publisher: ldBrand || ogSite,
    bodyText
  });
}

function isBlockedOrErrorPage(title: string, desc: string, body: string): boolean {
  const t = String(title || '').trim();
  const sample = `${t}\n${desc || ''}\n${String(body || '').slice(0, 800)}`;
  if (
    /^(cafe24|access denied|just a moment|attention required|403 forbidden|404 not found|file or directory not found|robot or human|error|접근\s*제한|접속\s*제한|보안\s*확인|에러\s*페이지|sign in - naver|네이버\s*로그인|로그인)\.?$/i.test(
      t
    )
  ) {
    return true;
  }
  if (
    /please check your access|redirected to the original page|access is restricted|접속할\s*수\s*없어요|접근이\s*제한되었어요|verify you are human|checking your browser|enable javascript and cookies|자동입력\s*방지|비정상적인\s*접근|404\s*-\s*file or directory not found|페이지를\s*찾을\s*수\s*없습니다|에러페이지\s*-\s*시스템오류|target url returned error 40[134]/i.test(
      sample
    )
  ) {
    return true;
  }
  return false;
}

export async function tryFetchBeanMetadata(url: string): Promise<BeanFetchResult> {
  const normUrl = /^https?:\/\//i.test(url) ? url.trim() : 'https://' + url.trim();

  // Tier 1: Jina Reader (CORS-enabled full rendered page + title + description + markdown body)
  try {
    const jinaUrl = `https://r.jina.ai/${normUrl}`;
    const resp = await fetchWithTimeout(
      jinaUrl,
      {
        headers: {
          Accept: 'application/json'
        }
      },
      20000
    );
    if (resp.ok) {
      const json = await resp.json();
      const data = json?.data;
      const httpStatus = Number(data?.httpStatus || 200);
      const warning = String(data?.warning || '');
      const title = String(data?.title || '').trim();
      const description = String(data?.description || '').trim();
      const content = String(data?.content || '').trim();
      if (
        httpStatus < 400 &&
        !/error 40[134]|error 5\d\d/i.test(warning) &&
        !isBlockedOrErrorPage(title, description, content) &&
        (title || description || content.length > 80)
      ) {
        const parsed = parseBeanFromPageData({
          url: normUrl,
          pageTitle: title,
          description,
          bodyText: content
        });
        return {
          parsed,
          fetched: true,
          method: 'jina',
          pageTitle: parsed.pageTitle,
          pageSummary: parsed.pageSummary
        };
      }
    }
  } catch {
    // Fall through to Tier 2
  }

  // Tier 2: Microlink API (CORS-enabled structured OG/page metadata)
  try {
    const mlUrl = `https://api.microlink.io/?url=${encodeURIComponent(normUrl)}`;
    const resp = await fetchWithTimeout(mlUrl, {}, 11000);
    if (resp.ok) {
      const json = await resp.json();
      const data = json?.data;
      const title = String(data?.title || '').trim();
      const description = String(data?.description || '').trim();
      const publisher = String(data?.publisher || data?.author || '').trim();
      if (json?.status === 'success' && !isBlockedOrErrorPage(title, description, '') && (title || description)) {
        const parsed = parseBeanFromPageData({
          url: normUrl,
          pageTitle: title,
          description,
          publisher,
          bodyText: description
        });
        return {
          parsed,
          fetched: true,
          method: 'microlink',
          pageTitle: parsed.pageTitle,
          pageSummary: parsed.pageSummary
        };
      }
    }
  } catch {
    // Fall through to Tier 3
  }

  // Tier 3: Direct browser fetch (for CORS-permissive sites)
  try {
    const resp = await fetchWithTimeout(normUrl, {}, 6000);
    if (resp.ok) {
      const htmlText = await resp.text();
      const parsed = parseHtmlDocument(normUrl, htmlText);
      if (parsed && !isBlockedOrErrorPage(parsed.pageTitle || '', parsed.pageSummary || '', htmlText.slice(0, 600))) {
        return {
          parsed,
          fetched: true,
          method: 'direct',
          pageTitle: parsed.pageTitle,
          pageSummary: parsed.pageSummary
        };
      }
    }
  } catch {
    // Blocked by CORS or network error
  }

  // Tier 4: URL slug fallback
  const fallback = parseBeanFromTextAndUrl(normUrl, '');
  return {
    parsed: fallback,
    fetched: false,
    method: 'url_only'
  };
}
