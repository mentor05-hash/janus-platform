// 명리 기준표. 표기는 한자(내부 키) + 한글(표시용).
// 출처 구분: 간지·오행·지장간·십성·합충형파해는 [고전] 공통 표준,
// 신살(도화·역마·화개·홍염·귀문 등)은 학파별 표가 갈리는 [속설] 영역이라 표마다 주석으로 변형을 남긴다.

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export const BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'] as const;

export type Stem = (typeof STEMS)[number];
export type Branch = (typeof BRANCHES)[number];
export type Element = '木' | '火' | '土' | '金' | '水';
export const ELEMENTS: Element[] = ['木', '火', '土', '金', '水'];
export const ELEMENT_KO: Record<Element, string> = { 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };

export const STEM_ELEMENT: Record<Stem, Element> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
export const BRANCH_ELEMENT: Record<Branch, Element> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

/** 지장간: [여기, 중기, 정기] 순. 정기가 마지막. */
export const HIDDEN_STEMS: Record<Branch, Stem[]> = {
  子: ['壬', '癸'],
  丑: ['癸', '辛', '己'],
  寅: ['戊', '丙', '甲'],
  卯: ['甲', '乙'],
  辰: ['乙', '癸', '戊'],
  巳: ['戊', '庚', '丙'],
  午: ['丙', '己', '丁'],
  未: ['丁', '乙', '己'],
  申: ['戊', '壬', '庚'],
  酉: ['庚', '辛'],
  戌: ['辛', '丁', '戊'],
  亥: ['戊', '甲', '壬'],
};

export const stemIndex = (s: Stem) => STEMS.indexOf(s);
export const branchIndex = (b: Branch) => BRANCHES.indexOf(b);
export const isYangStem = (s: Stem) => stemIndex(s) % 2 === 0;
/** 지지의 음양은 정기 기준(子=癸 음, 午=丁 음, 巳=丙 양, 亥=壬 양). 십성 판정용. */
export const mainStemOf = (b: Branch): Stem => HIDDEN_STEMS[b][HIDDEN_STEMS[b].length - 1];

export const GENERATES: Record<Element, Element> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
export const CONTROLS: Record<Element, Element> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export type TenGod = '비견' | '겁재' | '식신' | '상관' | '편재' | '정재' | '편관' | '정관' | '편인' | '정인';

export function tenGod(dayMaster: Stem, other: Stem): TenGod {
  const me = STEM_ELEMENT[dayMaster];
  const it = STEM_ELEMENT[other];
  const same = isYangStem(dayMaster) === isYangStem(other);
  if (me === it) return same ? '비견' : '겁재';
  if (GENERATES[me] === it) return same ? '식신' : '상관';
  if (CONTROLS[me] === it) return same ? '편재' : '정재';
  if (CONTROLS[it] === me) return same ? '편관' : '정관';
  return same ? '편인' : '정인';
}

export const ganzhi = (i: number) => STEMS[((i % 10) + 10) % 10] + BRANCHES[((i % 12) + 12) % 12];
/** 60갑자 순번(0=甲子) → 간지 문자열 */
export const sexagenary = (n: number) => {
  const k = ((n % 60) + 60) % 60;
  return STEMS[k % 10] + BRANCHES[k % 12];
};
export const sexagenaryIndex = (gz: string) => {
  const s = STEMS.indexOf(gz[0] as Stem);
  const b = BRANCHES.indexOf(gz[1] as Branch);
  for (let k = 0; k < 60; k++) if (k % 10 === s && k % 12 === b) return k;
  return -1;
};
export const toKo = (gz: string) =>
  [...gz]
    .map((c) => {
      const si = STEMS.indexOf(c as Stem);
      if (si >= 0) return STEMS_KO[si];
      const bi = BRANCHES.indexOf(c as Branch);
      return bi >= 0 ? BRANCHES_KO[bi] : c;
    })
    .join('');

