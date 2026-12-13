// The steps, in order. Runs in the browser; the test script runs it in Node
// against `netlify dev`. Files never leave the browser whole: each step sends
// only what that decision needs.
import { applyMapping, describeForSort, signature } from '../../shared/parse.ts';
import { buildRecords, candidatePairs, describeRecord, pairEvidence, pairKey } from '../../shared/match.ts';
import type { AiCall, Category, Contact, DonorRecord, FileMapping, MatchResult, RawFile, RowDetails, SortResult, Txn } from '../../shared/types.ts';
import type { LetterFacts } from '../../shared/letter.ts';

export interface Api {
  base: string;
  sample: boolean;
  onCalls?: (calls: AiCall[]) => void;
}

async function post<T>(api: Api, path: string, body: unknown): Promise<T> {
  const res = await fetch(`${api.base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(body as object), sample: api.sample }),
  });
  const json = (await res.json().catch(() => ({ error: res.status === 504 || res.status === 502 ? 'That step took too long. Please try again.' : `The server answered ${res.status}.` }))) as T & { calls?: AiCall[]; error?: string; detail?: string };
  if (json.calls?.length) api.onCalls?.(json.calls);
  if (!res.ok || json.error) throw new Error(`${json.error ?? `The server answered ${res.status}.`}${json.detail ? ` (${json.detail})` : ''}`);
  return json;
}

/** Runs promises with at most `n` at once. */
async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

// ------------------------------------------------------------------ 1. Read
export interface ReadFile {
  file: RawFile;
  mapping: FileMapping;
  txns: Txn[];
  contacts: Contact[];
  skipped: number;
}

export async function readFiles(api: Api, files: RawFile[], year: number): Promise<ReadFile[]> {
  return pool(files, 4, async (file) => {
    const { mapping } = await post<{ mapping: FileMapping }>(api, '/api/read', {
      fileName: file.name,
      rows: file.rows.slice(0, 16),
      totalRows: file.rows.length,
      year,
    });
    return { file, mapping, ...applyMapping(file, mapping) };
  });
}

// ------------------------------------------------------------------ 2. Sort
export interface Sorted {
  bySig: Map<string, { result: SortResult; details?: RowDetails; rowIds: string[]; text: string }>;
  cats: Map<string, Category>;
  details: Map<string, RowDetails>;
}

export async function sortRows(api: Api, txns: Txn[]): Promise<Sorted> {
  const groups = new Map<string, Txn[]>();
  for (const t of txns) {
    const s = signature(t);
    if (!groups.has(s)) groups.set(s, []);
    groups.get(s)!.push(t);
  }
  const items = [...groups.entries()].map(([sig, ts]) => ({ sig, text: describeForSort(ts[0], ts.length) }));
  const parts = await pool(chunk(items, 120), 3, (part) =>
    post<{ results: SortResult[]; details: RowDetails[] }>(api, '/api/sort', { items: part }),
  );
  const results = parts.flatMap((p) => p.results);
  const det = new Map(parts.flatMap((p) => p.details).map((d) => [d.sig, d]));
  const bySig = new Map<string, { result: SortResult; details?: RowDetails; rowIds: string[]; text: string }>();
  const cats = new Map<string, Category>();
  const details = new Map<string, RowDetails>();
  for (const r of results) {
    const ts = groups.get(r.sig) ?? [];
    bySig.set(r.sig, { result: r, details: det.get(r.sig), rowIds: ts.map((t) => t.id), text: items.find((i) => i.sig === r.sig)?.text ?? '' });
    for (const t of ts) {
      cats.set(t.id, r.choice);
      const d = det.get(r.sig);
      if (d) details.set(t.id, d);
    }
  }
  return { bySig, cats, details };
}

// ----------------------------------------------------------------- 3. Match
export interface Matched {
  records: DonorRecord[];
  results: MatchResult[];
}

export async function matchDonors(api: Api, txns: Txn[], cats: Map<string, Category>, contacts: Contact[]): Promise<Matched> {
  const records = buildRecords(txns, cats, contacts);
  const byId = new Map(txns.map((t) => [t.id, t]));
  const pairs = candidatePairs(records).map(([a, b]) => {
    const ev = pairEvidence(a, b);
    return { a: a.id, b: b.id, aText: describeRecord(a, byId), bText: describeRecord(b, byId), evidence: `Emails: ${ev.email}. Street addresses: ${ev.address}. Names: ${ev.name}.`, conflict: ev.conflict };
  });
  if (!pairs.length) return { records, results: [] };
  const parts = await pool(chunk(pairs, 80), 3, (part) => post<{ results: MatchResult[] }>(api, '/api/match', { pairs: part }));
  const seen = new Set<string>();
  const conflict = new Map(pairs.map((p) => [pairKey(p.a, p.b), p.conflict]));
  const results = parts
    .flatMap((p) => p.results)
    .filter((r) => !seen.has(pairKey(r.a, r.b)) && seen.add(pairKey(r.a, r.b)))
    .map((r) => ({ ...r, conflict: conflict.get(pairKey(r.a, r.b)) ?? false }));
  return { records, results };
}

// ----------------------------------------------------------------- 5. Write
export interface Written {
  id: string;
  addressee: string;
  salutation: string;
  paragraph: string;
  isOrganization: boolean;
  check: { flagged: number; rewritten: boolean; fallback: boolean };
}

/** Shown when the AI could not write a donor's paragraph; the letter is flagged for the treasurer. */
function plainParagraph(org: string, f: LetterFacts): string {
  const months = f.monthsGiven;
  const when = months.length >= 4 ? 'all through the year' : months.length ? `in ${months.join(' and ')}` : 'this year';
  return `Thank you for standing with ${org} ${when}. Every gift is listed below, and each one went straight to the work.`;
}

/**
 * Writes every letter. A slow or failed batch never fails the whole step: it is
 * retried one donor at a time, and a donor the AI still can't write gets a plain
 * paragraph, flagged so the treasurer reads it (and can press Rewrite).
 */
export async function writeLetters(
  api: Api,
  org: { name: string; signer: string },
  donors: { id: string; facts: LetterFacts }[],
  onProgress?: (done: number, total: number) => void,
): Promise<Written[]> {
  let done = 0;
  const send = (part: { id: string; facts: LetterFacts }[]) =>
    post<{ letters: Written[] }>(api, '/api/write', { orgName: org.name, signer: org.signer, donors: part }).then((r) => r.letters);
  const parts = await pool(chunk(donors, 3), 6, async (part) => {
    let letters: Written[];
    try {
      letters = await send(part);
    } catch {
      letters = await Promise.all(
        part.map(async (d) => {
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              return (await send([d]))[0];
            } catch {
              /* try again, then fall back */
            }
          }
          const names = (d.facts.namesAsWritten as string[]) ?? [];
          return {
            id: d.id,
            addressee: names[0] ?? 'Friend',
            salutation: 'Dear friend,',
            paragraph: plainParagraph(org.name, d.facts),
            isOrganization: false,
            check: { flagged: 1, rewritten: false, fallback: true },
          };
        }),
      );
    }
    done += part.length;
    onProgress?.(done, donors.length);
    return letters;
  });
  return parts.flat();
}

export async function rewriteLetter(api: Api, org: { name: string; signer: string }, donor: { id: string; facts: LetterFacts }, previous: string): Promise<Written> {
  const r = await post<{ letters: Written[] }>(api, '/api/write', { orgName: org.name, signer: org.signer, donors: [donor], redo: previous });
  return r.letters[0];
}
