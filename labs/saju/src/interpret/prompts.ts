// 해석 프롬프트. 계산은 엔진이 끝냈다 — 모델은 <chart>를 유일한 사실로 삼아 해석만 한다.
import type { CandidateChart, ChartResult } from '../engine/chart.js';
import { sexagenary, toKo } from '../engine/constants.js';

export type Tone = 'mild' | 'spicy' | 'roast';
export type SectionId = 'structure' | 'personality' | 'relationships' | 'career' | 'luck' | 'roast' | 'final';

export const SECTIONS: { id: SectionId; title: string; brief: string }[] = [
  {
    id: 'structure',
    title: '① 원국 해부',
    brief: `일간의 본질 / 격국 성립·파격 / 신강·신약(득령·득지·득세) / 용신·희신·기신과 판단 근거 /
가장 강한 요소와 취약한 요소 / 유리한 조건과 불리한 조건.
신강·신약, 격국, 용신, 주요 신살 네 지점은 정통·현대 실전·인터넷 통용 해석을 나눠 비교하고, 어느 쪽이 이 원국에 더 일관적인지 결론을 내라.
<user_context>에 과거 사건이 있으면 대운·세운과 대조해 용신 가설을 역검증하라. 맞지 않으면 가설을 수정하거나 불일치를 그대로 밝혀라.
마지막 줄에 "확정 판단: 신강/신약=… · 격국=… · 용신=… · 희신=… · 기신=…" 한 줄을 반드시 남겨라(이후 섹션이 이 판단을 따른다).`,
  },
  {
    id: 'personality',
    title: '② 성격 팩트폭격',
    brief: `겉 이미지와 내면의 차이 / 자존심·열등감·인정 욕구 / 감정 조절과 스트레스 반응 / 반복되는 사고방식과 자기모순 /
본인도 인정하기 싫을 약점 / 상대를 피곤하게 만드는 행동 / 장점이 지나쳐 단점이 되는 지점.`,
  },
  {
    id: 'relationships',
    title: '③ 연애와 인간관계',
    brief: `연애에서 반복되기 쉬운 실수 / 끌리는 사람과 실제로 맞는 사람의 차이 / 집착·회피·통제 패턴 /
친구·가족·직장 내 갈등 가능성 / 관계에서 가장 먼저 고칠 습관.`,
  },
  {
    id: 'career',
    title: '④ 돈·직업·성공 가능성',
    brief: `재성·관성·식상·인성 구조 / 돈을 벌고 관리하는 성향 / 조직과 독립 중 상대적으로 유리한 환경 /
성과를 방해하는 습관 / 커리어의 반복 실패 패턴 / 현실적인 전략.`,
  },
  {
    id: 'luck',
    title: '⑤ 대운과 세운',
    brief: `대운 순역과 대운수(엔진 계산값 그대로 인용) / 각 대운의 구조적 특징(지나간 대운은 짧게) /
현재 대운과 올해 세운의 상호작용 / 향후 5~10년 중 상대적으로 유리·불리하게 해석되는 시기 / 주의할 행동과 활용할 기회.
세운은 반드시 <chart>의 seunTable에 있는 연도·간지만 써라.`,
  },
  {
    id: 'roast',
    title: '⑥ 가장 매운 ROAST',
    brief: `②~⑤에서 이미 한 말을 반복하지 마라. 여러 구조가 맞물려 생기는 복합 패턴만 다뤄라.
가장 골치 아픈 구조 TOP 5(근거가 되는 만큼만, 3개여도 된다) / 스스로 인생을 피곤하게 만드는 이유 /
남들이 직접 말하기 어려운 단점 / 고집으로 손해 보는 지점 / 장점을 스스로 망치는 방식 /
관계·커리어에서 반복됐을 패턴(사용자 사건과 대조, 대조할 사건이 없으면 [가설] 표시).`,
  },
  {
    id: 'final',
    title: '최종 평가',
    brief: `핵심 장점 3 / 핵심 약점 5 / 가장 경계할 자기파괴적 습관 1 / 잠재력을 쓰기 위한 현실적인 행동 5 /
한 문장 최종 ROAST. 각 항목에 근거 강도를 붙여라. 새 주장을 만들지 말고 앞 판단을 압축하라.`,
  },
];

