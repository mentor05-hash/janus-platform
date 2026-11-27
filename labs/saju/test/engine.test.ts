import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeChart, type BirthInput } from '../src/engine/chart.js';
import { Solar } from '../src/engine/solarTerms.js';
import { offsetMinutesAt, standardOffsetMinutes, wallClockToUtc } from '../src/engine/time.js';

const SEOUL = { name: '서울', lon: 126.98, lat: 37.57, timeZone: 'Asia/Seoul' };
const base = (o: Partial<BirthInput>): BirthInput => ({
  calendar: 'solar', year: 1990, month: 5, day: 15, time: { hour: 14, minute: 30 },
  timeAccuracy: 'exact', place: SEOUL, gender: 'M', today: '2026-11-27', ...o,
});
const opt = (c: ReturnType<typeof computeChart>, timeMode: string, ziRule: string) =>
  c.candidates.find((x) => x.options.some((o) => o.timeMode === timeMode && o.ziRule === ziRule))!;

// ── 1. 독립 구현(lunar-javascript EightChar)과 무작위 대조 ─────────────
// 같은 고정 시간대(UTC+8)·같은 자시 규칙이면 네 기둥이 모두 같아야 한다.
test('lunar-javascript 팔자와 무작위 2000건 일치 (UTC+8 고정, 표준시)', () => {
  let seed = 20261127;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const place = { lon: 120, timeZone: 'Etc/GMT-8' };
  let checked = 0;
  for (let i = 0; i < 2000; i++) {
    const y = 1901 + Math.floor(rnd() * 198);
    const m = 1 + Math.floor(rnd() * 12);
    const d = 1 + Math.floor(rnd() * 28);
    const h = Math.floor(rnd() * 24);
    const mi = Math.floor(rnd() * 60);
    const c = computeChart(base({ year: y, month: m, day: d, time: { hour: h, minute: mi }, place }));
    for (const [rule, sect] of [['nextDay', 1], ['split', 2]] as const) {
      const ec = Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar().getEightChar();
      ec.setSect(sect);
      const lib = [ec.getYear(), ec.getMonth(), ec.getDay(), ec.getTime()].join(' ');
      const p = opt(c, 'standard', rule).pillars;
      const ours = [p.year, p.month, p.day, p.hour].join(' ');
      assert.equal(ours, lib, `${y}-${m}-${d} ${h}:${mi} ${rule}`);
      checked++;
    }
  }
  assert.equal(checked, 4000);
});

// ── 2. 알려진 기준값 ───────────────────────────────────────────────
test('2000-01-01 일주 = 戊午, 1900-01-01 일주 = 甲戌', () => {
  assert.equal(computeChart(base({ year: 2000, month: 1, day: 1, time: { hour: 12, minute: 0 } })).candidates[0].pillars.day, '戊午');
  assert.equal(computeChart(base({ year: 1900, month: 1, day: 1, time: { hour: 12, minute: 0 } })).candidates[0].pillars.day, '甲戌');
});

test('세운: 2026-11-27 기준 丙午년, 2027-02-01은 아직 丙午년(입춘 전)', () => {
  assert.equal(computeChart(base({})).seun.current.pillar, '丙午');
  assert.equal(computeChart(base({ today: '2027-02-01' })).seun.current.pillar, '丙午');
  assert.equal(computeChart(base({ today: '2027-02-10' })).seun.current.pillar, '丁未');
});

// ── 3. 한국 표준시·서머타임(tzdb) ───────────────────────────────────
test('Asia/Seoul 표준시 변천표와 tzdb 실제 오프셋의 차이는 0 또는 서머타임 60분뿐', () => {
  for (let y = 1912; y <= 2030; y++) {
    for (let m = 0; m < 12; m++) {
      const t = Date.UTC(y, m, 15, 3);
      const diff = offsetMinutesAt(t, 'Asia/Seoul') - standardOffsetMinutes(t, 'Asia/Seoul').minutes;
      assert.ok(diff === 0 || diff === 60, `${y}-${m + 1}: diff ${diff}`);
      if (diff === 60) assert.ok([1948, 1949, 1950, 1951, 1955, 1956, 1957, 1958, 1959, 1960, 1987, 1988].includes(y), `${y} DST`);
    }
  }
});

test('1958-07-01 서울 14:30(서머타임, UTC+9:30) → 표준시 13:30, UTC 05:00', () => {
  const c = computeChart(base({ year: 1958, month: 7, day: 1 }));
  assert.equal(c.clocks.dstApplied, true);
  assert.equal(c.clocks.utcOffset, 'UTC+09:30');
  assert.equal(c.clocks.standardOffset, 'UTC+08:30');
  assert.equal(c.clocks.standard, '1958-07-01 13:30');
  assert.equal(c.birthUtc, '1958-07-01T05:00:00.000Z');
});

test('1987-07-01 서울 00:30(서머타임) → 표준시 전날 23:30, 자시 학파에 따라 일주 분기', () => {
  const c = computeChart(base({ year: 1987, month: 7, day: 1, time: { hour: 0, minute: 30 } }));
  assert.equal(c.clocks.standard, '1987-06-30 23:30');
  const split = opt(c, 'standard', 'split').pillars;
  const next = opt(c, 'standard', 'nextDay').pillars;
  assert.notEqual(split.day, next.day);
  assert.equal(split.hour, next.hour); // 시주는 같다(다음날 子시)
});

