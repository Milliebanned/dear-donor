// Totals and the IRS rules. No AI here: every number on a letter is counted
// by this file, from rows the person can open.
//
// Rules used (IRS Publication 1771):
// - A donor needs a written acknowledgment to deduct any single contribution
//   of $250 or more. Separate gifts are not added together for this test.
// - A payment of more than $75 that is partly a gift and partly for goods or
//   services (a dinner ticket, an auction item) needs a written disclosure of
//   the value received and the deductible part.
// - Donated goods are described, not valued, by the charity.
// - A grant from a donor-advised fund is acknowledged to the fund's sponsor,
//   not the person who recommended it. An employer's matching gift belongs to
//   the employer.
import type { Category, DonorRecord, RowDetails, Txn } from './types.ts';
import type { Unit } from './match.ts';
import { nameTokens } from './match.ts';

export const RECEIPT_THRESHOLD = 25000;
export const DISCLOSURE_THRESHOLD = 7500;

const CASH_GIFTS: Category[] = ['gift', 'gift_with_benefit', 'daf_grant', 'employer_match', 'grant'];

export interface GiftLine {
  txnId: string;
  date: string;
  cents: number | null;
  deductibleCents: number | null;
  category: Category;
  how: string;
  benefitDescription: string | null;
  benefitValueCents: number | null;
  needsBenefitValue: boolean;
  program: string | null;
  tribute: string | null;
  inKindDescription: string | null;
  onBehalfOf: string | null;
}

export interface CreditLine {
  txnId: string;
  date: string;
  cents: number;
  from: string; // e.g. "Fidelity Charitable"
  kind: 'daf_grant' | 'employer_match';
}

export interface DonorYear {
  unitId: string;
  names: string[]; // every way the donor was written
  people: string[][]; // names per person
  email: string;
  address: string;
  gifts: GiftLine[];
  lastYear: GiftLine[];
  credits: CreditLine[];
  cancelled: { txnId: string; reason: string }[];
  totalCents: number;
  deductibleCents: number;
  firstYear: number;
  required: boolean;
  reasons: string[];
  anonymous: boolean;
}

export interface OrgYear {
  year: number;
  raisedCents: number;
  donors: number;
  newDonors: number;
  returningDonors: number;
  lapsed: DonorYear[];
  requiredLetters: number;
  disclosures: number;
  byMonth: number[];
  rowsRead: number;
  notGifts: Partial<Record<Category, number>>;
  biggestMonth: number;
}

const yearOf = (d: string | null) => (d ? Number(d.slice(0, 4)) : null);

function how(t: Txn): string {
  if (/check|chk/i.test(t.source)) return t.ref ? `Check #${t.ref}` : 'Check';
  if (/^\d{1,8}$/.test(t.ref)) return `${t.type || t.source} #${t.ref}`;
  return t.source;
}

function line(t: Txn, cat: Category, d: RowDetails | undefined): GiftLine {
  const cents = t.amountCents;
  const benefit = cat === 'gift_with_benefit' ? (d?.benefitValueCents ?? null) : null;
  return {
    txnId: t.id,
    date: t.date ?? '',
    cents,
    deductibleCents: cents === null ? null : cat === 'gift_with_benefit' ? (benefit === null ? null : Math.max(0, cents - benefit)) : cents,
    category: cat,
    how: how(t),
    benefitDescription: d?.benefitDescription ?? null,
    benefitValueCents: benefit,
    needsBenefitValue: cat === 'gift_with_benefit' && benefit === null,
    program: d?.program ?? null,
    tribute: d?.tribute ?? null,
    inKindDescription: cat === 'in_kind' ? (d?.inKindDescription ?? (t.note || t.memo || 'Donated goods')) : null,
    onBehalfOf: d?.onBehalfOf ?? null,
  };
}

const isAnonymous = (names: string[], emails: string[], addresses: string[]) =>
  !emails.length && !addresses.length && names.every((n) => /anonymous|\bcash\b|\bjar\b|loose change|unknown/i.test(n));