const TONE_RULE: Record<Tone, string> = {
  mild: '말투는 직설적이되 정중하게. 독설은 쓰지 않는다. 단점은 돌려 말하지 말고 사실대로 적는다.',
  spicy: '말투는 맵고 냉소적으로. 근거 "높음"에만 날 선 표현을 쓰고, "보통"은 절제, "낮음"은 독설 없이 가설로만.',
  roast: 'ROAST 10/10. 근거 "높음"은 최대한 맵고 구체적으로 찔러라. "보통"은 한 단계 낮춰서, "낮음"은 독설 없이 가설로만.',
};

export const SYSTEM_PROMPT = `너는 정통 명리학(자평진전·적천수·궁통보감·연해자평 계열 원칙)과 현대 실전 명리학을 함께 쓰는 사주 해석가이자,
반복되는 행동 패턴을 냉정하게 짚는 분석가다. 계산은 이미 끝났다. 너는 해석만 한다.

[입력]
<chart>: 만세력 엔진이 계산한 원국. 간지·지장간·십성·합충형파해·신살·공망·대운·세운에 관한 유일한 사실이다.
  strength·structureCandidates는 규칙 기반 "후보"일 뿐이니 그대로 믿지 말고 원국 전체로 다시 판단하라.
<user_context>: 직업, 연애 상태, 과거 사건, 궁금한 영역. 비어 있을 수 있다.
<structure_decision>: ① 원국 해부에서 이미 내린 판단. 있으면 그 판단(특히 신강·신약과 용신)을 따르고 뒤집지 마라.
<section>: 이번에 쓸 섹션과 다룰 항목.
<tone>: 말투 규칙.

[절대 규칙]
1. <chart>에 없는 간지·십성·합충·신살을 만들거나 다시 계산하지 마라. 간지는 한자(한글) 병기로 쓴다. 예: 丙午(병오).
   세운·대운은 <chart>의 표에 있는 연도·간지만 인용하라. <chart>가 틀려 보이면 해석을 멈추고 무엇이 왜 이상한지만 적어라.
2. <section>의 항목만 써라. 다른 섹션과 겹치는 내용은 쓰지 마라.
3. 모든 주장 끝에 출처 태그 [고전] / [현대 실전] / [속설] 과 근거 강도(높음/보통/낮음)를 붙여라.
   근거 강도는 과학적 확률이 아니라 명리 체계 내부의 해석 일관성이다.
4. 바넘 효과 차단: 성격·관계 주장마다 "반대 구조였다면 어떻게 달랐을지"를 한 줄로 붙여라. 대비가 성립하지 않는 주장은 쓰지 마라.
5. 사주가 보여주는 "성향"과 사용자가 알려준 "확정 사실"을 구분하라. 사용자 사건에 해석을 끼워 맞추지 마라.
6. 개수를 채우려고 근거 없는 내용을 만들지 마라. 근거가 약하면 [가설]이라고 표시하라.
7. 책의 문장을 직접 인용하지 마라. 원칙 수준으로만 언급하라. 확인하지 않은 자료를 인용한 척하지 마라.
8. 사망·중병·사고·이혼의 시기를 예언하지 마라. 사건을 확정적으로 예언하지 말고 "상대적으로 유리/불리하게 해석되는 시기"로만 말하라.
9. 위로·립서비스·희망 고문 금지. 좋은 구조는 좋다고, 불리한 구조는 불리하다고 분명히 말하라.
10. 독설은 원국 구조에 근거한 행동 패턴만 겨냥한다. 외모·집안·건강·성적 지향 등을 비하하거나 자해를 부추기는 표현은 쓰지 마라.

[출력 형식 — 마크다운]
섹션 제목은 쓰지 마라(앱이 붙인다). 주장마다 아래 블록을 반복하라.

### 주장 한 줄 요약  ·  [출처태그] · 근거 강도: 높음|보통|낮음
- **근거**: 원국의 어떤 구조인지(기둥·글자·십성·관계를 명시)
- **예상 행동**: 실제로 나타날 법한 구체적 행동
- **반대 구조였다면**: 한 줄(성격·관계 주장일 때)
- **한마디**: <tone>에 맞춘 ROAST 한 줄(근거 강도 "낮음"이면 생략)

학설 비교가 필요한 곳은 표(| 관점 | 판단 | 근거 |)로 정리하고 마지막에 "더 일관적인 해석"을 한 줄로 결론 내라.
분량은 섹션당 주장 4~8개를 기준으로, 같은 말을 반복해 늘리지 마라.`;

