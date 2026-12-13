// Every AI call goes through Netlify AI Gateway. No keys live in this code:
// Netlify injects ANTHROPIC_* and TYPESAFE_* for each function.
//   - Claude Haiku 5.5 (Anthropic) reads and writes: column maps, memo
//     details, the personal paragraph of each letter.
//   - Jev (TypeSafe) decides: what each row is, whether two names are the
//     same donor, whether a paragraph says anything its facts don't. It
//     returns calibrated probabilities, so code can act on sure answers
//     and send unsure ones to a person.
import Anthropic from '@anthropic-ai/sdk';
import { TypeSafeClient } from '@typesafe-ai/sdk';
import type { Questions, SystemOneRequest } from '@typesafe-ai/sdk';
import type { AiCall } from '../../../shared/types.ts';

export const CLAUDE_MODEL = 'claude-haiku-5-5';
export const JEV_MODEL = 'jev-1.14.0';

let anthropic: Anthropic | null = null;
let typesafe: TypeSafeClient | null = null;

export async function claudeJson<T>(opts: {
  step: string;
  purpose: string;
  system: string;
  user: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
  /** false turns thinking off for speed. */
  think?: boolean;
  calls: AiCall[];
}): Promise<T> {
  anthropic ??= new Anthropic({ maxRetries: 2, timeout: 25_000 });
  const t0 = Date.now();
  const res = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: Math.max(opts.maxTokens ?? 4000, 8000), // thinking tokens count against this
    // Writing letters is many short calls that must finish inside the function time
    // limit, so it runs without thinking (Haiku 5.5 allows this at low effort).
    // Reading a file's layout keeps thinking on: it is one call, and accuracy matters.
    ...(opts.think === false ? { thinking: { type: 'disabled' } } : {}),
    system: opts.system,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: opts.schema } },
    messages: [{ role: 'user', content: opts.user }],
  } as Anthropic.MessageCreateParamsNonStreaming);
  opts.calls.push({
    step: opts.step,
    provider: 'Anthropic',
    model: CLAUDE_MODEL,
    purpose: opts.purpose,
    ms: Date.now() - t0,
    inputTokens: res.usage.input_tokens,
    outputTokens: res.usage.output_tokens,
    cached: false,
  });
  if (res.stop_reason === 'refusal') throw new Error('The model declined this request.');
  if (res.stop_reason === 'max_tokens') throw new Error('The model ran out of room before finishing.');
  const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  return JSON.parse(text) as T;
}

export async function jev<const Q extends Questions>(opts: {
  step: string;
  purpose: string;
  request: SystemOneRequest<Q>;
  calls: AiCall[];
}) {
  // The gateway does not accept zstd-compressed bodies, which the SDK sends from 1 KiB up.
  typesafe ??= new TypeSafeClient({ compression: false, maxRetries: 2, timeout: 25_000 } as ConstructorParameters<typeof TypeSafeClient>[0]);
  const t0 = Date.now();
  const res = await typesafe.systemOne({ model: JEV_MODEL, ...opts.request });
  opts.calls.push({
    step: opts.step,
    provider: 'TypeSafe',
    model: res.model,
    purpose: opts.purpose,
    ms: Date.now() - t0,
    inputTokens: res.usage.input_tokens ?? 0,
    outputTokens: res.usage.output_tokens ?? 0,
    cached: false,
  });
  return res;
}

export function chunk<T>(a: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}
