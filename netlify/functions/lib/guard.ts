// Shared wrapper for the AI endpoints: size limit, a daily limit per visitor
// and for the whole site (so the free credits can't be drained), and a cache
// for the built-in sample so repeat demo runs cost nothing.
import { getStore } from '@netlify/blobs';
import type { Context } from '@netlify/functions';
import type { AiCall } from '../../../shared/types.ts';

const PER_VISITOR_PER_DAY = 120;
const SITE_PER_DAY = 400; // about 12 fresh runs a day; the cached sample is free
const MAX_BODY = 600_000;
/** Bump when prompts or models change, so the sample cache never serves old answers. */
const CACHE_VERSION = 'v6';

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function bump(key: string, limit: number): Promise<boolean> {
  const store = getStore('limits');
  const n = Number((await store.get(key)) ?? '0');
  if (n >= limit) return false;
  await store.set(key, String(n + 1));
  return true;
}

export type Handler<B> = (body: B, calls: AiCall[]) => Promise<unknown>;

export function aiEndpoint<B extends { sample?: boolean }>(name: string, handler: Handler<B>) {
  return async (req: Request, context: Context) => {
    if (req.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405 });
    const text = await req.text();
    if (text.length > MAX_BODY) return Response.json({ error: 'That request is too large. Try fewer rows at a time.' }, { status: 413 });
    let body: B;
    try {
      body = JSON.parse(text) as B;
    } catch {
      return Response.json({ error: 'The request was not valid JSON.' }, { status: 400 });
    }
    const day = new Date().toISOString().slice(0, 10);
    const cacheKey = body.sample ? `${CACHE_VERSION}/${name}/${await sha256(text)}` : null;
    if (cacheKey) {
      const hit = (await getStore('sample-cache').get(cacheKey, { type: 'json' })) as { result: Record<string, unknown>; calls: AiCall[] } | null;
      if (hit) return Response.json({ ...hit.result, calls: hit.calls.map((c) => ({ ...c, cached: true })) });
    }
    const visitor = await sha256(`${context.ip ?? 'unknown'}|${day}|dear-donor`);
    if (!(await bump(`${day}/site`, SITE_PER_DAY)) || !(await bump(`${day}/${visitor.slice(0, 24)}`, PER_VISITOR_PER_DAY))) {
      return Response.json({ error: "Today's free AI allowance is used up. Please try again tomorrow." }, { status: 429 });
    }
    const calls: AiCall[] = [];
    try {
      const result = (await handler(body, calls)) as Record<string, unknown>;
      if (cacheKey) await getStore('sample-cache').setJSON(cacheKey, { result, calls });
      return Response.json({ ...result, calls });
    } catch (e) {
      console.error(name, e);
      return Response.json({ error: 'The AI step failed. Please try again.', detail: String(e).slice(0, 300), calls }, { status: 502 });
    }
  };
}
