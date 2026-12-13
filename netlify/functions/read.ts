// Step 1, Read: the AI looks at the top of one file and says how to read it.
// Only the first rows are sent; the browser applies the map to every row.
import type { Config } from '@netlify/functions';
import { claudeJson } from './lib/ai.ts';
import { aiEndpoint } from './lib/guard.ts';
import type { FileMapping } from '../../shared/types.ts';

interface Body {
  sample?: boolean;
  fileName: string;
  rows: string[][];
  totalRows: number;
  year: number;
}

const FIELDS = ['date', 'name', 'amount', 'email', 'address', 'type', 'status', 'item', 'memo', 'note', 'ref', 'fee', 'net', 'deposited', 'contactKey', 'fullName', 'phone', 'firstName', 'lastName', 'company', 'city', 'state', 'zip'] as const;

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['role', 'source', 'shortSource', 'headerRow', 'layout', 'columns', 'dateOrder', 'defaultYear', 'skipPrefixes', 'notes'],
  properties: {
    role: { type: 'string', enum: ['transactions', 'contacts', 'other'] },
    source: { type: 'string' },
    shortSource: { type: 'string' },
    headerRow: { type: 'integer' },
    layout: { type: 'string', enum: ['table', 'grouped'] },
    columns: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['field', 'column'],
        properties: { field: { type: 'string', enum: [...FIELDS] }, column: { type: 'integer' } },
      },
    },
    dateOrder: { type: 'string', enum: ['MDY', 'DMY', 'YMD'] },
    defaultYear: { type: 'integer' },
    skipPrefixes: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
};

const SYSTEM = `You help the volunteer treasurer of a small US charity. You are shown the first rows of one file they exported (QuickBooks, PayPal, Stripe, Venmo, a bank, a donation platform, or a spreadsheet a volunteer typed). Say how to read it so code can turn every row into a record.

Rules:
- role: "transactions" if rows are money received or paid; "contacts" if it is a list of people with emails or addresses; "other" otherwise.
- headerRow: the 0-based index of the row holding column titles.
- layout: "grouped" when a donor's name sits alone on its own row above their lines (QuickBooks "by Customer" reports). Then do not map a name column.
- columns: map each field you can find to its 0-based column index. Fields: date, name (the person or organization who paid), amount (what the donor paid; use Gross, never Net or Fee), email, address, type (transaction type), status, item (product/service/item title), memo (memo/description), note (notes, "what for"), ref (check number or transaction id), fee, net, deposited. If the payer's name is split, map firstName and lastName instead of name (and company for an organization name column). If the address is split, map address (street), city, state and zip. For contacts: contactKey (the name used in the transaction reports, e.g. QuickBooks "Customer"), fullName, email, address, phone.
- dateOrder: how numeric dates are written. defaultYear: the year to assume when a date has no year (from the title, else the year given).
- skipPrefixes: first-cell prefixes of subtotal, total or footer rows (e.g. "Total for", "TOTAL").
- notes: two to four short sentences, in plain English for a non-technical treasurer, about what you noticed and decided (e.g. "Uses Gross, not Net: donors deduct what they gave, not what PayPal kept."). No jargon.`;

export default aiEndpoint<Body>('read', async (body, calls) => {
  const rows = body.rows.slice(0, 16).map((r) => r.slice(0, 24).map((c) => String(c ?? '').slice(0, 80)));
  const shown = rows.map((r, i) => `row ${i}: ${r.map((c, j) => `[${j}] ${c}`).join(' | ')}`).join('\n');
  const out = await claudeJson<Omit<FileMapping, 'columns'> & { columns: { field: string; column: number }[] }>({
    step: 'Read',
    purpose: `Work out how to read "${body.fileName}"`,
    system: SYSTEM,
    user: `File name: ${body.fileName}\nRows in file: ${body.totalRows}\nThe charity's year: ${body.year}\n\n${shown}`,
    schema,
    maxTokens: 1500,
    calls,
  });
  const width = Math.max(...rows.map((r) => r.length));
  const columns: FileMapping['columns'] = {};
  for (const { field, column } of out.columns) if (column >= 0 && column < width && FIELDS.includes(field as (typeof FIELDS)[number])) columns[field as keyof FileMapping['columns']] = column;
  const mapping: FileMapping = {
    ...out,
    headerRow: Math.min(Math.max(0, out.headerRow), rows.length - 1),
    columns,
    notes: out.notes.slice(0, 4),
  };
  return { mapping };
});

export const config: Config = { path: '/api/read' };
