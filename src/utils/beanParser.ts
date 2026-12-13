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
  ['namaste', '나마스테']
];

const BEAN_ORIGIN_KEYWORDS: Array<[string, RegExp]> = [
  ['에티오피아', /에티오피아|예가체프|시다모|구지|ethiopia|yirgacheffe|sidamo|guji/i],
  ['콜롬비아', /콜롬비아|우일라|핑크버번|게이샤.*콜롬|colombia|huila|cauca|narino/i],
  ['과테말라', /과테말라|안티구아|우에우에테낭고|guatemala|antigua|huehuetenango/i],
  ['케냐', /케냐|키리냐가|니에리|kenya|kirinyaga|nyeri/i],
  ['브라질', /브라질|세하도|모지아나|brazil|cerrado|mogiana/i],
  ['코스타리카', /코스타리카|타라주|costa\s*rica|tarrazu/i],
  ['파나마', /파나마|보케테|에스메랄다|panama|boquete|esmeralda/i],
  ['온두라스', /온두라스|honduras/i],
  ['엘살바도르', /엘살바도르|el\s*salvador/i],
  ['인도네시아', /인도네시아|만델링|수마트라|indonesia|mandheling|sumatra/i],
  ['르완다', /르완다|rwanda/i],
  ['부룬디', /부룬디|burundi/i],
  ['페루', /페루|peru/i],
  ['예멘', /예멘|모카|yemen/i],
  ['블렌드', /블렌드|하우스|에스프레소\s*블렌드|blend/i]
];

