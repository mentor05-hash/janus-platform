// API 키 없이 해석 파이프라인을 시연·검증하는 가짜 Claude 서버.
// 사용: npx tsx scripts/mock-claude.ts  →  ANTHROPIC_BASE_URL=http://127.0.0.1:3299 ANTHROPIC_API_KEY=mock npm start
// Messages API 스트리밍 이벤트 형식(message_start … message_stop)을 그대로 흉내 낸다.
// 응답에는 일부러 틀린 세운 표기(2030년 甲子)를 넣어 출력 검증 경고가 뜨는지 확인할 수 있게 했다.
import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 3299);

const body = (section: string) => `### 일간이 월령을 얻지 못해 버티는 힘이 약하다  ·  [고전] · 근거 강도: 높음
- **근거**: <chart>의 강약 후보와 월지 정기를 보면 일간을 돕는 글자가 적다 (목 응답 — 섹션 ${section})
- **예상 행동**: 남의 기준에 맞추다가 뒤늦게 반발한다
- **반대 구조였다면**: 득령했다면 처음부터 자기 기준을 밀어붙였을 것
- **한마디**: 버티는 게 아니라 미루는 중이다.

| 관점 | 판단 | 근거 |
|---|---|---|
| 정통 | 신약 | 월령 실령 |
| 현대 실전 | 중화에 가까운 신약 | 인성 보조 |

### 세운 표기 검증용 문장  ·  [현대 실전] · 근거 강도: 낮음
- **근거**: 2030년 甲子 세운(일부러 틀린 표기 — 검증 경고가 떠야 정상)
`;

createServer(async (req, res) => {
  let raw = '';
  for await (const c of req) raw += c;
  if (req.method !== 'POST' || !req.url?.startsWith('/v1/messages')) {
    res.writeHead(404).end();
    return;
  }
  const reqBody = JSON.parse(raw);
  const user = reqBody.messages?.[0]?.content?.map((b: { text: string }) => b.text).join('\n') ?? '';
  const section = user.match(/<section>\n(.+)/)?.[1] ?? '?';
  // 요청 형태 점검 로그(원국 내용은 찍지 않는다)
  console.log(JSON.stringify({
    model: reqBody.model, stream: reqBody.stream, fallbacks: reqBody.fallbacks, beta: req.headers['anthropic-beta'],
    effort: reqBody.output_config?.effort, cachedBlocks: JSON.stringify(reqBody).split('"ephemeral"').length - 1,
    hasStructureDecision: user.includes('<structure_decision>'), section,
  }));

  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const send = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  send('message_start', {
    message: { id: 'msg_mock', type: 'message', role: 'assistant', model: reqBody.model, content: [], stop_reason: null, stop_sequence: null,
      usage: { input_tokens: 1200, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 3000 } },
  });
  send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  const text = body(section);
  for (let i = 0; i < text.length; i += 24) {
    send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 24) } });
    await new Promise((r) => setTimeout(r, 5));
  }
  send('content_block_stop', { index: 0 });
  send('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 420 } });
  send('message_stop', {});
  res.end();
}).listen(PORT, '127.0.0.1', () => console.log(`mock claude: http://127.0.0.1:${PORT}`));
