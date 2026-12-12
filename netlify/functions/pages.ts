// "Your year with us" pages. The treasurer chooses to publish them; each
// page holds first names and the year's gifts only: no surname, address or
// email. Anyone with the link (printed as a QR code on the letter) can open it.
import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import type { DonorPage } from '../../shared/types.ts';


const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);
function clean(p: DonorPage): DonorPage {
  return {
    greeting: clip(p.greeting, 80),
    org: { name: clip(p.org?.name, 120), signer: clip(p.org?.signer, 80), signerTitle: clip(p.org?.signerTitle, 80), giveUrl: /^https:\/\//.test(p.org?.giveUrl ?? '') ? clip(p.org.giveUrl, 300) : '', impactUnit: clip(p.org?.impactUnit, 40), yearFacts: clip(p.org?.yearFacts, 600) },
    year: Number(p.year) || 2026,
    totalCents: Math.max(0, Math.round(Number(p.totalCents) || 0)),
    gifts: (p.gifts ?? []).slice(0, 60).map((g) => ({ date: clip(g.date, 10), cents: Math.round(Number(g.cents) || 0), program: g.program ? clip(g.program, 80) : null })),
    impact: p.impact ? clip(p.impact, 60) : null,
    givingSince: p.givingSince ? Number(p.givingSince) : null,
    firstYear: !!p.firstYear,
    monthly: !!p.monthly,
    programs: (p.programs ?? []).slice(0, 6).map((x) => clip(x, 80)),
    tributes: (p.tributes ?? []).slice(0, 4).map((x) => clip(x, 120)),
    paragraph: clip(p.paragraph, 900),
    goods: (p.goods ?? []).slice(0, 6).map((x) => clip(x, 160)),
    credits: (p.credits ?? []).slice(0, 4).map((x) => clip(x, 200)),
  };
}

const id = () => [...crypto.getRandomValues(new Uint8Array(9))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

export default async (req: Request, context: Context) => {
  const store = getStore('pages');
  if (req.method === 'GET') {
    const pid = new URL(req.url).searchParams.get('id') ?? '';
    if (!/^[a-z0-9]{6,12}$/.test(pid)) return Response.json({ error: 'Not found' }, { status: 404 });
    const page = await store.get(pid, { type: 'json' });
    return page ? Response.json(page, { headers: { 'Cache-Control': 'public, max-age=300' } }) : Response.json({ error: 'Not found' }, { status: 404 });
  }
  if (req.method !== 'POST') return Response.json({ error: 'Use GET or POST.' }, { status: 405 });
  const text = await req.text();
  if (text.length > 900_000) return Response.json({ error: 'Too large.' }, { status: 413 });
  const day = new Date().toISOString().slice(0, 10);
  const lim = getStore('limits');
  const key = `${day}/pages/${(context.ip ?? 'x').replace(/[^0-9a-f.:]/gi, '')}`;
  const n = Number((await lim.get(key)) ?? '0');
  if (n > 20) return Response.json({ error: 'Too many publishes today.' }, { status: 429 });
  await lim.set(key, String(n + 1));
  const { pages } = JSON.parse(text) as { pages: { ref: string; page: DonorPage }[] };
  const out: Record<string, string> = {};
  for (const { ref, page } of (pages ?? []).slice(0, 300)) {
    const pid = id();
    await store.setJSON(pid, clean(page));
    out[ref] = pid;
  }
  return Response.json({ ids: out });
};

export const config: Config = { path: '/api/pages' };