const CUP_NOTE_DICTIONARY: Array<[string, RegExp]> = [
  ['자스민', /자스민|재스민|jasmine/i],
  ['베르가못', /베르가못|bergamot/i],
  ['복숭아', /복숭아|백도|황도|peach/i],
  ['살구', /살구|apricot/i],
  ['자몽', /자몽|grapefruit/i],
  ['오렌지', /오렌지|만다린|귤|orange|mandarin|tangerine/i],
  ['레몬', /레몬|라임|시트러스|lemon|lime|citrus/i],
  ['블루베리', /블루베리|blueberry/i],
  ['딸기', /딸기|스트로베리|strawberry/i],
  ['라즈베리', /라즈베리|raspberry/i],
  ['베리', /베리|블랙커런트|크랜베리|berry|blackcurrant|cranberry/i],
  ['체리', /체리|cherry/i],
  ['자두', /자두|plum/i],
  ['포도', /적포도|청포도|포도|머스캣|grape|muscat/i],
  ['망고', /망고|열대과일|파인애플|패션후르츠|mango|tropical|pineapple|passion\s*fruit/i],
  ['사과', /사과|청사과|apple/i],
  ['배', /(?:^|[\s,·/])배(?:$|[\s,·/])|서양배|황금배|pear/i],
  ['플로럴', /플로럴|꽃향|화이트플라워|floral|blossom/i],
  ['홍차', /홍차|얼그레이|블랙티|black\s*tea|earl\s*grey/i],
  ['다크초콜릿', /다크\s*초콜릿|dark\s*chocolate/i],
  ['밀크초콜릿', /밀크\s*초콜릿|milk\s*chocolate/i],
  ['초콜릿', /초콜릿|카카오|코코아|chocolate|cacao|cocoa/i],
  ['카라멜', /카라멜|캐러멜|토피|버터스카치|caramel|toffee|butterscotch/i],
  ['브라운슈가', /브라운\s*슈가|흑설탕|사탕수수|brown\s*sugar|cane\s*sugar/i],
  ['꿀/단맛', /꿀|허니|메이플|시럽|honey|maple/i],
  ['바닐라', /바닐라|vanilla/i],
  ['아몬드', /아몬드|구운\s*아몬드|almond/i],
  ['헤이즐넛', /헤이즐넛|hazelnut/i],
  ['견과류', /견과|호두|마카다미아|피칸|땅콩|nutty|walnut|macadamia/i],
  ['와인', /와인|와이니|레드와인|winey|wine/i],
  ['스파이시', /시나몬|정향|스파이시|cinnamon|spice/i],
  ['클린컵', /클린컵|깔끔|clean\s*cup/i]
];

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
      if (!roastery && (host.includes('smartstore.naver.com') || host.includes('brand.naver.com')) && pathParts[0]) {
        roastery = pathParts[0].replace(/[-_]+/g, ' ');
      }
      if (!roastery && host) {
        const baseHost = host.split('.')[0];
        if (!['smartstore', 'brand', 'shop', 'mall', 'store', 'm', 'coupang', 'naver'].includes(baseHost)) {
          roastery = baseHost;
        }
      }
      const skipSeg =
        /^(product|products|goods|item|items|category|display|shop|detail|view|coffee|beans?|roasting|ko|en|\d+)$/i;
      const meaningful = pathParts.filter((seg) => !skipSeg.test(seg) && seg.length >= 2);
      if (meaningful.length > 0) {
        const best = [...meaningful].sort((a, b) => b.length - a.length)[0];
        decodedSlug = best
          .replace(/[-_+]+/g, ' ')
          .replace(/\.(html?|php|aspx?)$/i, '')
          .trim();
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
      name = titleLine.replace(/^(상품명|원두명|제품명)\s*[:：]\s*/i, '').trim();
    }
  }
  if (!name) name = urlTitleGuess || decodedSlug;

  let origin = '';
  for (const [label, rx] of BEAN_ORIGIN_KEYWORDS) {
    if (rx.test(combined)) {
      origin = label;
      break;
    }
  }

  let process = '';
  if (/애너로빅|무산소|카보닉|anaerobic|carbonic|co2/i.test(combined)) process = '애너로빅';
  else if (/디카페인|decaf|스위스\s*워터|슈가\s*케인/i.test(combined)) process = '디카페인';
  else if (/허니|펄프드\s*내추럴|honey|pulped/i.test(combined)) process = '허니';
  else if (/내추럴|네추럴|natural/i.test(combined)) process = '내추럴';
  else if (/워시드|워쉬드|washed/i.test(combined)) process = '워시드';

  let roastLevel = '';
  if (/중강배전|미디엄\s*다크|medium[\s-]*dark/i.test(combined)) roastLevel = '중강배전';
  else if (/중약배전|미디엄\s*라이트|medium[\s-]*light/i.test(combined)) roastLevel = '중약배전';
  else if (/약배전|라이트\s*로스트|light\s*roast|필터\s*로스트|노르딕/i.test(combined)) roastLevel = '약배전';
  else if (/강배전|다크\s*로스트|dark\s*roast|프렌치\s*로스트|이탈리안/i.test(combined)) roastLevel = '강배전';
  else if (/중배전|미디엄\s*로스트|medium\s*roast/i.test(combined)) roastLevel = '중배전';

  let grams: number | '' = '';
  const kgMatch = combined.match(/(\d+(?:\.\d+)?)\s*kg/i);
  const gMatch =
    combined.match(/(?:^|[^a-zA-Z0-9])(50|100|120|150|200|227|250|300|340|400|500|1000)\s*g\b/i) ||
    combined.match(/(\d{2,4})\s*g(?:\b|[^a-zA-Z])/i);
  if (kgMatch) {
    grams = Math.min(2000, Math.round(parseFloat(kgMatch[1]) * 1000));
  } else if (gMatch) {
    const val = parseInt(gMatch[1], 10);
    if (val >= 20 && val <= 2000) grams = val;
  }

  const notesSet = new Set<string>();
  const explicitNoteMatch = trimmedText.match(
    /(?:컵\s*노트|테이스팅\s*노트|향미|노트|cup\s*notes?|tasting\s*notes?|flavor\s*notes?)\s*[:：\-]?\s*([^\n\r]{2,100})/i
  );
  if (explicitNoteMatch && explicitNoteMatch[1]) {
    explicitNoteMatch[1]
      .split(/[,·/|#]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 1 && s.length <= 16)
      .slice(0, 6)
      .forEach((n) => notesSet.add(n));
  }
  if (notesSet.size < 2) {
    for (const [label, rx] of CUP_NOTE_DICTIONARY) {
      if (notesSet.size >= 6) break;
      if (rx.test(combined)) notesSet.add(label);
    }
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

export async function tryFetchBeanMetadata(url: string): Promise<{ parsed: ParsedBeanInfo; fetched: boolean }> {
  const normUrl = /^https?:\/\//i.test(url) ? url : 'https://' + url;
  let best = parseBeanFromTextAndUrl(normUrl, '');
  try {
    const ctrl = new AbortController();
    const tid = window.setTimeout(() => ctrl.abort(), 5000);
    const resp = await fetch(normUrl, { signal: ctrl.signal });
    window.clearTimeout(tid);
    if (resp && resp.ok) {
      const htmlText = await resp.text();
      const doc = new DOMParser().parseFromString(htmlText, 'text/html');
      const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
      const ogDesc = doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
      const metaDesc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
      const ogSite = doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') || '';
      const pageTitle = doc.title || '';
      const combined = [ogTitle || pageTitle, ogSite ? `로스터리: ${ogSite}` : '', ogDesc, metaDesc]
        .filter(Boolean)
        .join('\n');
      if (combined.trim()) {
        best = parseBeanFromTextAndUrl(normUrl, combined);
        return { parsed: best, fetched: true };
      }
    }
  } catch {
    // Blocked by CORS or network error
  }
  return { parsed: best, fetched: false };
}
