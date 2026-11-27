// 원국 계산 본체. 순수 함수 — LLM·네트워크 호출 없음.
// 년주(입춘)·월주(절입)는 물리적 순간(UTC)으로, 일주·시주는 선택한 시각 기준(표준시/진태양시)의 벽시계로 정한다.
import {
  BAEKHO, BRANCHES, BRANCH_BREAK, BRANCH_CLASH, BRANCH_DIRECTIONAL, BRANCH_ELEMENT, BRANCH_HARM, BRANCH_PUNISH,
  BRANCH_SIX_COMBINE, BRANCH_TRIPLE, CHEONEUL, ELEMENTS, GENERATES, GOEGANG, GWIMUN, HIDDEN_STEMS, HONGYEOM,
  SAMHAP_SINSAL, SELF_PUNISH, STEMS, STEM_CLASH, STEM_COMBINE, STEM_ELEMENT, WONJIN, YANGIN,
  type Branch, type Element, type Stem, type TenGod, isYangStem, mainStemOf, sexagenary, sexagenaryIndex, tenGod, toKo,
} from './constants.js';
import { ipchunUtc, lunarToSolar, surroundingJie } from './solarTerms.js';
import {
  type ClockParts, equationOfTimeMinutes, fmtParts, julianDayNumber, offsetMinutesAt, shiftToParts,
  standardOffsetMinutes, wallClockToUtc,
} from './time.js';

export type TimeMode = 'standard' | 'trueSolar';
export type ZiRule = 'split' | 'nextDay';

export interface BirthInput {
  calendar: 'solar' | 'lunar';
  year: number;
  month: number;
  day: number;
  leapMonth?: boolean;
  /** null = 모름 */
  time: { hour: number; minute: number } | null;
  timeAccuracy: 'exact' | 'approx' | 'unknown';
  place: { name?: string; lon: number; lat?: number; timeZone: string };
  gender: 'M' | 'F';
  /** 세운 기준일(YYYY-MM-DD). 생략 시 서버 현재일 */
  today?: string;
}

export type Position = 'year' | 'month' | 'day' | 'hour';
const POS_KO: Record<Position, string> = { year: '년', month: '월', day: '일', hour: '시' };

export interface Relation {
  kind: string;
  positions: Position[];
  chars: string;
  detail?: string;
  source: '고전' | '현대 실전' | '속설';
}

export interface Sinsal {
  name: string;
  positions: Position[];
  basis: string;
  source: '고전' | '현대 실전' | '속설';
}

export interface CandidateChart {
  id: string;
  options: { timeMode: TimeMode; ziRule: ZiRule }[];
  /** 일·시주 계산에 쓴 벽시계 */
  pillarClock: string;
  pillars: Record<Position, string | null>;
  pillarsKo: Record<Position, string | null>;
  hiddenStems: Partial<Record<Position, { stem: Stem; tenGod: TenGod }[]>>;
  tenGods: { stems: Partial<Record<Position, TenGod | '일간'>>; branches: Partial<Record<Position, TenGod>> };
  fiveElements: { visible: Record<Element, number>; withHidden: Record<Element, number> };
  relations: Relation[];
  sinsal: Sinsal[];
  gongmang: Branch[];
  strength: {
    deukryeong: boolean;
    deukji: boolean;
    supportScore: number;
    totalScore: number;
    ratio: number;
    leaning: '신강 경향' | '중화 경계' | '신약 경향';
    note: string;
  };
  structureCandidates: string[];
  season: { name: string; johuNote: string };
  hourAlternatives?: { clock: string; hour: string }[];
}

