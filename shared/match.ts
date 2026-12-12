// Who is who. Code builds one record per name per file and proposes pairs
// worth a look (cheap blocking); the decision model judges each pair; code
// joins the accepted pairs with union-find.
import type { Category, Contact, DonorRecord, MatchLevel, MatchResult, Txn } from './types.ts';

export const DONOR_CATEGORIES: Category[] = ['gift', 'gift_with_benefit', 'daf_grant', 'employer_match', 'grant', 'in_kind', 'refund'];

const STOP = new Set(['the', 'and', 'family', 'inc', 'llc', 'co', 'of', 'for', 'mr', 'mrs', 'ms', 'dr', 'rev', 'mx']);

export function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9&\s,-]/g, ' ')
    .split(/[\s,&-]+/)
    .filter((t) => t.length >= 3 && !STOP.has(t));
}

const normEmail = (e: string) => e.trim().toLowerCase();
export function normAddress(a: string): string {
  const m = a
    .toLowerCase()
    .replace(/[.,]/g, ' ')
    .match(/^\s*(\d+)\s+([a-z]+)/);
  return m ? `${m[1]} ${m[2]}` : '';
}

const recordKey = (t: Txn) => `${t.source}::${t.name.trim().toLowerCase()}`;

export function buildRecords(txns: Txn[], cats: Map<string, Category>, contacts: Contact[]): DonorRecord[] {
  const byKey = new Map<string, DonorRecord>();
  const contactByKey = new Map(contacts.map((c) => [c.key.trim().toLowerCase(), c]));
  for (const t of txns) {
    const cat = cats.get(t.id);
    if (!cat || !DONOR_CATEGORIES.includes(cat) || !t.name.trim()) continue;
    const k = recordKey(t);
    let r = byKey.get(k);
    if (!r) {
      r = { id: `r${byKey.size + 1}`, name: t.name.trim(), sources: [t.source], emails: [], addresses: [], txnIds: [] };
      // A contact list is joined by exact name, but only to a record that has no
      // contact details of its own (QuickBooks reports carry none). Otherwise two
      // different people with the same name would be glued together here.
      const c = !t.email && !t.address ? contactByKey.get(t.name.trim().toLowerCase()) : undefined;
      if (c) {
        if (c.email) r.emails.push(c.email);
        if (c.address) r.addresses.push(c.address);
        if (c.fullName && c.fullName.toLowerCase() !== r.name.toLowerCase()) r.sources.push(`contact list: "${c.fullName}"`);
      }
      byKey.set(k, r);
    }
    r.txnIds.push(t.id);
    if (t.email && !r.emails.some((e) => normEmail(e) === normEmail(t.email))) r.emails.push(t.email);
    if (t.address && !r.addresses.includes(t.address)) r.addresses.push(t.address);
  }
  return [...byKey.values()];
}

/** Pairs worth asking about: a shared name word, email or street address. */
export function candidatePairs(records: DonorRecord[], max = 400): [DonorRecord, DonorRecord][] {
  const pairs: [DonorRecord, DonorRecord][] = [];
  const toks = records.map((r) => new Set(nameTokens(r.name)));
  for (let i = 0; i < records.length; i++) {
    for (let j = i + 1; j < records.length; j++) {
      const a = records[i];
      const b = records[j];
      const sharedTok = [...toks[i]].some((t) => toks[j].has(t));
      const sharedEmail = a.emails.some((e) => b.emails.some((f) => normEmail(e) === normEmail(f)));
      const sharedAddr = a.addresses.some((x) => b.addresses.some((y) => normAddress(x) && normAddress(x) === normAddress(y)));
      if (sharedTok || sharedEmail || sharedAddr) pairs.push([a, b]);
      if (pairs.length >= max) return pairs;
    }
  }
  return pairs;
}

/** What code can say for sure about a pair, before any AI. */
export function pairEvidence(a: DonorRecord, b: DonorRecord) {
  const ea = a.emails.map(normEmail);
  const eb = b.emails.map(normEmail);
  const aa = a.addresses.map(normAddress).filter(Boolean);
  const ab = b.addresses.map(normAddress).filter(Boolean);
  const email = ea.length && eb.length ? (ea.some((e) => eb.includes(e)) ? 'match' : 'differ') : 'unknown';
  const address = aa.length && ab.length ? (aa.some((x) => ab.includes(x)) ? 'match' : 'differ') : 'unknown';
  const ta = nameTokens(a.name);
  const tb = nameTokens(b.name);
  const contains = (x: string[], y: string[]) => y.length > 0 && y.every((w) => x.includes(w));
  const joint = /&| and /i.test(a.name) || /&| and /i.test(b.name);
  const initial = (n: string) => {
    const m = n.replace(/^(dr|mr|mrs|ms|rev)\.?\s+/i, '').match(/^([A-Za-z])[a-z]*\.?\s/) ?? n.match(/,\s*([A-Za-z])/) ?? n.match(/\s([A-Za-z])\.?$/);
    return m ? m[1].toLowerCase() : '';
  };
  const suffix = (n: string) => /\b(jr|sr|ii|iii|iv)\b\.?/i.test(n);
  let name = 'only part of the name is shared';
  if (suffix(a.name) !== suffix(b.name)) name = 'one name has a generational suffix (Jr., Sr., II) and the other does not: often a parent and child';
  else if (joint && (contains(ta, tb) || contains(tb, ta))) name = 'one record is a joint gift whose name includes every word of the other';
  else if (contains(ta, tb) || contains(tb, ta)) name = 'every word of one name appears in the other';
  else if (ta.some((w) => tb.includes(w)) && initial(a.name) && initial(a.name) === initial(b.name)) name = 'they share a surname and the same first initial';
  return { email, address, name, conflict: email === 'differ' && address === 'differ' } as const;
}

