import { describe, expect, it } from 'vitest';
import { buildLedger } from '../shared/ledger.ts';
import { buildRecords, buildUnits, candidatePairs, pairKey, reviewList } from '../shared/match.ts';
import { legalPart } from '../shared/letter.ts';
import { SAMPLE_ORG } from '../shared/sample.ts';
import type { Category, MatchLevel, RowDetails, Txn } from '../shared/types.ts';

let n = 0;
const t = (p: Partial<Txn>): Txn => ({
  id: `f#${++n}`, file: 'f', source: 'PayPal', row: n, date: '2026-05-01', name: '', email: '', address: '', amountCents: 0,
  type: '', status: '', item: '', memo: '', note: '', ref: '', deposited: '', ...p,
});

function run(txns: Txn[], cats: Category[], matches: [number, number, MatchLevel][] = [], details: Record<number, Partial<RowDetails>> = {}) {
  const catMap = new Map(txns.map((x, i) => [x.id, cats[i]]));
  const records = buildRecords(txns, catMap, []);
  const recOf = (i: number) => records.find((r) => r.txnIds.includes(txns[i].id))!.id;
  const decisions = new Map(matches.map(([a, b, l]) => [pairKey(recOf(a), recOf(b)), l]));
  const units = buildUnits(records, decisions);
  const det = new Map(Object.entries(details).map(([i, d]) => [txns[+i].id, { sig: '', benefitDescription: null, benefitValueCents: null, onBehalfOf: null, tribute: null, program: null, inKindDescription: null, ...d } as RowDetails]));
  return buildLedger({ year: 2026, units, records, txns, cats: catMap, details: det, benefitOverrides: new Map() });
}

describe('the $250 rule', () => {
  it('does not add separate gifts together', () => {
    const txns = Array.from({ length: 12 }, (_, m) => t({ name: 'Kenji Watanabe', amountCents: 4000, date: `2026-${String(m + 1).padStart(2, '0')}-01` }));
    const { donors } = run(txns, txns.map(() => 'gift'));
    expect(donors[0].totalCents).toBe(48000);
    expect(donors[0].required).toBe(false);
  });
  it('requires a letter for one gift of $250', () => {
    const { donors } = run([t({ name: 'A', amountCents: 25000 })], ['gift']);
    expect(donors[0].required).toBe(true);
  });
});

describe('gifts with something in return', () => {
  it('states the value received and the deductible part', () => {
    const txns = [t({ name: 'Anita', source: 'QuickBooks', amountCents: 30000, date: '2026-10-17' })];
    const { donors } = run(txns, ['gift_with_benefit'], [], { 0: { benefitDescription: 'Harvest Supper dinner for two', benefitValueCents: 11000 } });
    expect(donors[0].deductibleCents).toBe(19000);
    expect(donors[0].reasons.join()).toMatch(/\$75/);
    const legal = legalPart(donors[0], SAMPLE_ORG);
    expect(legal.statements[0]).toContain('$110.00');
    expect(legal.statements[0]).toContain('$190.00');
    expect(legal.statements[1]).toMatch(/^Other than as described above/);
  });
  it('asks the treasurer when the value is unknown', () => {
    const { donors } = run([t({ name: 'X', amountCents: 15000 })], ['gift_with_benefit']);
    expect(legalPart(donors[0], SAMPLE_ORG).missing).toHaveLength(1);
  });
});