export interface ChartResult {
  input: BirthInput;
  solarDate: { y: number; m: number; d: number };
  birthUtc: string;
  clocks: {
    wall: string;
    utcOffset: string;
    standardOffset: string;
    dstApplied: boolean;
    standard: string;
    trueSolar: string;
    longitudeCorrectionMin: number;
    equationOfTimeMin: number;
  };
  jie: { prev: { name: string; kst: string; utc: string }; next: { name: string; kst: string; utc: string } };
  candidates: CandidateChart[];
  daeun: {
    direction: 'forward' | 'backward';
    directionBasis: string;
    daysToJie: number;
    calc: string;
    startAgeExact: number;
    daeunsu: number;
    list: { order: number; pillar: string; pillarKo: string; startAge: number; startYear: number; endYear: number }[];
    current: { pillar: string; pillarKo: string; startYear: number } | null;
  };
  seun: { today: string; current: { year: number; pillar: string; pillarKo: string }; upcoming: { year: number; pillar: string; pillarKo: string }[] };
  notes: string[];
}

const MIN = 60_000;
const DAY = 86_400_000;
const fmtOffset = (m: number) => {
  const s = m < 0 ? '-' : '+';
  const a = Math.abs(m);
  return `UTC${s}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(Math.round(a % 60)).padStart(2, '0')}`;
};
const kst = (utcMs: number) => fmtParts(shiftToParts(utcMs, 540));

/** 2000-01-01(JDN 2451545) = 戊午(60갑자 54) */
const dayIndexOf = (p: { y: number; m: number; d: number }) => julianDayNumber(p.y, p.m, p.d) - 2451545 + 54;
const hourBranchIdx = (minuteOfDay: number) => Math.floor((minuteOfDay + 60) / 120) % 12;
const hourPillar = (dayStemIdx: number, hb: number) => STEMS[((dayStemIdx % 5) * 2 + hb) % 10] + BRANCHES[hb];

function yearMonthPillars(utcMs: number) {
  const y = new Date(utcMs).getUTCFullYear();
  const sajuYear = utcMs >= ipchunUtc(y) ? y : y - 1;
  const yearIdx = sajuYear - 4; // 4년 = 甲子
  const yearPillar = sexagenary(yearIdx);
  const { prev, next } = surroundingJie(utcMs);
  const yearStemIdx = ((yearIdx % 10) + 10) % 10;
  const monthStem = STEMS[((yearStemIdx % 5) * 2 + 2 + prev.order) % 10];
  const monthBranch = BRANCHES[(prev.order + 2) % 12];
  return { sajuYear, yearPillar, monthPillar: monthStem + monthBranch, prev, next };
}

function dayHour(parts: ClockParts, ziRule: ZiRule, hasTime: boolean) {
  const base = dayIndexOf(parts);
  if (!hasTime) return { day: sexagenary(base), hour: null as string | null };
  const late = parts.minuteOfDay >= 23 * 60;
  const dayIdx = late && ziRule === 'nextDay' ? base + 1 : base;
  const hourStemDay = late ? base + 1 : base;
  return { day: sexagenary(dayIdx), hour: hourPillar(((hourStemDay % 10) + 10) % 10, hourBranchIdx(parts.minuteOfDay)) };
}