export function buildLedger(opts: {
  year: number;
  units: Unit[];
  records: DonorRecord[];
  txns: Txn[];
  cats: Map<string, Category>;
  details: Map<string, RowDetails>; // by txn id
  benefitOverrides: Map<string, number>; // txn id -> cents, typed by the person
}): { donors: DonorYear[]; org: OrgYear } {
  const { year, units, records, txns, cats, details, benefitOverrides } = opts;
  const recById = new Map(records.map((r) => [r.id, r]));
  const txnById = new Map(txns.map((t) => [t.id, t]));
  const donors: DonorYear[] = [];

  for (const u of units) {
    const recs = u.recordIds.map((id) => recById.get(id)!).filter(Boolean);
    const all = recs.flatMap((r) => r.txnIds.map((id) => txnById.get(id)!)).filter(Boolean);
    const emails = [...new Set(recs.flatMap((r) => r.emails))];
    const addresses = [...new Set(recs.flatMap((r) => r.addresses))];
    const names = [...new Set(recs.map((r) => r.name))];

    // Refunds cancel the matching gift.
    const cancelled: { txnId: string; reason: string }[] = [];
    const dead = new Set<string>();
    for (const r of all.filter((t) => cats.get(t.id) === 'refund')) {
      const target = all
        .filter((t) => !dead.has(t.id) && cats.get(t.id) !== 'refund' && t.amountCents === -(r.amountCents ?? 0) && (t.date ?? '') <= (r.date ?? '9'))
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0];
      dead.add(r.id);
      if (target) {
        dead.add(target.id);
        cancelled.push({ txnId: target.id, reason: `Refunded on ${r.date ?? 'an unknown date'} (row ${r.row} of ${r.source})` });
      }
    }

    const lines = all
      .filter((t) => !dead.has(t.id))
      .filter((t) => {
        const c = cats.get(t.id)!;
        return (CASH_GIFTS.includes(c) && (t.amountCents ?? 0) > 0) || c === 'in_kind';
      })
      .map((t) => {
        const l = line(t, cats.get(t.id)!, details.get(t.id));
        const o = benefitOverrides.get(t.id);
        if (l.category === 'gift_with_benefit' && o !== undefined && l.cents !== null) {
          l.benefitValueCents = o;
          l.deductibleCents = Math.max(0, l.cents - o);
          l.needsBenefitValue = false;
        }
        return l;
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    const gifts = lines.filter((l) => yearOf(l.date) === year);
    const lastYear = lines.filter((l) => yearOf(l.date) === year - 1);
    const years = lines.map((l) => yearOf(l.date)).filter((y): y is number => y !== null);
    const reasons: string[] = [];
    if (gifts.some((g) => g.category !== 'gift_with_benefit' && g.category !== 'in_kind' && (g.cents ?? 0) >= RECEIPT_THRESHOLD))
      reasons.push('A single gift of $250 or more');
    if (gifts.some((g) => g.category === 'gift_with_benefit' && (g.cents ?? 0) > DISCLOSURE_THRESHOLD))
      reasons.push('A payment over $75 that was partly a gift (ticket or auction): the value received must be stated');
    if (gifts.some((g) => g.category === 'in_kind')) reasons.push('Donated goods to describe');

    donors.push({
      unitId: u.id,
      names,
      people: u.people.map((p) => [...new Set(p.map((id) => recById.get(id)?.name ?? ''))]),
      email: emails[0] ?? '',
      address: addresses[0] ?? '',
      gifts,
      lastYear,
      credits: [],
      cancelled,
      totalCents: gifts.reduce((s, g) => s + (g.cents ?? 0), 0),
      deductibleCents: gifts.reduce((s, g) => s + (g.deductibleCents ?? 0), 0),
      firstYear: years.length ? Math.min(...years) : year,
      required: reasons.length > 0,
      reasons,
      anonymous: isAnonymous(names, emails, addresses),
    });
  }

  // Credit DAF grants and employer matches to the person named in the memo.
  for (const d of donors) {
    for (const g of d.gifts) {
      if ((g.category !== 'daf_grant' && g.category !== 'employer_match') || !g.onBehalfOf || g.cents === null) continue;
      const want = nameTokens(g.onBehalfOf);
      const target = donors.find(
        (o) => o !== d && o.names.some((n) => {
          const t = nameTokens(n);
          return want.length > 0 && want.every((w) => t.includes(w));
        }),
      );
      if (target) target.credits.push({ txnId: g.txnId, date: g.date, cents: g.cents, from: d.names[0], kind: g.category });
    }
  }

  const withGifts = donors.filter((d) => d.gifts.length > 0);
  const byMonth = Array.from({ length: 12 }, () => 0);
  for (const d of withGifts) for (const g of d.gifts) if (g.cents) byMonth[Number(g.date.slice(5, 7)) - 1] += g.cents;
  const notGifts: Partial<Record<Category, number>> = {};
  for (const t of txns) {
    const c = cats.get(t.id);
    if (c && !CASH_GIFTS.includes(c) && c !== 'in_kind') notGifts[c] = (notGifts[c] ?? 0) + 1;
  }
  const named = withGifts.filter((d) => !d.anonymous);
  const org: OrgYear = {
    year,
    raisedCents: withGifts.reduce((s, d) => s + d.gifts.reduce((x, g) => x + (g.category === 'in_kind' ? 0 : (g.cents ?? 0)), 0), 0),
    donors: named.length,
    newDonors: named.filter((d) => d.lastYear.length === 0 && d.firstYear === year).length,
    returningDonors: named.filter((d) => d.lastYear.length > 0).length,
    lapsed: donors.filter((d) => d.gifts.length === 0 && d.lastYear.length > 0 && !d.anonymous),
    requiredLetters: named.filter((d) => d.required).length,
    disclosures: named.reduce((s, d) => s + d.gifts.filter((g) => g.category === 'gift_with_benefit' && (g.cents ?? 0) > DISCLOSURE_THRESHOLD).length, 0),
    byMonth,
    rowsRead: txns.length,
    notGifts,
    biggestMonth: byMonth.indexOf(Math.max(...byMonth)),
  };
  return { donors, org };
}

export const dollars = (cents: number | null, opts: { round?: boolean } = {}) =>
  cents === null
    ? '—'
    : (cents / 100).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: opts.round ? 0 : 2,
        maximumFractionDigits: opts.round ? 0 : 2,
      });
