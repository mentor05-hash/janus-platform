// GPT 렌더링용 참조 이미지 내보내기.
// 캔버스 원본(design/source/*.dc.html)을 그대로 읽어 PNG로 렌더링한다 — 캔버스와 같은 그림이 보장된다.
// 사용: cd labs/saju && NODE_PATH=$(npm root -g) node scripts/characters/export-handoff.mjs
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = join(ROOT, 'design/source');
const OUT = join(ROOT, 'design/gpt-handoff');

// ── 부품 컴포넌트(Char.dc.html) 템플릿을 그대로 해석 ──────────────────
const charSrc = readFileSync(join(SRC, 'Char.dc.html'), 'utf8');
const svgTemplate = charSrc.slice(charSrc.indexOf('<svg'), charSrc.indexOf('</svg>') + 6);

const TONES = {
  mint: { body: '#A8DCCB', shade: '#86C4AF', belly: '#D8F1E8', dark: '#5FAF95', ko: '푸른' },
  coral: { body: '#FFB3A7', shade: '#F2968A', belly: '#FFDCD5', dark: '#E57B6E', ko: '붉은' },
  butter: { body: '#FFE08A', shade: '#F2C964', belly: '#FFF1C4', dark: '#E0A93A', ko: '노란' },
  white: { body: '#FFFFFF', shade: '#E9E3EF', belly: '#FFF6E5', dark: '#C9C1D6', ko: '하얀' },
  slate: { body: '#8E9BB8', shade: '#76839F', belly: '#C3CBDC', dark: '#5E6B88', ko: '검은' },
};
const ANIMALS = ['mouse', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];
const MOUTH_Y = { mouse: 85, ox: 98, tiger: 88, rabbit: 83, dragon: 85, snake: 84, horse: 98, sheep: 84, monkey: 85, rooster: 84, dog: 89, pig: 100 };

// Char.dc.html의 renderVals()와 같은 계산
function vals({ animal, tone = 'white', expr = 'default', prop = 'none', size = 1024 }) {
  const base = TONES[tone];
  const c = { ...base, horn: tone === 'butter' ? '#FFF6E5' : '#FFE08A', wool: tone === 'white' ? '#FFF6E5' : '#FFFBF3' };
  const flag = (list, v) => Object.fromEntries(list.map((k) => [k, k === v]));
  const my = MOUTH_Y[animal];
  let mouthD = `M54 ${my} Q60 ${my + 5} 66 ${my}`;
  let mouthFill = 'none';
  if (expr === 'roast') mouthD = `M55 ${my + 1} L65 ${my + 1}`;
  if (expr === 'happy') { mouthD = `M53 ${my} Q60 ${my + 10} 67 ${my} Z`; mouthFill = '#FF8FAB'; }
  if (expr === 'worried') mouthD = `M54 ${my + 2} Q57 ${my - 1} 60 ${my + 2} Q63 ${my + 5} 66 ${my + 2}`;
  if (expr === 'love') mouthD = `M53 ${my} Q60 ${my + 7} 67 ${my}`;
  if (expr === 'sleepy') mouthD = `M57.4 ${my + 1} a2.6 2.2 0 1 0 5.2 0 a2.6 2.2 0 1 0 -5.2 0`;
  return {
    size, c, mouthD, mouthFill,
    is: flag(ANIMALS, animal),
    ex: flag(['default', 'roast', 'happy', 'worried', 'love', 'sleepy'], expr),
    pr: flag(['wood', 'fire', 'earth', 'metal', 'water'], prop),
    showMouth: animal !== 'rooster',
    showBelly: !['ox', 'monkey', 'pig', 'horse', 'tiger', 'dog'].includes(animal),
    label: `${base.ko} ${animal}`,
  };
}

const lookup = (ctx, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
function charSvg(opts) {
  const ctx = vals(opts);
  return svgTemplate
    .replace(/<sc-if value="\{\{\s*([\w.]+)\s*\}\}"[^>]*>([\s\S]*?)<\/sc-if>/g, (_, p, inner) => (lookup(ctx, p) ? inner : ''))
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p) => String(lookup(ctx, p) ?? ''));
}

// ── 만세(CharMascot.dc.html)에서 SVG 추출 ────────────────────────────
const mascotSrc = readFileSync(join(SRC, 'CharMascot.dc.html'), 'utf8');
function mascotSvg(label) {
  const m = mascotSrc.match(new RegExp(`<svg[^>]*aria-label="${label}"[\\s\\S]*?</svg>`));
  if (!m) throw new Error(`만세 SVG 없음: ${label}`);
  return m[0];
}
const sized = (svg, px) => svg.replace(/^<svg([^>]*?)\swidth="[^"]*"\s+height="[^"]*"/, `<svg$1 width="${px}" height="${px}"`);