function emptyElements(): Record<Element, number> {
  return { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
}

function analyze(pillars: Record<Position, string | null>) {
  const positions = (Object.keys(pillars) as Position[]).filter((p) => pillars[p]);
  const stem = (p: Position) => pillars[p]![0] as Stem;
  const br = (p: Position) => pillars[p]![1] as Branch;
  const dm = stem('day');

  const tenStems: CandidateChart['tenGods']['stems'] = {};
  const tenBranches: CandidateChart['tenGods']['branches'] = {};
  const hidden: CandidateChart['hiddenStems'] = {};
  const visible = emptyElements();
  const withHidden = emptyElements();
  for (const p of positions) {
    tenStems[p] = p === 'day' ? '일간' : tenGod(dm, stem(p));
    tenBranches[p] = tenGod(dm, mainStemOf(br(p)));
    hidden[p] = HIDDEN_STEMS[br(p)].map((s) => ({ stem: s, tenGod: tenGod(dm, s) }));
    visible[STEM_ELEMENT[stem(p)]] += 1;
    visible[BRANCH_ELEMENT[br(p)]] += 1;
    withHidden[STEM_ELEMENT[stem(p)]] += 1;
    // 지장간 가중: 정기 0.6, 나머지 균등 분배
    const hs = HIDDEN_STEMS[br(p)];
    hs.forEach((s, i) => {
      const w = i === hs.length - 1 ? 0.6 : 0.4 / (hs.length - 1);
      withHidden[STEM_ELEMENT[s]] += Math.round(w * 100) / 100;
    });
  }
  for (const e of ELEMENTS) withHidden[e] = Math.round(withHidden[e] * 100) / 100;

  // 관계
  const relations: Relation[] = [];
  const pairs: [Position, Position][] = [];
  for (let i = 0; i < positions.length; i++)
    for (let j = i + 1; j < positions.length; j++) pairs.push([positions[i], positions[j]]);
  const has = (list: readonly (readonly string[])[], a: string, b: string) =>
    list.find((x) => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));
  for (const [a, b] of pairs) {
    const sa = stem(a), sb = stem(b), ba = br(a), bb = br(b);
    const sc = STEM_COMBINE.find((x) => (x[0] === sa && x[1] === sb) || (x[0] === sb && x[1] === sa));
    if (sc) relations.push({ kind: '천간합', positions: [a, b], chars: sa + sb, detail: `합화 ${sc[2]} 후보(화 성립은 월령·투간 조건 별도)`, source: '고전' });
    if (has(STEM_CLASH, sa, sb)) relations.push({ kind: '천간충', positions: [a, b], chars: sa + sb, source: '고전' });
    const six = BRANCH_SIX_COMBINE.find((x) => (x[0] === ba && x[1] === bb) || (x[0] === bb && x[1] === ba));
    if (six) relations.push({ kind: '육합', positions: [a, b], chars: ba + bb, detail: `${six[2]}`, source: '고전' });
    if (has(BRANCH_CLASH, ba, bb)) relations.push({ kind: '충', positions: [a, b], chars: ba + bb, source: '고전' });
    const pun = BRANCH_PUNISH.find((x) => (x.pair[0] === ba && x.pair[1] === bb) || (x.pair[0] === bb && x.pair[1] === ba));
    if (pun) relations.push({ kind: '형', positions: [a, b], chars: ba + bb, detail: pun.kind, source: '고전' });
    if (ba === bb && SELF_PUNISH.includes(ba)) relations.push({ kind: '형', positions: [a, b], chars: ba + bb, detail: '자형', source: '고전' });
    if (has(BRANCH_BREAK, ba, bb)) relations.push({ kind: '파', positions: [a, b], chars: ba + bb, source: '고전' });
    if (has(BRANCH_HARM, ba, bb)) relations.push({ kind: '해', positions: [a, b], chars: ba + bb, source: '고전' });
    if (has(WONJIN, ba, bb)) relations.push({ kind: '원진', positions: [a, b], chars: ba + bb, source: '현대 실전' });
    if (has(GWIMUN, ba, bb)) relations.push({ kind: '귀문관살', positions: [a, b], chars: ba + bb, source: '속설' });
    // 반합: 삼합 중 왕지(子午卯酉) 포함 두 글자
    for (const t of BRANCH_TRIPLE) {
      if (ba !== bb && t.slice(0, 3).includes(ba) && t.slice(0, 3).includes(bb) && (ba === t[1] || bb === t[1]))
        relations.push({ kind: '반합', positions: [a, b], chars: ba + bb, detail: `${t[3]}국`, source: '고전' });
    }
  }
  const brSet = positions.map((p) => ({ p, b: br(p) }));
  for (const t of BRANCH_TRIPLE) {
    const hit = t.slice(0, 3).map((x) => brSet.find((y) => y.b === x));
    if (hit.every(Boolean)) relations.push({ kind: '삼합', positions: hit.map((h) => h!.p), chars: t.slice(0, 3).join(''), detail: `${t[3]}국`, source: '고전' });
  }
  for (const t of BRANCH_DIRECTIONAL) {
    const hit = t.slice(0, 3).map((x) => brSet.find((y) => y.b === x));
    if (hit.every(Boolean)) relations.push({ kind: '방합', positions: hit.map((h) => h!.p), chars: t.slice(0, 3).join(''), detail: `${t[3]}방`, source: '고전' });
  }

  // 신살
  const sinsal: Sinsal[] = [];
  const pushSinsal = (name: string, target: Branch, basis: string, source: Sinsal['source']) => {
    const where = positions.filter((p) => br(p) === target);
    if (where.length) {
      const prior = sinsal.find((s) => s.name === name && s.basis === basis);
      if (!prior) sinsal.push({ name, positions: where, basis, source });
    }
  };
  for (const ref of ['year', 'day'] as const) {
    const g = SAMHAP_SINSAL.find((x) => x.group.includes(br(ref)));
    if (!g) continue;
    const basis = `${POS_KO[ref]}지 ${br(ref)} 기준`;
    pushSinsal('역마살', g.yeokma, basis, '속설');
    pushSinsal('도화살', g.dohwa, basis, '속설');
    pushSinsal('화개살', g.hwagae, basis, '속설');
  }
  for (const b of CHEONEUL[dm]) pushSinsal('천을귀인', b, `일간 ${dm} 기준`, '고전');
  pushSinsal('홍염살', HONGYEOM[dm], `일간 ${dm} 기준`, '속설');
  const yi = YANGIN[dm];
  if (yi) pushSinsal('양인', yi, `일간 ${dm} 기준`, '고전');
  if (GOEGANG.includes(pillars.day!)) sinsal.push({ name: '괴강살', positions: ['day'], basis: `일주 ${pillars.day}`, source: '속설' });
  for (const p of positions)
    if (BAEKHO.includes(pillars[p]!)) sinsal.push({ name: '백호대살', positions: [p], basis: `${POS_KO[p]}주 ${pillars[p]}`, source: '속설' });

  // 공망(일주 순중)
  const di = sexagenaryIndex(pillars.day!);
  const xunStart = di - (di % 10);
  const gongmang = [BRANCHES[(xunStart + 10) % 12], BRANCHES[(xunStart + 11) % 12]] as Branch[];

  // 강약(규칙 기반 후보)
  const me = STEM_ELEMENT[dm];
  const supports = (e: Element) => e === me || GENERATES[e] === me;
  const weights: [string, Element, number][] = [];
  for (const p of positions) {
    if (p !== 'day') weights.push([`${POS_KO[p]}간`, STEM_ELEMENT[stem(p)], 1]);
    const w = p === 'month' ? 3 : p === 'day' ? 1.5 : 1;
    weights.push([`${POS_KO[p]}지`, BRANCH_ELEMENT[br(p)], w]);
  }
  const total = weights.reduce((s, x) => s + x[2], 0);
  const support = weights.filter((x) => supports(x[1])).reduce((s, x) => s + x[2], 0);
  const ratio = Math.round((support / total) * 100) / 100;
  const leaning = ratio >= 0.55 ? '신강 경향' : ratio <= 0.45 ? '신약 경향' : '중화 경계';

  // 격국 후보: 월지 지장간 중 천간에 투출한 것 우선(정기→중기→여기), 없으면 정기
  const monthHidden = [...HIDDEN_STEMS[br('month')]].reverse();
  const otherStems = positions.filter((p) => p !== 'day').map((p) => stem(p));
  const structureCandidates: string[] = [];
  for (const s of monthHidden) {
    if (otherStems.includes(s)) structureCandidates.push(`${gyeokName(tenGod(dm, s))} (월지 ${br('month')}의 ${s} 투간)`);
  }
  if (!structureCandidates.length) structureCandidates.push(`${gyeokName(tenGod(dm, monthHidden[0]))} (월지 정기 ${monthHidden[0]}, 투간 없음)`);

  const mb = br('month');
  const season =
    ['寅', '卯', '辰'].includes(mb) ? { name: '봄', johuNote: '봄 출생 — 조후는 대체로 급하지 않음, 억부 위주' } :
    ['巳', '午', '未'].includes(mb) ? { name: '여름', johuNote: '여름 출생 — 조열하면 수(水)로 식히는 조후를 함께 검토' } :
    ['申', '酉', '戌'].includes(mb) ? { name: '가을', johuNote: '가을 출생 — 금기(金氣)가 강하면 화·수 쓰임을 함께 검토' } :
    { name: '겨울', johuNote: '겨울 출생 — 한습하면 화(火)로 데우는 조후를 우선 검토' };

  return {
    hiddenStems: hidden,
    tenGods: { stems: tenStems, branches: tenBranches },
    fiveElements: { visible, withHidden },
    relations,
    sinsal,
    gongmang,
    strength: {
      deukryeong: supports(BRANCH_ELEMENT[mb]),
      deukji: supports(BRANCH_ELEMENT[br('day')]),
      supportScore: support,
      totalScore: total,
      ratio,
      leaning,
      note: '가중치(월지 3, 일지 1.5, 나머지 1) 기반 규칙 점수. 통근 깊이·합화·조후를 반영하지 않으므로 최종 판단은 해석 단계에서 학파별로 다시 한다.',
    } as CandidateChart['strength'],
    structureCandidates,
    season,
  };
}