describe('refunds, households and credits', () => {
  it('a refund cancels the gift it reverses', () => {
    const txns = [t({ name: 'Chris', amountCents: 5000 }), t({ name: 'Chris', amountCents: 5000 }), t({ name: 'Chris', amountCents: -5000, date: '2026-05-02' })];
    const { donors } = run(txns, ['gift', 'gift', 'refund']);
    expect(donors[0].totalCents).toBe(5000);
    expect(donors[0].cancelled).toHaveLength(1);
  });
  it('joins a household into one letter but keeps the people apart', () => {
    const txns = [t({ name: 'Bob Smith', amountCents: 2500 }), t({ name: 'Robert Smith', source: 'QuickBooks', amountCents: 25000 }), t({ name: 'Linda Smith', amountCents: 10000 })];
    const { donors } = run(txns, ['gift', 'gift', 'gift'], [[0, 1, 'same_person'], [1, 2, 'same_household']]);
    expect(donors).toHaveLength(1);
    expect(donors[0].people).toHaveLength(2);
    expect(donors[0].totalCents).toBe(37500);
  });
  it('credits a donor-advised fund grant to the person who recommended it, not as their receipt', () => {
    const txns = [t({ name: 'Fidelity Charitable', source: 'QuickBooks', amountCents: 200000 }), t({ name: 'Priya Raman', amountCents: 5000 })];
    const { donors } = run(txns, ['daf_grant', 'gift'], [], { 0: { onBehalfOf: 'Priya Raman' } });
    const priya = donors.find((d) => d.names.includes('Priya Raman'))!;
    expect(priya.totalCents).toBe(5000);
    expect(priya.credits[0].cents).toBe(200000);
    expect(legalPart(priya, SAMPLE_ORG).credits[0]).toMatch(/not included in the receipt/);
  });
  it('finds lapsed donors across files', () => {
    const txns = [t({ name: 'Helen', source: 'QuickBooks', amountCents: 30000, date: '2025-04-01' }), t({ name: 'Sam', source: 'QuickBooks', amountCents: 10000, date: '2025-05-05' }), t({ name: 'Samuel', amountCents: 15000 })];
    const { org } = run(txns, ['gift', 'gift', 'gift'], [[1, 2, 'same_person']]);
    expect(org.lapsed.map((d) => d.names[0])).toEqual(['Helen']);
    expect(org.returningDonors).toBe(1);
  });
});

describe('contact lists', () => {
  it('only fill in records that have no contact details of their own', () => {
    const txns = [t({ name: 'Maria Garcia', source: 'QuickBooks' }), t({ name: 'Maria Garcia', source: 'PayPal', email: 'mg@example.com' })];
    const recs = buildRecords(txns, new Map(txns.map((x) => [x.id, 'gift' as Category])), [{ key: 'Maria Garcia', fullName: 'Maria Garcia', email: 'pdx@example.org', address: '2200 SE Division St' }]);
    expect(recs.find((r) => r.sources[0] === 'QuickBooks')!.emails).toEqual(['pdx@example.org']);
    expect(recs.find((r) => r.sources[0] === 'PayPal')!.emails).toEqual(['mg@example.com']);
  });
});

describe('review list', () => {
  it('asks once per pair of donors, and not at all once they are joined', () => {
    const txns = [t({ name: 'Robert Smith' }), t({ name: 'Bob Smith' }), t({ name: 'Smith, Robert & Linda' })];
    const recs = buildRecords(txns, new Map(txns.map((x) => [x.id, 'gift' as Category])), []);
    const [r, b, j] = recs.map((x) => x.id);
    const res = [
      { a: r, b, choice: 'same_person' as const, probabilities: { same_person: 0.9 }, confidence: 0.9 },
      { a: r, b: j, choice: 'different' as const, probabilities: { different: 0.55, same_household: 0.3 }, confidence: 0.2 },
      { a: b, b: j, choice: 'different' as const, probabilities: { different: 0.6, same_household: 0.2 }, confidence: 0.2 },
    ];
    expect(reviewList(recs, res)).toHaveLength(1);
  });
});

describe('candidate pairs', () => {
  it('pairs on a shared surname, email or address only', () => {
    const txns = [t({ name: 'Bob Smith', address: '114 Wren Ln' }), t({ name: 'Smith, Robert & Linda' }), t({ name: 'Ava Chen', email: 'a@example.com' }), t({ name: 'A. C.', email: 'a@example.com' }), t({ name: 'Zed Q', address: '114 Wren Lane' })];
    const recs = buildRecords(txns, new Map(txns.map((x) => [x.id, 'gift' as Category])), []);
    const names = candidatePairs(recs).map(([a, b]) => `${a.name}|${b.name}`);
    expect(names).toContain('Bob Smith|Smith, Robert & Linda');
    expect(names).toContain('Ava Chen|A. C.');
    expect(names).toContain('Bob Smith|Zed Q');
    expect(names).not.toContain('Ava Chen|Zed Q');
  });
});
