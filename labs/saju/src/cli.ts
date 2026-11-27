// 터미널 만세력: npm run chart -- 1990-05-15 14:30 M 서울 [--lunar] [--leap] [--approx] [--json]
import { findCity } from './engine/cities.js';
import { computeChart } from './engine/chart.js';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [date, time, gender = 'M', cityId = '서울'] = args.filter((a) => !a.startsWith('--'));
if (!date) {
  console.log('사용법: npm run chart -- YYYY-MM-DD HH:MM|모름 M|F 도시 [--lunar] [--leap] [--approx] [--json]');
  process.exit(1);
}
const city = findCity(cityId);
if (!city) {
  console.error(`알 수 없는 도시: ${cityId}`);
  process.exit(1);
}
const [y, m, d] = date.split('-').map(Number);
const unknown = !time || time === '모름';
const [hh, mm] = unknown ? [0, 0] : time.split(':').map(Number);

const c = computeChart({
  calendar: flags.has('--lunar') ? 'lunar' : 'solar',
  year: y, month: m, day: d, leapMonth: flags.has('--leap'),
  time: unknown ? null : { hour: hh, minute: mm },
  timeAccuracy: unknown ? 'unknown' : flags.has('--approx') ? 'approx' : 'exact',
  place: city, gender: gender.toUpperCase() === 'F' ? 'F' : 'M',
});

if (flags.has('--json')) {
  console.log(JSON.stringify(c, null, 2));
  process.exit(0);
}

console.log(`\n양력 ${c.clocks.wall} (${city.name}, ${c.clocks.utcOffset}${c.clocks.dstApplied ? ' 서머타임' : ''})`);
console.log(`표준시 ${c.clocks.standard} · 진태양시 ${c.clocks.trueSolar} (경도 ${c.clocks.longitudeCorrectionMin}분, 균시차 ${c.clocks.equationOfTimeMin}분)`);
console.log(`절입: ${c.jie.prev.name} ${c.jie.prev.kst} KST → ${c.jie.next.name} ${c.jie.next.kst} KST\n`);
for (const cand of c.candidates) {
  const p = cand.pillarsKo;
  const opts = cand.options.map((o) => `${o.timeMode === 'standard' ? '표준시' : '진태양시'}/${o.ziRule === 'split' ? '야자시' : '자시일변경'}`).join(', ');
  console.log(`[${cand.id}] 시 ${cand.pillars.hour ?? '--'} 일 ${cand.pillars.day} 월 ${cand.pillars.month} 년 ${cand.pillars.year}   (${p.hour ?? '--'} ${p.day} ${p.month} ${p.year})  ← ${opts}`);
  console.log(`     오행 ${Object.entries(cand.fiveElements.visible).map(([k, v]) => `${k}${v}`).join(' ')} · ${cand.strength.leaning}(${cand.strength.ratio}) · 격국 후보 ${cand.structureCandidates[0]}`);
  const POS: Record<string, string> = { year: '년', month: '월', day: '일', hour: '시' };
  console.log(`     관계 ${cand.relations.map((r) => `${r.kind}(${r.chars}:${r.positions.map((p) => POS[p]).join('')})`).join(' ') || '없음'}`);
  console.log(`     신살 ${[...new Set(cand.sinsal.map((s) => s.name))].join(' ') || '없음'} · 공망 ${cand.gongmang.join('')}`);
  if (cand.hourAlternatives) console.log(`     시각 ±1h 대안: ${cand.hourAlternatives.map((a) => `${a.clock}→${a.hour}`).join(', ')}`);
}
console.log(`\n대운 ${c.daeun.directionBasis} · ${c.daeun.calc}`);
console.log(c.daeun.list.map((d) => `${d.startAge.toFixed(1)}세(${d.startYear}) ${d.pillar}`).join(' | '));
console.log(`현재 대운 ${c.daeun.current?.pillar ?? '대운 전'} · 올해 세운 ${c.seun.current.year} ${c.seun.current.pillar}`);
if (c.notes.length) console.log(`\n주의\n- ${c.notes.join('\n- ')}`);
