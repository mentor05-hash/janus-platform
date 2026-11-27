// 절입(12절) 시각. 천문 계산은 검증된 역법 라이브러리(lunar-javascript, MIT)에 맡기고 직접 구현하지 않는다.
// lunar-javascript의 절기 시각은 베이징 표준시(UTC+8) 벽시계로 나오므로 UTC로 환산해 쓴다.
// 예: 1990 입춘 = 베이징 10:14 = UTC 02:14 = KST 11:14 (한국천문연구원 역서와 일치).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { Solar, Lunar } = require('lunar-javascript') as { Solar: any; Lunar: any };
export { Solar, Lunar };

/** 12절. order 0 = 寅월(입춘) … 11 = 丑월(소한) */
const JIE: { cn: string; py: string; ko: string }[] = [
  { cn: '立春', py: 'LI_CHUN', ko: '입춘' },
  { cn: '惊蛰', py: 'JING_ZHE', ko: '경칩' },
  { cn: '清明', py: 'QING_MING', ko: '청명' },
  { cn: '立夏', py: 'LI_XIA', ko: '입하' },
  { cn: '芒种', py: 'MANG_ZHONG', ko: '망종' },
  { cn: '小暑', py: 'XIAO_SHU', ko: '소서' },
  { cn: '立秋', py: 'LI_QIU', ko: '입추' },
  { cn: '白露', py: 'BAI_LU', ko: '백로' },
  { cn: '寒露', py: 'HAN_LU', ko: '한로' },
  { cn: '立冬', py: 'LI_DONG', ko: '입동' },
  { cn: '大雪', py: 'DA_XUE', ko: '대설' },
  { cn: '小寒', py: 'XIAO_HAN', ko: '소한' },
];

export interface JieInstant {
  /** 0 = 입춘(寅월 시작) … 11 = 소한(丑월 시작) */
  order: number;
  nameKo: string;
  utcMs: number;
}

const cache = new Map<number, JieInstant[]>();

function jieOfYear(y: number): JieInstant[] {
  const hit = cache.get(y);
  if (hit) return hit;
  const table = Lunar.fromSolar(Solar.fromYmd(y, 6, 1)).getJieQiTable();
  const out: JieInstant[] = [];
  for (const [key, solar] of Object.entries<any>(table)) {
    const order = JIE.findIndex((j) => j.cn === key || j.py === key);
    if (order < 0) continue;
    const utcMs =
      Date.UTC(solar.getYear(), solar.getMonth() - 1, solar.getDay(), solar.getHour(), solar.getMinute(), solar.getSecond()) -
      8 * 3_600_000;
    out.push({ order, nameKo: JIE[order].ko, utcMs });
  }
  cache.set(y, out);
  return out;
}

/** 주어진 시점 전후의 절입 시각 목록(정렬, 중복 제거) */
export function jieAround(utcMs: number): JieInstant[] {
  const y = new Date(utcMs).getUTCFullYear();
  const all = [...jieOfYear(y - 1), ...jieOfYear(y), ...jieOfYear(y + 1)];
  const seen = new Set<number>();
  return all
    .filter((j) => {
      const k = Math.round(j.utcMs / 60_000);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => a.utcMs - b.utcMs);
}

/** 출생 시점 직전(포함)·직후 절입 */
export function surroundingJie(utcMs: number): { prev: JieInstant; next: JieInstant } {
  const list = jieAround(utcMs);
  let i = list.findIndex((j) => j.utcMs > utcMs);
  if (i <= 0) throw new Error('절입 시각 범위를 벗어났습니다');
  return { prev: list[i - 1], next: list[i] };
}

/** 해당 양력 연도의 입춘 시각(UTC) */
export function ipchunUtc(year: number): number {
  const j = jieAround(Date.UTC(year, 5, 1)).find(
    (x) => x.order === 0 && new Date(x.utcMs).getUTCFullYear() === year,
  );
  if (!j) throw new Error(`${year} 입춘을 찾지 못했습니다`);
  return j.utcMs;
}

/** 음력 → 양력. 윤달이면 leap=true. 라이브러리는 중국 역법 기준이라 한국 음력과 드물게 하루 차이날 수 있다. */
export function lunarToSolar(y: number, m: number, d: number, leap: boolean): { y: number; m: number; d: number } {
  const s = Lunar.fromYmd(y, leap ? -m : m, d).getSolar();
  return { y: s.getYear(), m: s.getMonth(), d: s.getDay() };
}
