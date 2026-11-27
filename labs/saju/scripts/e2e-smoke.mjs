// 브라우저 E2E 스모크: 입력 → 원국 → 후보 선택 → 7개 섹션 해석(목 서버) → 검증 경고 확인.
// 사용: (목 서버 + 앱 실행 후) node scripts/e2e-smoke.mjs [출력폴더]
import { createRequire } from 'node:module';

// playwright는 의존성에 넣지 않았다 — 전역 설치본을 NODE_PATH=$(npm root -g) 로 찾는다(require만 NODE_PATH를 따른다).
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.APP_URL ?? 'http://127.0.0.1:3200';
const OUT = process.argv[2] ?? '.';
const browser = await chromium.launch();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

for (const [label, viewport] of [['desktop', { width: 1200, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE);
  await page.waitForSelector('#city option', { state: 'attached' });

  check(`[${label}] 양력일 때 윤달·직접입력란 숨김`, !(await page.isVisible('#leap-wrap')) && !(await page.isVisible('#custom-place')));
  await page.check('input[name=calendar][value=lunar]');
  check(`[${label}] 음력 선택 시 윤달 표시`, await page.isVisible('#leap-wrap'));
  await page.check('input[name=calendar][value=solar]');

  // 1987-07-01 00:30 부산, 여 — 서머타임 + 자시 경계로 후보가 갈리는 사례
  await page.fill('input[name=year]', '1987');
  await page.fill('input[name=month]', '7');
  await page.fill('input[name=day]', '1');
  await page.fill('input[name=time]', '00:30');
  await page.selectOption('#city', 'busan');
  await page.selectOption('select[name=gender]', 'F');
  await page.click('#birth-form button[type=submit]');
  await page.waitForSelector('#step-chart:not([hidden]) .cand');

  const cands = await page.$$eval('.cand', (els) => els.length);
  check(`[${label}] 후보 2개 표시`, cands === 2, `${cands}개`);
  const notes = await page.$$eval('#notes li', (els) => els.map((e) => e.textContent));
  check(`[${label}] 서머타임 경고`, notes.some((n) => n.includes('서머타임')));

  // 후보 선택 없이 해석 → 차단
  await page.click('#btn-interpret');
  const blocked = await page.textContent('#context-error');
  check(`[${label}] 후보 미선택 시 해석 차단`, blocked.includes('후보'), blocked);

  await page.click('.cand[data-id=c2]');
  check(`[${label}] 후보 선택 시 오류 문구 지움`, (await page.textContent('#context-error')) === '');
  await page.fill('textarea[name=events]', '2006 대학 입학 / 2013 첫 취업 / 2020 이직');
  await page.check('input[name=tone][value=roast]');
  if (label === 'desktop') await page.screenshot({ path: `${OUT}/e2e-chart-${label}.png`, fullPage: true });

  await page.click('#btn-interpret');
  await page.waitForFunction(() => document.querySelectorAll('.section .status').length === 7 &&
    [...document.querySelectorAll('.section .status')].every((s) => s.textContent.startsWith('완료') || s.textContent === '실패'), null, { timeout: 60_000 });
  const statuses = await page.$$eval('.section .status', (els) => els.map((e) => e.textContent));
  check(`[${label}] 7개 섹션 스트리밍 완료`, statuses.every((s) => s.startsWith('완료')), statuses[0]);
  const tables = await page.$$eval('.md table', (els) => els.length);
  check(`[${label}] 마크다운 표 렌더링`, tables >= 7, `${tables}개`);
  const warns = await page.$$eval('.warnings', (els) => els.map((e) => e.textContent));
  check(`[${label}] 틀린 세운 표기 검증 경고`, warns.length === 7 && warns[0].includes('2030년') && warns[0].includes('庚戌'), warns[0]?.slice(0, 80));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(`[${label}] 가로 스크롤 없음`, !overflow);
  check(`[${label}] 페이지 JS 오류 없음`, errors.length === 0, errors.join('; '));
  await page.screenshot({ path: `${OUT}/e2e-report-${label}.png`, fullPage: true });
  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} 통과`);
process.exit(failed ? 1 : 0);
