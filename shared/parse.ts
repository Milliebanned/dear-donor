// Applying an AI-written FileMapping to a file is plain code: the AI says
// which column is which, code reads every row the same way.
import type { Contact, FileMapping, RawFile, Txn } from './types.ts';

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const iso = (y: number, m: number, d: number): string | null => {
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1990 && y <= 2100)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

/** Reads the date formats people actually type. Returns yyyy-mm-dd or null. */
export function parseDate(input: string, order: FileMapping['dateOrder'], defaultYear: number): string | null {
  const s = input.trim();
  if (!s) return null;
  // Excel serial date.
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const n = Math.floor(Number(s));
    if (n > 30000 && n < 80000) {
      const dt = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
      return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?\b/);
  if (m) {
    let y = m[3] ? +m[3] : defaultYear;
    if (y < 100) y += 2000;
    const [a, b] = [+m[1], +m[2]];
    return order === 'DMY' ? iso(y, b, a) : iso(y, a, b);
  }
  // "Nov 14", "November 14, 2026", "14 Nov 2026"
  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return iso(m[3] ? +m[3] : defaultYear, MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s*(\d{4})?/);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()]) return iso(m[3] ? +m[3] : defaultYear, MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
  return null;
}

/** "$1,000.00" -> 100000, "(50.00)" -> -5000, "" -> null. */
export function parseCents(input: string): number | null {
  let s = input.trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[$£€\s,]/g, '').replace(/USD$/i, '').replace(/^\+/, ''); // Venmo writes "+ $50.00"
  if (s.startsWith('-')) {
    neg = !neg;
    s = s.slice(1);
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return neg ? -cents : cents;
}

const cell = (row: string[], i: number | undefined) => (i === undefined || i < 0 ? '' : (row[i] ?? '').toString().trim());
const isBlank = (row: string[]) => row.every((c) => !String(c ?? '').trim());

export function applyMapping(file: RawFile, map: FileMapping): { txns: Txn[]; contacts: Contact[]; skipped: number } {
  const txns: Txn[] = [];
  const contacts: Contact[] = [];
  let skipped = 0;
  let group = '';
  const c = map.columns;
  const skip = map.skipPrefixes.map((p) => p.trim().toLowerCase()).filter(Boolean); // an empty prefix would match every row
  for (let r = map.headerRow + 1; r < file.rows.length; r++) {
    const row = file.rows[r].map((x) => (x ?? '').toString());
    if (isBlank(row)) continue;
    const first = row[0]?.trim() ?? '';
    if (first && skip.some((p) => first.toLowerCase().startsWith(p))) {
      skipped++;
      continue;
    }
    if (map.role === 'contacts') {
      const key = cell(row, c.contactKey ?? c.fullName ?? 0); // a contact list's first column is its name
      if (!key) {
        skipped++;
        continue;
      }
      contacts.push({ key, fullName: cell(row, c.fullName) || key, email: cell(row, c.email), address: cell(row, c.address) });
      continue;
    }
    if (map.role !== 'transactions') continue;
    if (map.layout === 'grouped' && first && row.slice(1).every((x) => !x.trim())) {
      group = first;
      continue;
    }
    const date = parseDate(cell(row, c.date), map.dateOrder, map.defaultYear);
    const amountText = cell(row, c.amount);
    const split = [cell(row, c.firstName), cell(row, c.lastName)].filter(Boolean).join(' ');
    const name = map.layout === 'grouped' ? group : cell(row, c.name) || split || cell(row, c.company);
    const anyText = [cell(row, c.memo), cell(row, c.note), cell(row, c.item)].some(Boolean);
    if (!date && !amountText) {
      skipped++;
      continue;
    }
    if (!name && !amountText && !anyText) {
      skipped++;
      continue;
    }
    txns.push({
      id: `${file.name}#${r + 1}`,
      file: file.name,
      source: map.shortSource,
      row: r + 1,
      date,
      name,
      email: cell(row, c.email),
      address: [cell(row, c.address), cell(row, c.city), [cell(row, c.state), cell(row, c.zip)].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      amountCents: parseCents(amountText),
      type: cell(row, c.type),
      status: cell(row, c.status),
      item: cell(row, c.item),
      memo: cell(row, c.memo),
      note: cell(row, c.note),
      ref: cell(row, c.ref),
      deposited: cell(row, c.deposited),
    });
  }
  return { txns, contacts, skipped };
}

/** Rows that look alike share one decision: same source, type, status, item and text, same sign. */
export function signature(t: Txn): string {
  const sign = t.amountCents === null ? 'none' : t.amountCents < 0 ? 'neg' : 'pos';
  return [t.source, t.type, t.status, t.item, t.memo, t.note, t.deposited, sign].map((s) => s.trim().toLowerCase()).join('|');
}

/** What the decision model reads for one signature. Names, emails and addresses are left out on purpose. */
export function describeForSort(t: Txn, count: number): string {
  const parts = [
    `File: ${t.source}`,
    t.type && `Type: ${t.type}`,
    t.status && `Status: ${t.status}`,
    t.item && `Item/product: ${t.item}`,
    t.memo && `Memo: ${t.memo}`,
    t.note && `Note: ${t.note}`,
    t.deposited && `Deposited: ${t.deposited}`,
    `Amount: ${t.amountCents === null ? 'blank' : (t.amountCents / 100).toFixed(2)}`,
    t.name && /bank|account|transfer|paypal|stripe/i.test(t.name) ? `Counterparty: ${t.name}` : '',
    count > 1 ? `(${count} rows look like this)` : '',
  ];
  return parts.filter(Boolean).join('; ');
}