test('wallClockToUtc: 1961-08-10 표준시 전환 전후', () => {
  assert.equal(new Date(wallClockToUtc(1961, 8, 9, 12, 0, 'Asia/Seoul')).toISOString(), '1961-08-09T03:30:00.000Z');
  assert.equal(new Date(wallClockToUtc(1961, 8, 11, 12, 0, 'Asia/Seoul')).toISOString(), '1961-08-11T03:00:00.000Z');
});

// ── 4. 절입 경계 ───────────────────────────────────────────────────
test('1990 입춘(KST 11:14) 직전·직후로 년주·월주가 바뀐다', () => {
  const before = computeChart(base({ year: 1990, month: 2, day: 4, time: { hour: 11, minute: 13 } }));
  const after = computeChart(base({ year: 1990, month: 2, day: 4, time: { hour: 11, minute: 15 } }));
  assert.equal(before.candidates[0].pillars.year, '己巳');
  assert.equal(before.candidates[0].pillars.month, '丁丑');
  assert.equal(after.candidates[0].pillars.year, '庚午');
  assert.equal(after.candidates[0].pillars.month, '戊寅');
  assert.ok(after.notes.some((n) => n.includes('절입 시각과 24시간 이내')));
});

// ── 5. 진태양시 ────────────────────────────────────────────────────
test('서울 진태양시 = 표준시 - 약 32분 ± 균시차', () => {
  const c = computeChart(base({ year: 2000, month: 4, day: 15, time: { hour: 12, minute: 0 } })); // 균시차 ≈ 0
  assert.ok(Math.abs(c.clocks.longitudeCorrectionMin - -32.1) < 0.2);
  assert.ok(Math.abs(c.clocks.equationOfTimeMin) < 1);
  assert.match(c.clocks.trueSolar.slice(11), /^11:2[78]$/); // 12:00 - 32.1분 ± 균시차(분 단위 내림)
});

test('13:10 출생: 표준시는 未시, 진태양시(12:38)는 午시로 시주 분기', () => {
  const c = computeChart(base({ year: 2000, month: 4, day: 15, time: { hour: 13, minute: 10 } }));
  assert.equal(opt(c, 'standard', 'split').pillars.hour![1], '未');
  assert.equal(opt(c, 'trueSolar', 'split').pillars.hour![1], '午');
  assert.equal(c.candidates.length, 2);
});

// ── 6. 음력·윤달 ───────────────────────────────────────────────────
test('음력 2023 윤2월 1일 = 양력 2023-03-22, 평달 2월 1일 = 2023-02-20', () => {
  assert.deepEqual(computeChart(base({ calendar: 'lunar', year: 2023, month: 2, day: 1, leapMonth: true })).solarDate, { y: 2023, m: 3, d: 22 });
  assert.deepEqual(computeChart(base({ calendar: 'lunar', year: 2023, month: 2, day: 1 })).solarDate, { y: 2023, m: 2, d: 20 });
});

// ── 7. 대운 ────────────────────────────────────────────────────────
test('대운 순역: 庚(양)년 남자 순행, 여자 역행 / 대운 간지는 월주에서 이어진다', () => {
  const m = computeChart(base({ gender: 'M' }));
  const f = computeChart(base({ gender: 'F' }));
  assert.equal(m.candidates[0].pillars.month, '辛巳');
  assert.equal(m.daeun.direction, 'forward');
  assert.equal(m.daeun.list[0].pillar, '壬午');
  assert.equal(f.daeun.direction, 'backward');
  assert.equal(f.daeun.list[0].pillar, '庚辰');
  // 순행 일수 + 역행 일수 = 해당 월의 길이(약 29.5~32일)
  const sum = m.daeun.daysToJie + f.daeun.daysToJie;
  assert.ok(sum > 29 && sum < 32.5, String(sum));
});

// ── 8. 시간 모름 · 대략 ─────────────────────────────────────────────
test('시간 모름: 시주 없음, 후보 1개', () => {
  const c = computeChart(base({ time: null, timeAccuracy: 'unknown' }));
  assert.equal(c.candidates.length, 1);
  assert.equal(c.candidates[0].pillars.hour, null);
});

test('시간 대략: ±1시간 내 다른 시주 후보 제시', () => {
  const c = computeChart(base({ time: { hour: 15, minute: 0 }, timeAccuracy: 'approx' }));
  assert.ok(c.candidates[0].hourAlternatives && c.candidates[0].hourAlternatives.length >= 1);
});

// ── 9. 파생값 ──────────────────────────────────────────────────────
test('십성·관계·오행 합계', () => {
  const c = computeChart(base({})).candidates[0]; // 庚午 辛巳 庚辰 癸未
  assert.deepEqual(c.pillars, { year: '庚午', month: '辛巳', day: '庚辰', hour: '癸未' });
  assert.equal(c.tenGods.stems.year, '비견');
  assert.equal(c.tenGods.stems.month, '겁재');
  assert.equal(c.tenGods.stems.hour, '상관');
  assert.equal(c.tenGods.branches.month, '편관'); // 巳 정기 丙
  assert.ok(c.relations.some((r) => r.kind === '육합' && r.chars.includes('午') && r.chars.includes('未')));
  const sum = Object.values(c.fiveElements.visible).reduce((a, b) => a + b, 0);
  assert.equal(sum, 8);
  assert.deepEqual(c.gongmang, ['申', '酉']); // 庚辰 → 甲戌순 → 申酉 공망
});

test('입력 검증', () => {
  assert.throws(() => computeChart(base({ month: 2, day: 30 })), /존재하지 않는 날짜/);
  assert.throws(() => computeChart(base({ place: { lon: 127, timeZone: 'Nowhere/City' } })), /시간대/);
});
