import { describe, expect, it } from 'vitest';
import { applyMapping, parseCents, parseDate, signature } from '../shared/parse.ts';
import type { FileMapping } from '../shared/types.ts';

describe('parseDate', () => {
  it('reads the formats volunteers type', () => {
    expect(parseDate('03/14/2026', 'MDY', 2026)).toBe('2026-03-14');
    expect(parseDate('2026-09-14', 'MDY', 2026)).toBe('2026-09-14');
    expect(parseDate('11/3', 'MDY', 2026)).toBe('2026-11-03');
    expect(parseDate('Nov 14', 'MDY', 2026)).toBe('2026-11-14');
    expect(parseDate('December 1, 2026', 'MDY', 2026)).toBe('2026-12-01');
    expect(parseDate('14/03/2026', 'DMY', 2026)).toBe('2026-03-14');
    expect(parseDate('46000', 'MDY', 2026)).toBe('2025-12-09');
  });
  it('refuses impossible dates', () => {
    expect(parseDate('02/30/2026', 'MDY', 2026)).toBeNull();
    expect(parseDate('Thanksgiving', 'MDY', 2026)).toBeNull();
    expect(parseDate('', 'MDY', 2026)).toBeNull();
  });
});

describe('parseCents', () => {
  it('reads money', () => {
    expect(parseCents('$1,000.00')).toBe(100000);
    expect(parseCents('250')).toBe(25000);
    expect(parseCents('86.5')).toBe(8650);
    expect(parseCents('(50.00)')).toBe(-5000);
    expect(parseCents('-3,103.00')).toBe(-310300);
    expect(parseCents('')).toBeNull();
    expect(parseCents('two hundred')).toBeNull();
    expect(parseCents('+ $50.00')).toBe(5000);
    expect(parseCents('- $20.00')).toBe(-2000);
  });
});

describe('applyMapping', () => {
  const qb: FileMapping = {
    role: 'transactions', source: 'QuickBooks Sales by Customer Detail', shortSource: 'QuickBooks', headerRow: 4, layout: 'grouped',
    columns: { date: 1, type: 2, ref: 3, item: 4, memo: 5, amount: 8 }, dateOrder: 'MDY', defaultYear: 2026, skipPrefixes: ['Total for', 'TOTAL'], notes: [],
  };
  const rows = [
    ['Larkspur Street Food Pantry'], ['Sales by Customer Detail'], ['January 1, 2025 - December 11, 2026'], [],
    ['', 'Date', 'Transaction Type', 'Num', 'Product/Service', 'Memo/Description', 'Qty', 'Sales Price', 'Amount', 'Balance'],
    ['Robert Smith'],
    ['', '03/14/2025', 'Sales Receipt', '1043', 'Donation', 'Spring appeal', '1', '250.00', '250.00', '250.00'],
    ['', '04/09/2026', 'Sales Receipt', '1044', 'Donation', '', '1', '1,250.00', '1,250.00', '1,500.00'],
    ['Total for Robert Smith', '', '', '', '', '', '', '', '$1,500.00', ''],
    ['TOTAL', '', '', '', '', '', '', '', '$1,500.00', ''],
  ];
  it('reads a grouped QuickBooks report, skipping totals', () => {
    const { txns, skipped } = applyMapping({ name: 'qb.csv', rows }, qb);
    expect(txns).toHaveLength(2);
    expect(txns.every((t) => t.name === 'Robert Smith')).toBe(true);
    expect(txns[1]).toMatchObject({ date: '2026-04-09', amountCents: 125000, row: 8 });
    expect(skipped).toBe(2);
  });
  it('gives look-alike rows the same signature, whatever the name or amount', () => {
    const { txns } = applyMapping({ name: 'qb.csv', rows }, qb);
    expect(signature({ ...txns[1], name: 'Someone Else', amountCents: 999 })).toBe(signature(txns[1]));
  });
  it('ignores an empty skip prefix instead of skipping every row', () => {
    const { txns } = applyMapping({ name: 'qb.csv', rows }, { ...qb, skipPrefixes: ['', 'Total for', 'TOTAL'] });
    expect(txns).toHaveLength(2);
  });
  it('joins a split first and last name, and a split address', () => {
    const m: FileMapping = { role: 'transactions', source: 'Givebutter', shortSource: 'Givebutter', headerRow: 0, layout: 'table', columns: { date: 0, firstName: 1, lastName: 2, amount: 3, address: 4, city: 5, state: 6, zip: 7 }, dateOrder: 'MDY', defaultYear: 2026, skipPrefixes: [], notes: [] };
    const { txns } = applyMapping({ name: 'gb.csv', rows: [['Date', 'First', 'Last', 'Amount', 'Address', 'City', 'State', 'Zip'], ['2026-05-01', 'Priya', 'Raman', '50', '12 Oak St', 'Alder Falls', 'OR', '97401']] }, m);
    expect(txns[0]).toMatchObject({ name: 'Priya Raman', address: '12 Oak St, Alder Falls, OR 97401', amountCents: 5000 });
  });
});
