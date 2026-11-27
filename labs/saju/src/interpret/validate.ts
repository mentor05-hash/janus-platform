// 해석 출력 검증: 모델이 엔진에 없는 간지를 지어냈는지 검사한다.
import type { CandidateChart, ChartResult } from '../engine/chart.js';
import { BRANCHES, STEMS, sexagenary } from '../engine/constants.js';

const GZ = new RegExp(`[${STEMS.join('')}][${BRANCHES.join('')}]`, 'g');
const YEAR_GZ = new RegExp(`((?:19|20|21)\\d{2})\\s*년?\\s*[(（]?\\s*([${STEMS.join('')}][${BRANCHES.join('')}])`, 'g');

export interface Warning {
  kind: 'unknown_ganzhi' | 'wrong_year_ganzhi';
  text: string;
}

export function validateInterpretation(text: string, chart: ChartResult, cand: CandidateChart): Warning[] {
  const allowed = new Set<string>();
  for (const p of Object.values(cand.pillars)) if (p) allowed.add(p);
  for (const d of chart.daeun.list) allowed.add(d.pillar);
  for (let y = chart.solarDate.y; y <= chart.seun.upcoming[chart.seun.upcoming.length - 1].year; y++) allowed.add(sexagenary(y - 4));
  for (const a of cand.hourAlternatives ?? []) for (const g of a.hour.split(' ')) allowed.add(g);

  const warnings: Warning[] = [];
  const seen = new Set<string>();
  // 간지가 아닌 두 글자 조합(예: 지지 쌍 '午未', 천간 쌍 '甲己')은 정규식에 걸리지 않는다 — 간지는 천간+지지 순서만 매칭.
  for (const m of text.matchAll(GZ)) {
    const g = m[0];
    if (!allowed.has(g) && !seen.has(g)) {
      seen.add(g);
      warnings.push({ kind: 'unknown_ganzhi', text: `엔진 결과(원국·대운·출생 이후 세운)에 없는 간지 ${g}` });
    }
  }
  for (const m of text.matchAll(YEAR_GZ)) {
    const year = Number(m[1]);
    const expect = sexagenary(year - 4);
    if (m[2] !== expect) warnings.push({ kind: 'wrong_year_ganzhi', text: `${year}년을 ${m[2]}로 표기 — 실제 세운은 ${expect}` });
  }
  return warnings;
}
