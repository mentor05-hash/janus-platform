// 로컬 서버: 정적 웹 UI + JSON API + 해석 SSE 스트림. 프레임워크 없이 node:http만 쓴다.
// 개인정보: 출생 정보·사건은 메모리에서만 처리하고 로그·디스크에 남기지 않는다.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITIES } from './engine/cities.js';
import { computeChart, type BirthInput } from './engine/chart.js';
import { SECTIONS, buildCopyPrompt, type SectionId, type Tone, type UserContext } from './interpret/prompts.js';
import { EFFORT, InterpretError, MODEL, hasCredentials, interpret } from './interpret/service.js';

const PORT = Number(process.env.PORT ?? 3200);
const HOST = process.env.HOST ?? '127.0.0.1';
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const MAX_BODY = 64 * 1024;
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const TONES: Tone[] = ['mild', 'spicy', 'roast'];

const json = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};
const fail = (res: ServerResponse, status: number, code: string, message: string) => json(res, status, { error: { code, message } });

async function readJson(req: IncomingMessage): Promise<any> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new InterpretError('요청 본문이 너무 큽니다', 'too_large');
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new InterpretError('JSON 형식이 아닙니다', 'bad_json');
  }
}

function chartFrom(body: any) {
  const input = body?.input as BirthInput;
  if (!input) throw new InterpretError('input이 필요합니다', 'bad_input');
  // 클라이언트가 보낸 원국을 믿지 않고 항상 서버에서 다시 계산한다.
  const chart = computeChart(input);
  const cand = chart.candidates.find((c) => c.id === body.candidateId) ?? (chart.candidates.length === 1 ? chart.candidates[0] : null);
  return { chart, cand };
}

function contextFrom(body: any): UserContext {
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  const c = body?.context ?? {};
  return { job: s(c.job, 200), relationship: s(c.relationship, 200), events: s(c.events, 2000), focus: s(c.focus, 500) };
}

async function handleApi(req: IncomingMessage, res: ServerResponse, path: string) {
  if (req.method === 'GET' && path === '/api/meta') {
    return json(res, 200, {
      data: { cities: CITIES, sections: SECTIONS.map(({ id, title }) => ({ id, title })), hasCredentials: hasCredentials(), model: MODEL, effort: EFFORT },
    });
  }
  if (req.method !== 'POST') return fail(res, 405, 'method', 'POST만 허용됩니다');
  const body = await readJson(req);

  if (path === '/api/chart') {
    return json(res, 200, { data: computeChart(body.input) });
  }

  if (path === '/api/prompt') {
    const { chart, cand } = chartFrom(body);
    if (!cand) return fail(res, 400, 'candidate', '원국 후보를 선택하세요');
    const tone = TONES.includes(body.tone) ? body.tone : 'spicy';
    return json(res, 200, { data: { prompt: buildCopyPrompt(chart, cand, contextFrom(body), tone) } });
  }

  if (path === '/api/interpret') {
    const { chart, cand } = chartFrom(body);
    if (!cand) return fail(res, 400, 'candidate', '원국 후보를 선택하세요');
    const section = body.section as SectionId;
    if (!SECTIONS.some((s) => s.id === section)) return fail(res, 400, 'section', '알 수 없는 섹션');
    const tone = TONES.includes(body.tone) ? body.tone : 'spicy';

    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      const result = await interpret(
        { chart, cand, context: contextFrom(body), section, tone, structureDecision: typeof body.structureDecision === 'string' ? body.structureDecision : undefined },
        (delta) => send('delta', { text: delta }),
        abort.signal,
      );
      send('done', { warnings: result.warnings, stopReason: result.stopReason, model: result.model, usage: result.usage });
    } catch (e) {
      const err = e instanceof InterpretError ? { code: e.code, message: e.message } : { code: 'internal', message: '해석 중 오류가 났습니다' };
      if (!(e instanceof InterpretError)) console.error('[interpret]', (e as Error).message);
      send('error', err);
    }
    return res.end();
  }
  return fail(res, 404, 'not_found', '없는 API');
}

async function serveStatic(res: ServerResponse, path: string) {
  const rel = normalize(path === '/' ? '/index.html' : path).replace(/^([/\\])+/, '');
  if (rel.includes('..')) return fail(res, 400, 'path', '잘못된 경로');
  try {
    const buf = await readFile(join(PUBLIC, rel));
    res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' });
    res.end(buf);
  } catch {
    fail(res, 404, 'not_found', '파일 없음');
  }
}

const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  try {
    if (path.startsWith('/api/')) await handleApi(req, res, path);
    else await serveStatic(res, path);
  } catch (e) {
    const status = e instanceof InterpretError ? 400 : 422;
    if (!res.headersSent) fail(res, status, e instanceof InterpretError ? e.code : 'invalid', (e as Error).message);
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`사주 앱: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(hasCredentials() ? `AI 해석: ${MODEL} (effort ${EFFORT})` : 'AI 해석: API 키 없음 — 원국 계산과 "프롬프트 복사"만 동작 (ANTHROPIC_API_KEY 설정 시 활성)');
});
