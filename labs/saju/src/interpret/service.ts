// Claude 호출. 섹션별로 한 번씩 스트리밍 호출하고, 끝나면 출력 검증 결과를 함께 돌려준다.
import Anthropic from '@anthropic-ai/sdk';
import type { CandidateChart, ChartResult } from '../engine/chart.js';
import { SYSTEM_PROMPT, buildUserContent, type SectionId, type Tone, type UserContext } from './prompts.js';
import { validateInterpretation, type Warning } from './validate.js';

export const MODEL = process.env.SAJU_MODEL ?? 'claude-opus-5-5';
type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export const EFFORT = (process.env.SAJU_EFFORT ?? 'medium') as Effort;

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export const hasCredentials = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

export interface InterpretRequest {
  chart: ChartResult;
  cand: CandidateChart;
  context: UserContext;
  section: SectionId;
  tone: Tone;
  structureDecision?: string;
}

export interface InterpretResult {
  text: string;
  warnings: Warning[];
  stopReason: string | null;
  model: string;
  usage: { input: number; output: number; cacheRead: number; cacheWrite: number };
}

export class InterpretError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
  }
}

export async function interpret(req: InterpretRequest, onText: (delta: string) => void, signal?: AbortSignal): Promise<InterpretResult> {
  const { stable, variable } = buildUserContent(req);
  let text = '';
  try {
    const stream = getClient().beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 32000,
        betas: ['server-side-fallback-2026-07-01'],
        // 안전 분류기가 거절하면 서버가 카테고리별 대체 모델로 같은 요청을 다시 돌린다.
        fallbacks: 'default',
        output_config: { effort: EFFORT },
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: stable, cache_control: { type: 'ephemeral' } },
              { type: 'text', text: variable },
            ],
          },
        ],
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        text += event.delta.text;
        onText(event.delta.text);
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') {
      throw new InterpretError('모델이 이 요청의 해석을 거절했습니다. 말투를 한 단계 낮춰 다시 시도해 보세요.', 'refusal');
    }
    return {
      text,
      warnings: validateInterpretation(text, req.chart, req.cand),
      stopReason: final.stop_reason,
      model: final.model,
      usage: {
        input: final.usage.input_tokens,
        output: final.usage.output_tokens,
        cacheRead: final.usage.cache_read_input_tokens ?? 0,
        cacheWrite: final.usage.cache_creation_input_tokens ?? 0,
      },
    };
  } catch (e) {
    if (e instanceof InterpretError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new InterpretError('API 키가 없거나 올바르지 않습니다. ANTHROPIC_API_KEY를 설정하세요.', 'auth');
    if (e instanceof Anthropic.RateLimitError) throw new InterpretError('요청 한도를 넘었습니다. 잠시 후 다시 시도하세요.', 'rate_limit');
    if (e instanceof Anthropic.BadRequestError) throw new InterpretError(`요청 오류: ${e.message}`, 'bad_request');
    if (e instanceof Anthropic.APIConnectionError) throw new InterpretError('Claude API에 연결하지 못했습니다(네트워크).', 'connection');
    if (e instanceof Anthropic.APIError) throw new InterpretError(`API 오류 ${e.status}: ${e.message}`, 'api');
    if (e instanceof Error && e.name === 'AbortError') throw new InterpretError('요청이 취소되었습니다.', 'aborted');
    if (e instanceof Error && /credential|api key|apiKey|authToken/i.test(e.message))
      throw new InterpretError('Claude 인증 정보가 없습니다. ANTHROPIC_API_KEY를 설정하거나 "프롬프트 복사" 모드를 쓰세요.', 'auth');
    throw e;
  }
}