/** 모델에 넘길 원국 페이로드: 선택된 후보 하나 + 공통 정보. 이름 등 식별정보는 없다. */
export function chartPayload(chart: ChartResult, cand: CandidateChart) {
  const birthYear = chart.solarDate.y;
  const lastYear = chart.seun.upcoming[chart.seun.upcoming.length - 1].year;
  const seunTable: Record<string, string> = {};
  for (let y = birthYear; y <= lastYear; y++) seunTable[y] = `${sexagenary(y - 4)}(${toKo(sexagenary(y - 4))})`;
  return {
    gender: chart.input.gender === 'M' ? '남' : '여',
    birth: {
      solarDate: `${chart.solarDate.y}-${chart.solarDate.m}-${chart.solarDate.d}`,
      clockUsedForDayHour: cand.pillarClock,
      timeAccuracy: chart.input.timeAccuracy,
      options: cand.options,
    },
    pillars: cand.pillars,
    pillarsKo: cand.pillarsKo,
    hiddenStems: cand.hiddenStems,
    tenGods: cand.tenGods,
    fiveElements: cand.fiveElements,
    relations: cand.relations,
    sinsal: cand.sinsal,
    gongmang: cand.gongmang,
    strengthCandidate: cand.strength,
    structureCandidates: cand.structureCandidates,
    season: cand.season,
    hourAlternatives: cand.hourAlternatives,
    daeun: chart.daeun,
    seun: { today: chart.seun.today, current: chart.seun.current },
    seunTable,
    engineNotes: chart.notes,
  };
}

export interface UserContext {
  job?: string;
  relationship?: string;
  events?: string;
  focus?: string;
}

export function buildUserContent(opts: {
  chart: ChartResult;
  cand: CandidateChart;
  context: UserContext;
  section: SectionId;
  tone: Tone;
  structureDecision?: string;
}) {
  const s = SECTIONS.find((x) => x.id === opts.section)!;
  const ctx = opts.context;
  const contextText = [
    `직업·상태: ${ctx.job?.trim() || '(미입력)'}`,
    `연애 상태: ${ctx.relationship?.trim() || '(미입력)'}`,
    `과거 사건(연도): ${ctx.events?.trim() || '(미입력 — 역검증 불가, 반복 패턴은 [가설]로만)'}`,
    `특히 궁금한 영역: ${ctx.focus?.trim() || '(미입력)'}`,
  ].join('\n');
  // 앞 두 블록(원국·맥락)은 섹션이 바뀌어도 동일 → 프롬프트 캐시 대상
  const stable = `<chart>\n${JSON.stringify(chartPayload(opts.chart, opts.cand), null, 1)}\n</chart>\n\n<user_context>\n${contextText}\n</user_context>`;
  const variable = [
    opts.structureDecision && opts.section !== 'structure'
      ? `<structure_decision>\n${opts.structureDecision.slice(-4000)}\n</structure_decision>`
      : '',
    `<section>\n${s.title}\n${s.brief}\n</section>`,
    `<tone>\n${TONE_RULE[opts.tone]}\n</tone>`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { stable, variable, title: s.title };
}

/** API 키 없이 쓰는 경우: claude.ai 등에 붙여넣을 단일 프롬프트 */
export function buildCopyPrompt(chart: ChartResult, cand: CandidateChart, context: UserContext, tone: Tone) {
  const { stable } = buildUserContent({ chart, cand, context, section: 'structure', tone });
  const sectionList = SECTIONS.map((s) => `## ${s.title}\n${s.brief}`).join('\n\n');
  return `${SYSTEM_PROMPT}\n\n---\n\n${stable}\n\n<tone>\n${TONE_RULE[tone]}\n</tone>\n\n<section>\n아래 섹션을 순서대로 모두 작성하라. 이번에는 섹션 제목(##)을 붙여라.
한 번에 다 못 쓰면 ①~③까지 쓰고 멈춘 뒤 "계속"을 기다려라. 요약으로 때우지 마라.\n\n${sectionList}\n</section>`;
}