// ── 합·충·형·파·해 ──────────────────────────────────────────────
export const STEM_COMBINE: [Stem, Stem, Element][] = [
  ['甲', '己', '土'], ['乙', '庚', '金'], ['丙', '辛', '水'], ['丁', '壬', '木'], ['戊', '癸', '火'],
];
export const STEM_CLASH: [Stem, Stem][] = [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']];

export const BRANCH_SIX_COMBINE: [Branch, Branch, Element][] = [
  ['子', '丑', '土'], ['寅', '亥', '木'], ['卯', '戌', '火'], ['辰', '酉', '金'], ['巳', '申', '水'], ['午', '未', '火'],
];
export const BRANCH_TRIPLE: [Branch, Branch, Branch, Element][] = [
  ['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金'],
];
export const BRANCH_DIRECTIONAL: [Branch, Branch, Branch, Element][] = [
  ['寅', '卯', '辰', '木'], ['巳', '午', '未', '火'], ['申', '酉', '戌', '金'], ['亥', '子', '丑', '水'],
];
export const BRANCH_CLASH: [Branch, Branch][] = [
  ['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥'],
];
export const BRANCH_PUNISH: { pair: [Branch, Branch]; kind: string }[] = [
  { pair: ['寅', '巳'], kind: '인사신 삼형(무은지형)' },
  { pair: ['巳', '申'], kind: '인사신 삼형(무은지형)' },
  { pair: ['寅', '申'], kind: '인사신 삼형(무은지형)' },
  { pair: ['丑', '戌'], kind: '축술미 삼형(지세지형)' },
  { pair: ['戌', '未'], kind: '축술미 삼형(지세지형)' },
  { pair: ['丑', '未'], kind: '축술미 삼형(지세지형)' },
  { pair: ['子', '卯'], kind: '자묘형(무례지형)' },
];
export const SELF_PUNISH: Branch[] = ['辰', '午', '酉', '亥'];
export const BRANCH_BREAK: [Branch, Branch][] = [
  ['子', '酉'], ['丑', '辰'], ['寅', '亥'], ['卯', '午'], ['巳', '申'], ['未', '戌'],
];
export const BRANCH_HARM: [Branch, Branch][] = [
  ['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌'],
];
/** 원진: 子未 丑午 寅酉 卯申 辰亥 巳戌 */
export const WONJIN: [Branch, Branch][] = [
  ['子', '未'], ['丑', '午'], ['寅', '酉'], ['卯', '申'], ['辰', '亥'], ['巳', '戌'],
];
/** 귀문관살: 가장 흔한 표(子酉 丑午 寅未 卯申 辰亥 巳戌). 子未·寅酉를 넣는 변형도 있다. */
export const GWIMUN: [Branch, Branch][] = [
  ['子', '酉'], ['丑', '午'], ['寅', '未'], ['卯', '申'], ['辰', '亥'], ['巳', '戌'],
];

// ── 신살 [속설] ─────────────────────────────────────────────────
/** 삼합 그룹 → [역마, 도화, 화개]. 기준 지지는 년지·일지(학파에 따라 일지만 보기도 함). */
export const SAMHAP_SINSAL: { group: Branch[]; yeokma: Branch; dohwa: Branch; hwagae: Branch }[] = [
  { group: ['申', '子', '辰'], yeokma: '寅', dohwa: '酉', hwagae: '辰' },
  { group: ['寅', '午', '戌'], yeokma: '申', dohwa: '卯', hwagae: '戌' },
  { group: ['巳', '酉', '丑'], yeokma: '亥', dohwa: '午', hwagae: '丑' },
  { group: ['亥', '卯', '未'], yeokma: '巳', dohwa: '子', hwagae: '未' },
];
/** 천을귀인(일간 기준). 庚을 寅午로 보는 변형이 있다. */
export const CHEONEUL: Record<Stem, Branch[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  辛: ['寅', '午'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
};
/** 홍염살(일간 기준) — 통용 표. 표 자체가 출처마다 일부 다르다. */
export const HONGYEOM: Record<Stem, Branch> = {
  甲: '午', 乙: '午', 丙: '寅', 丁: '未', 戊: '辰', 己: '辰', 庚: '戌', 辛: '酉', 壬: '子', 癸: '申',
};
/** 양인(양간만) */
export const YANGIN: Partial<Record<Stem, Branch>> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
/** 괴강(일주). 戊辰을 넣는 변형도 있다. */
export const GOEGANG = ['庚辰', '庚戌', '壬辰', '壬戌', '戊戌'];
/** 백호대살(어느 주든) */
export const BAEKHO = ['甲辰', '乙未', '丙戌', '丁丑', '戊辰', '壬戌', '癸丑'];