function gyeokName(g: TenGod): string {
  if (g === '비견') return '건록격(월비격)';
  if (g === '겁재') return '양인격/월겁격';
  return `${g}격`;
}

export function computeChart(input: BirthInput): ChartResult {
  const notes: string[] = [];
  validate(input);

  let solar = { y: input.year, m: input.month, d: input.day };
  if (input.calendar === 'lunar') {
    solar = lunarToSolar(input.year, input.month, input.day, !!input.leapMonth);
    notes.push(
      `음력 ${input.year}-${input.month}-${input.day}${input.leapMonth ? '(윤달)' : ''} → 양력 ${solar.y}-${solar.m}-${solar.d}. 변환 라이브러리는 중국 역법 기준이라 한국 음력과 드물게 하루 차이날 수 있으니 양력 확인을 권장.`,
    );
  }

  const hasTime = input.time !== null && input.timeAccuracy !== 'unknown';
  const t = hasTime ? input.time! : { hour: 12, minute: 0 };
  if (!hasTime) notes.push('출생시간 모름 — 시주 없이 삼주로 계산. 대운수는 정오 가정이라 최대 ±4개월 오차.');

  const tz = input.place.timeZone;
  const birthUtc = wallClockToUtc(solar.y, solar.m, solar.d, t.hour, t.minute, tz);
  const actualOffset = offsetMinutesAt(birthUtc, tz);
  const std = standardOffsetMinutes(birthUtc, tz);
  const dstApplied = actualOffset !== std.minutes;
  if (dstApplied) notes.push(`서머타임 기간 출생 — 시계 시각에서 ${actualOffset - std.minutes}분을 빼 표준시로 환산.`);
  if (!std.certain && tz !== 'Asia/Seoul') notes.push('해당 시간대의 그해 표준시를 추정값으로 처리 — 서머타임 여부를 직접 확인 권장.');
  if (tz === 'Asia/Seoul' && std.minutes === 510) notes.push('표준시 UTC+8:30 시기(1908–1911 또는 1954.3.21–1961.8.9) 출생.');

  const lonCorr = input.place.lon * 4; // 분, UTC 기준 평균태양시
  const eot = equationOfTimeMinutes(birthUtc);
  const standardParts = shiftToParts(birthUtc, std.minutes);
  const trueParts = shiftToParts(birthUtc, lonCorr + eot);

  const ym = yearMonthPillars(birthUtc);
  const toJiePrevH = (birthUtc - ym.prev.utcMs) / 3_600_000;
  const toJieNextH = (ym.next.utcMs - birthUtc) / 3_600_000;
  if (toJiePrevH < 24 || toJieNextH < 24)
    notes.push(`절입 시각과 24시간 이내(${toJiePrevH < 24 ? `${ym.prev.nameKo} 후 ${toJiePrevH.toFixed(1)}시간` : `${ym.next.nameKo} 전 ${toJieNextH.toFixed(1)}시간`}) — 출생시각이 틀리면 월주${ym.prev.order === 0 || ym.next.order === 0 ? '·년주' : ''}가 바뀔 수 있음.`);

  // 후보 생성
  const combos: { timeMode: TimeMode; ziRule: ZiRule; parts: ClockParts }[] = [];
  for (const timeMode of ['standard', 'trueSolar'] as TimeMode[])
    for (const ziRule of ['split', 'nextDay'] as ZiRule[])
      combos.push({ timeMode, ziRule, parts: timeMode === 'standard' ? standardParts : trueParts });

  const byKey = new Map<string, CandidateChart>();
  for (const c of combos) {
    const dh = dayHour(c.parts, c.ziRule, hasTime);
    const pillars: Record<Position, string | null> = { year: ym.yearPillar, month: ym.monthPillar, day: dh.day, hour: dh.hour };
    const key = `${pillars.day}|${pillars.hour}`;
    const prior = byKey.get(key);
    if (prior) {
      prior.options.push({ timeMode: c.timeMode, ziRule: c.ziRule });
      continue;
    }
    const pillarsKo = Object.fromEntries(Object.entries(pillars).map(([k, v]) => [k, v ? toKo(v) : null])) as Record<Position, string | null>;
    const a = analyze(pillars);
    const cand: CandidateChart = {
      id: `c${byKey.size + 1}`,
      options: [{ timeMode: c.timeMode, ziRule: c.ziRule }],
      pillarClock: fmtParts(c.parts),
      pillars,
      pillarsKo,
      ...a,
    };
    if (hasTime && input.timeAccuracy === 'approx') {
      const alts: { clock: string; hour: string }[] = [];
      for (const delta of [-60, -30, 30, 60]) {
        const p = shiftToParts(birthUtc + delta * MIN, c.timeMode === 'standard' ? std.minutes : lonCorr + eot);
        const h = dayHour(p, c.ziRule, true);
        if (h.hour !== dh.hour && !alts.find((x) => x.hour === h.hour)) alts.push({ clock: `${delta > 0 ? '+' : ''}${delta}분`, hour: `${h.day} ${h.hour}` });
      }
      if (alts.length) cand.hourAlternatives = alts;
    }
    byKey.set(key, cand);
  }
  const candidates = [...byKey.values()];
  if (candidates.length > 1)
    notes.push(`시각 기준(표준시/진태양시)·자시 처리 학파에 따라 일주·시주가 ${candidates.length}가지로 갈림 — 하나를 선택해야 해석 가능.`);
  if (hasTime) {
    for (const [label, p] of [['표준시', standardParts], ['진태양시', trueParts]] as const) {
      const m = (p.minuteOfDay + 60) % 120;
      if (m < 10 || m > 110) notes.push(`${label} ${fmtParts(p)} — 시진 경계 10분 이내라 출생시각 오차에 시주가 민감.`);
    }
  }

  // 대운
  const yearStem = ym.yearPillar[0] as Stem;
  const forward = isYangStem(yearStem) === (input.gender === 'M');
  const diffMs = forward ? ym.next.utcMs - birthUtc : birthUtc - ym.prev.utcMs;
  const days = diffMs / DAY;
  const startAgeExact = Math.round((days / 3) * 100) / 100;
  const daeunsu = Math.max(1, Math.round(days / 3));
  const monthIdx = sexagenaryIndex(ym.monthPillar);
  const birthYearFrac = solar.y + (Date.UTC(solar.y, solar.m - 1, solar.d) - Date.UTC(solar.y, 0, 1)) / (365.2422 * DAY);
  const list = Array.from({ length: 10 }, (_, i) => {
    const pillar = sexagenary(monthIdx + (forward ? i + 1 : -(i + 1)));
    const startAge = Math.round((startAgeExact + i * 10) * 100) / 100;
    const startYear = Math.floor(birthYearFrac + startAge);
    return { order: i + 1, pillar, pillarKo: toKo(pillar), startAge, startYear, endYear: startYear + 9 };
  });

  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const [ty, tm, td] = today.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td, 3); // KST 정오
  const curSajuYear = todayUtc >= ipchunUtc(ty) ? ty : ty - 1;
  const curDaeun = [...list].reverse().find((d) => d.startYear <= curSajuYear) ?? null;
  const seunOf = (y: number) => ({ year: y, pillar: sexagenary(y - 4), pillarKo: toKo(sexagenary(y - 4)) });

  return {
    input,
    solarDate: solar,
    birthUtc: new Date(birthUtc).toISOString(),
    clocks: {
      wall: `${solar.y}-${String(solar.m).padStart(2, '0')}-${String(solar.d).padStart(2, '0')} ${hasTime ? `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}` : '(시간 모름)'}`,
      utcOffset: fmtOffset(actualOffset),
      standardOffset: fmtOffset(std.minutes),
      dstApplied,
      standard: fmtParts(standardParts),
      trueSolar: fmtParts(trueParts),
      longitudeCorrectionMin: Math.round((lonCorr - std.minutes) * 10) / 10,
      equationOfTimeMin: Math.round(eot * 10) / 10,
    },
    jie: {
      prev: { name: ym.prev.nameKo, kst: kst(ym.prev.utcMs), utc: new Date(ym.prev.utcMs).toISOString() },
      next: { name: ym.next.nameKo, kst: kst(ym.next.utcMs), utc: new Date(ym.next.utcMs).toISOString() },
    },
    candidates,
    daeun: {
      direction: forward ? 'forward' : 'backward',
      directionBasis: `년간 ${yearStem}(${isYangStem(yearStem) ? '양' : '음'}) · ${input.gender === 'M' ? '남' : '여'} → ${forward ? '순행(다음 절입까지)' : '역행(이전 절입부터)'}`,
      daysToJie: Math.round(days * 100) / 100,
      calc: `${Math.round(days * 100) / 100}일 ÷ 3 = ${startAgeExact}년 → 대운수 ${daeunsu}`,
      startAgeExact,
      daeunsu,
      list,
      current: curDaeun ? { pillar: curDaeun.pillar, pillarKo: curDaeun.pillarKo, startYear: curDaeun.startYear } : null,
    },
    seun: {
      today,
      current: seunOf(curSajuYear),
      upcoming: Array.from({ length: 10 }, (_, i) => seunOf(curSajuYear + 1 + i)),
    },
    notes,
  };
}

function validate(i: BirthInput) {
  const bad = (m: string) => {
    throw new Error(m);
  };
  if (!Number.isInteger(i.year) || i.year < 1900 || i.year > 2100) bad('연도는 1900–2100 사이여야 합니다');
  if (!Number.isInteger(i.month) || i.month < 1 || i.month > 12) bad('월이 올바르지 않습니다');
  if (!Number.isInteger(i.day) || i.day < 1 || i.day > 31) bad('일이 올바르지 않습니다');
  if (i.calendar === 'solar') {
    const d = new Date(Date.UTC(i.year, i.month - 1, i.day));
    if (d.getUTCMonth() !== i.month - 1) bad('존재하지 않는 날짜입니다');
  }
  if (i.time && (i.time.hour < 0 || i.time.hour > 23 || i.time.minute < 0 || i.time.minute > 59)) bad('시각이 올바르지 않습니다');
  if (!['M', 'F'].includes(i.gender)) bad('성별(M/F)이 필요합니다');
  if (typeof i.place?.lon !== 'number' || Math.abs(i.place.lon) > 180) bad('출생지 경도가 필요합니다');
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: i.place.timeZone });
  } catch {
    bad('알 수 없는 시간대입니다');
  }
}