export function describeRecord(r: DonorRecord, txnsById: Map<string, Txn>): string {
  const memos = r.txnIds
    .map((id) => txnsById.get(id))
    .flatMap((t) => (t ? [t.memo, t.note].filter(Boolean) : []))
    .slice(0, 3);
  return [
    `Name as written: "${r.name}"`,
    `Found in: ${r.sources.join(', ')}`,
    r.emails.length ? `Email: ${r.emails.join(', ')}` : 'Email: none on file',
    r.addresses.length ? `Address: ${r.addresses.join(' | ')}` : 'Address: none on file',
    memos.length ? `Notes on their rows: ${memos.join(' | ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export const AUTO_ACCEPT = 0.7;
export const SORT_REVIEW = 0.65;

/** Pairs a person should look at: unsure, or sure but contradicted by contact details. */
export const needsReview = (m: MatchResult) => (m.conflict && m.choice !== 'different') || (m.probabilities[m.choice] ?? 0) < AUTO_ACCEPT;

/**
 * The review list, without repeats: once the sure answers have joined records
 * into donors, only one question per pair of donors is asked, and a pair that
 * is already joined is not asked at all.
 */
export function reviewList(records: DonorRecord[], results: MatchResult[]): MatchResult[] {
  const sure = new Map<string, MatchLevel>();
  for (const m of results) if (!needsReview(m)) sure.set(pairKey(m.a, m.b), m.choice);
  const units = buildUnits(records, sure);
  const unitOf = new Map(units.flatMap((u) => u.recordIds.map((r) => [r, u.id] as const)));
  const best = new Map<string, MatchResult>();
  const linkP = (m: MatchResult) => (m.probabilities.same_person ?? 0) + (m.probabilities.same_household ?? 0);
  for (const m of results.filter(needsReview)) {
    const ua = unitOf.get(m.a)!;
    const ub = unitOf.get(m.b)!;
    if (ua === ub) continue;
    const k = pairKey(ua, ub);
    const cur = best.get(k);
    if (!cur || linkP(m) > linkP(cur)) best.set(k, m);
  }
  return [...best.values()];
}

export interface Unit {
  id: string;
  recordIds: string[];
  /** Records grouped by person (same_person links). */
  people: string[][];
}

/** Joins records. `decisions` holds the level finally used for each pair (the model's, or the person's override). */
export function buildUnits(records: DonorRecord[], decisions: Map<string, MatchLevel>): Unit[] {
  const parentU = new Map<string, string>();
  const parentP = new Map<string, string>();
  const find = (m: Map<string, string>, x: string): string => {
    let p = m.get(x) ?? x;
    while (p !== (m.get(p) ?? p)) p = m.get(p) ?? p;
    m.set(x, p);
    return p;
  };
  const union = (m: Map<string, string>, a: string, b: string) => {
    const ra = find(m, a);
    const rb = find(m, b);
    if (ra !== rb) m.set(rb, ra);
  };
  for (const [key, level] of decisions) {
    const [a, b] = key.split('|');
    if (level === 'same_person') {
      union(parentP, a, b);
      union(parentU, a, b);
    } else if (level === 'same_household') union(parentU, a, b);
  }
  const units = new Map<string, Unit>();
  for (const r of records) {
    const u = find(parentU, r.id);
    if (!units.has(u)) units.set(u, { id: `u_${u}`, recordIds: [], people: [] });
    units.get(u)!.recordIds.push(r.id);
  }
  for (const unit of units.values()) {
    const byPerson = new Map<string, string[]>();
    for (const id of unit.recordIds) {
      const p = find(parentP, id);
      if (!byPerson.has(p)) byPerson.set(p, []);
      byPerson.get(p)!.push(id);
    }
    unit.people = [...byPerson.values()];
  }
  return [...units.values()];
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function decisionsFrom(results: MatchResult[], overrides: Map<string, MatchLevel>): Map<string, MatchLevel> {
  const out = new Map<string, MatchLevel>();
  for (const m of results) {
    const k = pairKey(m.a, m.b);
    const o = overrides.get(k);
    if (o) out.set(k, o);
    else if (m.conflict && m.choice !== 'different') out.set(k, 'different'); // held for a person
    else if ((m.probabilities[m.choice] ?? 0) >= AUTO_ACCEPT) out.set(k, m.choice);
    else out.set(k, 'different'); // unsure pairs stay apart until a person decides
  }
  return out;
}
