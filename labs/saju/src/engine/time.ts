// 시각 변환: 출생지 벽시계 → UTC → (표준시 | 진태양시) 벽시계.
// 표준시 변천·서머타임은 IANA tz 데이터베이스(Node ICU 내장)를 단일 출처로 쓴다.
// Asia/Seoul: 1908-04-01 +08:30, 1912 +09:00, 1954-03-21 +08:30, 1961-08-10 +09:00,
// 서머타임 1948–51, 1955–60, 1987–88 (tzdb 'ROK' 규칙). tzdb는 1970년 이전 기록의 정확도를 보증하지 않는다.

const MIN = 60_000;

/** 특정 UTC 시점에서 해당 시간대의 실제 UTC 오프셋(분). 서머타임 포함. */
export function offsetMinutesAt(utcMs: number, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(new Date(utcMs))
    .find((p) => p.type === 'timeZoneName')!.value; // "GMT+09:30" | "GMT"
  const m = name.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** 벽시계 시각(해당 시간대) → UTC ms. 서머타임 경계의 없는/겹치는 시각은 앞쪽 오프셋을 택한다. */
export function wallClockToUtc(
  y: number, mo: number, d: number, h: number, mi: number, timeZone: string,
): number {
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  let guess = naive - offsetMinutesAt(naive, timeZone) * MIN;
  for (let i = 0; i < 3; i++) {
    const next = naive - offsetMinutesAt(guess, timeZone) * MIN;
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

/**
 * 서머타임을 뺀 표준시 오프셋(분).
 * Asia/Seoul은 법정 표준시 변천표로 확정하고, 그 외 시간대는 같은 해 1월·7월 중 작은 값을 표준시로 추정한다
 * (표준시 자체가 바뀐 해에는 틀릴 수 있어 notes로 알린다).
 */
export function standardOffsetMinutes(utcMs: number, timeZone: string): { minutes: number; certain: boolean } {
  if (timeZone === 'Asia/Seoul') {
    const t = utcMs;
    const at = (iso: string) => Date.parse(iso);
    if (t < at('1908-03-31T15:30:00Z')) return { minutes: 8 * 60 + 27, certain: false }; // 지방평균시 근사
    if (t < at('1911-12-31T15:30:00Z')) return { minutes: 510, certain: true };
    if (t < at('1954-03-20T15:00:00Z')) return { minutes: 540, certain: true };
    if (t < at('1961-08-09T15:30:00Z')) return { minutes: 510, certain: true };
    return { minutes: 540, certain: true };
  }
  const year = new Date(utcMs).getUTCFullYear();
  const jan = offsetMinutesAt(Date.UTC(year, 0, 1), timeZone);
  const jul = offsetMinutesAt(Date.UTC(year, 6, 1), timeZone);
  return { minutes: Math.min(jan, jul), certain: jan === jul };
}

/** 균시차(분). NOAA 근사식, 오차 ±1분 이내. 진태양시 = 평균태양시 + 균시차. */
export function equationOfTimeMinutes(utcMs: number): number {
  const d = new Date(utcMs);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((utcMs - start) / 86_400_000) + 1;
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60;
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hour - 12) / 24);
  return (
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  );
}

export interface ClockParts {
  y: number; m: number; d: number; h: number; mi: number;
  /** 자정부터 분 */
  minuteOfDay: number;
}

/** UTC ms + 오프셋(분) → 벽시계 구성요소 */
export function shiftToParts(utcMs: number, offsetMin: number): ClockParts {
  const t = new Date(utcMs + offsetMin * MIN);
  const h = t.getUTCHours();
  const mi = t.getUTCMinutes();
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h, mi, minuteOfDay: h * 60 + mi };
}

export const fmtParts = (p: ClockParts) =>
  `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')} ${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`;

/** 그레고리력 날짜 → 율리우스 일수(정오 기준 정수) */
export function julianDayNumber(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