// ── 렌더링 ──────────────────────────────────────────────────────────
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function png(html, file, { transparent = true, bg = '#FFFFFF' } = {}) {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:${transparent ? 'transparent' : bg}"><div id="r" style="display:inline-flex;background:${transparent ? 'transparent' : bg}">${html}</div></body></html>`);
  await page.locator('#r').screenshot({ path: file, omitBackground: transparent });
}
const row = (items, gap = 40, pad = 40) => `<div style="display:flex;gap:${gap}px;padding:${pad}px;align-items:flex-end">${items.join('')}</div>`;
const grid = (items, cols, gap = 32, pad = 40) => `<div style="display:grid;grid-template-columns:repeat(${cols},auto);gap:${gap}px;padding:${pad}px">${items.join('')}</div>`;

// 생성물 폴더만 지운다(README·가이드·지침 문서는 보존)
const dirs = ['1_만세', '2_십이지', '3_표정참고', '4_변형참고', '0_스타일참고', '업로드용'];
dirs.forEach((d) => { rmSync(join(OUT, d), { recursive: true, force: true }); mkdirSync(join(OUT, d), { recursive: true }); });

// 1. 만세
await png(sized(mascotSvg('만세 정면'), 1024), join(OUT, '1_만세/만세_정면.png'));
await png(row(['만세 정면 턴어라운드', '만세 3/4 측면', '만세 측면', '만세 후면'].map((l) => sized(mascotSvg(l), 480))), join(OUT, '1_만세/만세_턴어라운드.png'), { transparent: false });

// 2. 십이지 (기본 색 = 지지 오행 색)
const ZODIAC = [
  ['mouse', 'slate', '찍찍_쥐'], ['ox', 'butter', '뭉게_소'], ['tiger', 'mint', '어흥_호랑이'], ['rabbit', 'mint', '깡총_토끼'],
  ['dragon', 'butter', '용용_용'], ['snake', 'coral', '쉬잇_뱀'], ['horse', 'coral', '다그닥_말'], ['sheep', 'butter', '몽실_양'],
  ['monkey', 'white', '잔망_원숭이'], ['rooster', 'white', '꼬꼬_닭'], ['dog', 'butter', '멍뭉_개'], ['pig', 'slate', '꿀꿀_돼지'],
];
for (const [i, [animal, tone, name]] of ZODIAC.entries()) {
  await png(charSvg({ animal, tone, size: 1024 }), join(OUT, `2_십이지/${String(i + 1).padStart(2, '0')}_${name}.png`));
}

// 3. 표정 (용·토끼)
const EXPRS = ['default', 'roast', 'happy', 'worried', 'love', 'sleepy'];
await png(grid(EXPRS.map((expr) => charSvg({ animal: 'dragon', tone: 'butter', expr, size: 360 })), 3), join(OUT, '3_표정참고/표정6종_용용.png'), { transparent: false });
await png(grid(EXPRS.map((expr) => charSvg({ animal: 'rabbit', tone: 'mint', expr, size: 360 })), 3), join(OUT, '3_표정참고/표정6종_깡총.png'), { transparent: false });

// 4. 일주 변형 (용 5종)
const VARIANTS = [['mint', 'wood', '갑진_푸른용'], ['coral', 'fire', '병진_붉은용'], ['butter', 'earth', '무진_노란용'], ['white', 'metal', '경진_하얀용'], ['slate', 'water', '임진_검은용']];
await png(row(VARIANTS.map(([tone, prop]) => charSvg({ animal: 'dragon', tone, prop, size: 360 })), 24), join(OUT, '4_변형참고/일주변형5종_용.png'), { transparent: false });
for (const [tone, prop, name] of VARIANTS) await png(charSvg({ animal: 'dragon', tone, prop, size: 1024 }), join(OUT, `4_변형참고/${name}.png`));

// 0. 전체 라인업 (스타일 통일 확인용)
await png(grid([sized(mascotSvg('만세 정면'), 300), ...ZODIAC.map(([animal, tone]) => charSvg({ animal, tone, size: 300 }))], 7, 20), join(OUT, '0_스타일참고/전체라인업.png'), { transparent: false });

await browser.close();

// ChatGPT 프로젝트 파일에 한 번에 올릴 수 있도록 필요한 파일만 평평하게 복사
const UPLOAD = [
  ['1_만세/만세_정면.png', 'A_만세_정면.png'],
  ['1_만세/만세_턴어라운드.png', 'A_만세_턴어라운드.png'],
  ...ZODIAC.map(([, , name], i) => {
    const f = `${String(i + 1).padStart(2, '0')}_${name}.png`;
    return [`2_십이지/${f}`, `B${f}`];
  }),
  ['3_표정참고/표정6종_용용.png', 'C_표정6종_용용.png'],
  ['3_표정참고/표정6종_깡총.png', 'C_표정6종_깡총.png'],
  ['4_변형참고/일주변형5종_용.png', 'D_일주변형5종_용.png'],
  ['0_스타일참고/전체라인업.png', 'E_전체라인업.png'],
  ['명령어사전.md', '명령어사전.md'],
];
for (const [from, to] of UPLOAD) copyFileSync(join(OUT, from), join(OUT, '업로드용', to));
writeFileSync(join(OUT, '.generated'), new Date().toISOString() + '\n');
console.log('완료:', OUT);
