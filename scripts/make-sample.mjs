// Builds the sample charity's messy year-end files in public/sample/.
// Everything here is fictional: the pantry, the town, every donor, every
// address. Emails use the reserved example.* domains.
//
//   node scripts/make-sample.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import * as XLSX from 'xlsx';

const OUT = new URL('../public/sample/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// Small seeded random so the files are identical on every run.
let seed = 20261212;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rand() * a.length)];

const csv = (rows) =>
  rows
    .map((r) =>
      r
        .map((c) => {
          const s = c == null ? '' : String(c);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\r\n') + '\r\n';
const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mdy = (y, m, d) => `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}/${y}`;

// ---------------------------------------------------------------- QuickBooks
// "Sales by Customer Detail" report: name on a group row, then its lines,
// then "Total for ...". Covers 2025 and 2026 so last year is visible too.
const qb = new Map(); // customer -> lines
const qbAdd = (cust, y, m, d, type, product, memo, amount) => {
  if (!qb.has(cust)) qb.set(cust, []);
  qb.get(cust).push({ y, m, d, type, product, memo, amount });
};
const contacts = new Map(); // customer -> { full, email, phone, address }
const contact = (cust, full, email, phone, address) => contacts.set(cust, { full, email, phone, address });

// --------------------------------------------------------------------- PayPal
const pp = [];
let txn = 0;
const ppAdd = (y, m, d, name, type, gross, email, opts = {}) => {
  const fee = gross > 0 && type !== 'General Withdrawal' ? -Math.round((gross * 0.0199 + 0.49) * 100) / 100 : 0;
  pp.push({
    date: mdy(y, m, d),
    time: `${String(8 + Math.floor(rand() * 12)).padStart(2, '0')}:${String(Math.floor(rand() * 60)).padStart(2, '0')}:${String(Math.floor(rand() * 60)).padStart(2, '0')}`,
    name,
    type,
    status: opts.status ?? 'Completed',
    gross,
    fee,
    email: email ?? '',
    txn: `${(7000000 + ++txn * 7919).toString(36).toUpperCase()}${String(txn).padStart(5, '0')}`,
    ship: opts.ship ?? '',
    item: opts.item ?? '',
    note: opts.note ?? '',
    sortKey: y * 10000 + m * 100 + d,
  });
};

// ------------------------------------------------------------------ Check log
const checks = []; // [date text, name, check no, amount text, notes, deposited]
let chk = 1100;
const checkAdd = (date, name, amount, notes = '', deposited = 'Y') =>
  checks.push([date, name, amount === null ? '' : ++chk, amount === null ? '' : amount, notes, deposited]);

// =================================================================== Stories
// Robert & Linda Smith: three names in three files, one household.
contact('Robert Smith', 'Robert Smith', 'rsmith@example.net', '(541) 555-0142', '114 Wren Lane, Alder Falls, OR 97401');
qbAdd('Robert Smith', 2025, 3, 14, 'Sales Receipt', 'Donation', 'Spring appeal', 250);
qbAdd('Robert Smith', 2025, 12, 2, 'Sales Receipt', 'Donation', 'Year-end gift', 400);
qbAdd('Robert Smith', 2026, 4, 9, 'Sales Receipt', 'Donation', 'Spring appeal', 250);
for (const m of [6, 7, 8, 9, 10, 11]) ppAdd(2026, m, 3, 'Bob Smith', 'Subscription Payment', 25, 'bob.smith52@example.com', { ship: '114 Wren Ln, Alder Falls, OR 97401', item: 'Monthly gift' });
ppAdd(2026, 5, 20, 'Linda Smith', 'Donation Payment', 100, 'linda.k.smith@example.com', { ship: '114 Wren Lane, Alder Falls, OR 97401', note: 'For the summer lunch program' });
checkAdd('11/3', 'Smith, Robert & Linda', '$500', 'Thanksgiving drive');

// Dr. Anita Okafor-Reyes: gala tickets (part purchase), a big online gift, a check.
contact('Dr. Anita Okafor-Reyes', 'Anita Okafor-Reyes', 'anita@okafor-reyes.example', '(541) 555-0177', '19 Juniper Way, Alder Falls, OR 97401');
qbAdd('Dr. Anita Okafor-Reyes', 2025, 10, 18, 'Invoice', 'Harvest Supper Ticket', 'Harvest Supper 2025 - 2 tickets', 300);
qbAdd('Dr. Anita Okafor-Reyes', 2026, 10, 17, 'Invoice', 'Harvest Supper Ticket', 'Harvest Supper 2026 - 2 tickets ($150 ea, dinner value $55 ea)', 300);
ppAdd(2026, 8, 30, 'Anita Okafor', 'Donation Payment', 1000, 'anita@okafor-reyes.example', { ship: '19 Juniper Way, Alder Falls, OR 97401', note: 'Back-to-school backpacks' });
checkAdd('Dec 1', 'Okafor A.', '250.00', '');

// Two different Maria Garcias who must NOT be merged.
ppAdd(2026, 3, 8, 'Maria Garcia', 'Donation Payment', 60, 'mgarcia.af@example.com', { ship: '88 Cedar St, Alder Falls, OR 97401' });
ppAdd(2026, 11, 26, 'Maria Garcia', 'Donation Payment', 75, 'mgarcia.af@example.com', { ship: '88 Cedar St, Alder Falls, OR 97401', note: 'Happy Thanksgiving' });
contact('Maria Garcia', 'Maria Garcia', 'maria.garcia.pdx@example.org', '(503) 555-0110', '2200 SE Division St, Portland, OR 97202');
qbAdd('Maria Garcia', 2026, 6, 12, 'Sales Receipt', 'Donation', 'Online - corporate volunteer day', 300);

// John Miller and John Miller Jr. at the same address: a person has to decide.
contact('John Miller', 'John Miller', 'jmiller.birch@example.net', '(541) 555-0190', '102 Birch Ct, Alder Falls, OR 97401');
qbAdd('John Miller', 2025, 11, 20, 'Sales Receipt', 'Donation', 'Turkey drive', 150);
qbAdd('John Miller', 2026, 2, 2, 'Sales Receipt', 'Donation', '', 120);
checkAdd('11/18/2026', 'Miller, John', '$250', '102 Birch Ct');
checkAdd('12/2/2026', 'John Miller Jr', '100', '');

// Kenji Watanabe: $480 in the year, but no single gift reached $250.
for (let m = 1; m <= 12; m++) ppAdd(2026, m, 1, 'Kenji Watanabe', 'Subscription Payment', 40, 'kenji.w@example.com', { item: 'Monthly gift' });

// Tom Becker and his employer's matching gift.
ppAdd(2026, 3, 11, 'Tom Becker', 'Donation Payment', 500, 'tbecker@example.org', { ship: '7 Larch Rd, Alder Falls, OR 97401' });
contact('Brightline Software', 'Brightline Software Inc.', 'giving@brightline.example', '', '400 Commerce Dr, Eugene, OR 97401');
qbAdd('Brightline Software', 2026, 5, 2, 'Sales Receipt', 'Matching Gift', 'Employee match - Tom Becker', 500);

// Priya Raman: a donor-advised fund grant (no tax receipt to her) plus a small gift.
contact('Fidelity Charitable', 'Fidelity Charitable', '', '', 'PO Box 770001, Cincinnati, OH 45277');
qbAdd('Fidelity Charitable', 2026, 12, 4, 'Sales Receipt', 'Donation', 'DAF grant - recommended by Priya Raman', 2000);
ppAdd(2026, 4, 2, 'Priya Raman', 'Donation Payment', 50, 'priya.raman@example.com');

// A foundation grant.
contact('Alder Falls Community Foundation', 'Alder Falls Community Foundation', 'grants@affoundation.example', '', '1 Main St, Alder Falls, OR 97401');
qbAdd('Alder Falls Community Foundation', 2026, 2, 15, 'Invoice', 'Grant', '2026 general operating grant', 5000);

// Silent auction: the buyer paid more than the cabin weekend was worth.
contact('Greg & Dana Holt', 'Greg Holt', 'holts@example.net', '(541) 555-0133', '55 Aspen Loop, Alder Falls, OR 97401');
qbAdd('Greg & Dana Holt', 2026, 10, 17, 'Invoice', 'Auction Item', 'Silent auction - Mt Hood cabin weekend (value $450)', 600);
qbAdd('Greg & Dana Holt', 2025, 12, 15, 'Sales Receipt', 'Donation', 'Year-end', 500);

// Carol Jensen: a gift in memory of someone.
checkAdd('2026-09-14', 'Jensen, Carol', '$300', 'In memory of Ruth Alvarez');

// Grace Fellowship Church.
checkAdd('Oct 5', 'Grace Fellowship Church', '$1,500.00', 'Fall mission offering');

// A bounced check.
checkAdd('2/12', 'D. Lee', '200', 'RETURNED NSF 2/20 - called him, will resend', 'N');

// Goods, not money.
checkAdd('11/21', 'Alder Falls Grocers', null, '40 frozen turkeys for Thanksgiving boxes (no $ amt)', '-');

// Cash from the jar: no name, no letter.
checkAdd('11/30', 'cash - donation jar at Main St Market', '$86.50', 'Nov jar count', 'Y');

// Hollis & Mae Turner: a big year-end check.
checkAdd('12/8', 'Hollis & Mae Turner', '$1,000', 'Year end - use where needed', 'Y');

// Chris Dunn gave twice by mistake; one was refunded.
ppAdd(2026, 2, 3, 'Chris Dunn', 'Donation Payment', 50, 'cdunn@example.com');
ppAdd(2026, 2, 3, 'Chris Dunn', 'Donation Payment', 50, 'cdunn@example.com');
ppAdd(2026, 2, 4, 'Chris Dunn', 'Payment Refund', -50, 'cdunn@example.com', { note: 'Duplicate donation refunded' });

// Sam Ortiz switched from checks-through-QuickBooks to PayPal: not lapsed.
contact('Sam Ortiz', 'Samuel Ortiz', 'sortiz@example.net', '(541) 555-0155', '310 Fir St, Alder Falls, OR 97401');
qbAdd('Sam Ortiz', 2025, 5, 5, 'Sales Receipt', 'Donation', '', 100);
qbAdd('Sam Ortiz', 2025, 11, 30, 'Sales Receipt', 'Donation', '', 150);
ppAdd(2026, 6, 14, 'Samuel Ortiz', 'Donation Payment', 150, 'sortiz@example.net');

// Lapsed: gave in 2025, nothing in 2026.
contact('Helen Park', 'Helen Park', 'hpark@example.org', '(541) 555-0121', '9 Poplar Ave, Alder Falls, OR 97401');
qbAdd('Helen Park', 2025, 4, 1, 'Sales Receipt', 'Donation', 'Spring appeal', 300);
qbAdd('Helen Park', 2025, 12, 10, 'Sales Receipt', 'Donation', 'Year-end', 300);
contact('The Novak Family', 'Peter Novak', 'novaks@example.com', '', '77 Spruce Rd, Alder Falls, OR 97401');
qbAdd('The Novak Family', 2025, 11, 22, 'Sales Receipt', 'Donation', 'Turkey drive', 200);

// Merchandise, not gifts.
for (const [m, d, who, e, item, amt] of [
  [5, 4, 'Jordan Pike', 'jpike@example.com', 'Pantry T-shirt (M)', 22],
  [6, 19, 'Ava Chen', 'ava.chen@example.org', 'Pantry T-shirt (S) x2', 44],
  [9, 9, 'Nate Rowe', 'nrowe@example.net', 'Tote bag', 18],
]) ppAdd(2026, m, d, who, 'Website Payment', amt, e, { item });

// Money moving to the bank: not from a donor.
for (const m of [3, 6, 9, 12]) ppAdd(2026, m, 1, 'Bank Account', 'General Withdrawal', -Math.round(1500 + rand() * 2500), '', { note: 'Transfer to Umpqua checking' });
// A payment that never went through.
ppAdd(2026, 7, 7, 'Lena Fischer', 'Donation Payment', 500, 'lena.f@example.com', { status: 'Denied' });

// ================================================================ The crowd
const FIRST = ['Aisha', 'Ben', 'Carmen', 'Darius', 'Elena', 'Femi', 'Grace', 'Hiro', 'Imani', 'Jonah', 'Keiko', 'Luis', 'Mei', 'Noah', 'Olga', 'Pablo', 'Quinn', 'Rosa', 'Sven', 'Tanya', 'Umar', 'Vera', 'Wes', 'Ximena', 'Yusuf', 'Zoe', 'Abdi', 'Bea', 'Cal', 'Dina', 'Eli', 'Farah', 'Gus', 'Hana', 'Ivan', 'June'];
const LAST = ['Abara', 'Brennan', 'Castillo', 'Dahl', 'Eriksen', 'Faulk', 'Gupta', 'Haddad', 'Ito', 'Jovanovic', 'Kowalski', 'Lindqvist', 'Mbeki', 'Nakamura', 'Oyelaran', 'Petrov', 'Quintero', 'Rasmussen', 'Sato', 'Tremblay', 'Ueda', 'Varga', 'Whitfield', 'Xu', 'Yilmaz', 'Zielinski', 'Achebe', 'Boateng', 'Crowe', 'Delacroix', 'Ekwueme', 'Fontaine', 'Gallo', 'Hartley', 'Ibsen', 'Juarez'];
const STREETS = ['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Hawthorn', 'Maple', 'Oak', 'Pine', 'Willow'];
const AMTS = [20, 25, 25, 30, 40, 50, 50, 50, 75, 100, 100, 100, 120, 150, 200, 250, 250, 300, 500];
const MEMOS = ['', '', '', 'Spring appeal', 'Summer lunch program', 'Backpack drive', 'Turkey drive', 'Year-end appeal', 'In honor of my mom'];

for (let i = 0; i < 36; i++) {
  const first = FIRST[i];
  const last = LAST[i];
  const full = `${first} ${last}`;
  const email = `${first.toLowerCase()}.${last.toLowerCase()}@${pick(['example.com', 'example.net', 'example.org'])}`;
  const addr = `${100 + Math.floor(rand() * 800)} ${pick(STREETS)} St, Alder Falls, OR 97401`;
  const home = rand();
  const gave2025 = rand() < 0.45;
  const gave2026 = !(gave2025 && rand() < 0.3); // some lapse
  const n = 1 + Math.floor(rand() * 3);
  if (home < 0.4) {
    contact(full, full, rand() < 0.8 ? email : '', '', rand() < 0.85 ? addr : '');
    if (gave2025) qbAdd(full, 2025, 1 + Math.floor(rand() * 12), 1 + Math.floor(rand() * 27), 'Sales Receipt', 'Donation', pick(MEMOS), pick(AMTS));
    if (gave2026) for (let k = 0; k < n; k++) qbAdd(full, 2026, 1 + Math.floor(rand() * 11), 1 + Math.floor(rand() * 27), 'Sales Receipt', 'Donation', pick(MEMOS), pick(AMTS));
  } else if (home < 0.85) {
    if (gave2025) {
      contact(full, full, email, '', addr);
      qbAdd(full, 2025, 1 + Math.floor(rand() * 12), 1 + Math.floor(rand() * 27), 'Sales Receipt', 'Donation', pick(MEMOS), pick(AMTS));
    }
    if (gave2026) for (let k = 0; k < n; k++) ppAdd(2026, 1 + Math.floor(rand() * 11), 1 + Math.floor(rand() * 27), full, 'Donation Payment', pick(AMTS), email, { ship: rand() < 0.6 ? addr : '', note: pick(MEMOS) });
  } else if (gave2026) {
    const styles = [
      (m, d) => `${m}/${d}`,
      (m, d) => `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d}`,
      (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    ];
    const nameStyle = rand() < 0.5 ? `${last}, ${first}` : full;
    for (let k = 0; k < n; k++) {
      const a = pick(AMTS);
      checkAdd(pick(styles)(1 + Math.floor(rand() * 11), 1 + Math.floor(rand() * 27)), nameStyle, rand() < 0.5 ? `$${a}` : String(a), pick(MEMOS));
    }
  }
}

// ==================================================================== Write
// QuickBooks sales report.
const qbRows = [
  ['Larkspur Street Food Pantry'],
  ['Sales by Customer Detail'],
  ['January 1, 2025 - December 11, 2026'],
  [],
  ['', 'Date', 'Transaction Type', 'Num', 'Product/Service', 'Memo/Description', 'Qty', 'Sales Price', 'Amount', 'Balance'],
];
let num = 1040;
let grand = 0;
for (const cust of [...qb.keys()].sort((a, b) => a.localeCompare(b))) {
  qbRows.push([cust]);
  let bal = 0;
  for (const l of qb.get(cust).sort((a, b) => a.y * 10000 + a.m * 100 + a.d - (b.y * 10000 + b.m * 100 + b.d))) {
    bal += l.amount;
    qbRows.push(['', mdy(l.y, l.m, l.d), l.type, ++num, l.product, l.memo, 1, money(l.amount), money(l.amount), money(bal)]);
  }
  grand += bal;
  qbRows.push([`Total for ${cust}`, '', '', '', '', '', '', '', `$${money(bal)}`, '']);
}
qbRows.push(['TOTAL', '', '', '', '', '', '', '', `$${money(grand)}`, '']);
qbRows.push([]);
qbRows.push([`Friday, December 11, 2026 04:12 PM GMT-08:00`]);
writeFileSync(new URL('QuickBooks - Sales by Customer Detail.csv', OUT), csv(qbRows));

// QuickBooks customer contact list.
const cRows = [['Larkspur Street Food Pantry'], ['Customer Contact List'], ['All Dates'], [], ['Customer', 'Full Name', 'Phone Numbers', 'Email', 'Billing Address']];
for (const [cust, c] of [...contacts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  cRows.push([cust, c.full, c.phone ? `Phone: ${c.phone}` : '', c.email, c.address]);
}
writeFileSync(new URL('QuickBooks - Customer Contact List.csv', OUT), csv(cRows));

// PayPal activity download.
const ppHead = ['Date', 'Time', 'TimeZone', 'Name', 'Type', 'Status', 'Currency', 'Gross', 'Fee', 'Net', 'From Email Address', 'To Email Address', 'Transaction ID', 'Shipping Address', 'Item Title', 'Note', 'Balance Impact'];
const ppRows = [ppHead];
for (const p of pp.sort((a, b) => b.sortKey - a.sortKey)) {
  const net = Math.round((p.gross + p.fee) * 100) / 100;
  ppRows.push([p.date, p.time, 'PST', p.name, p.type, p.status, 'USD', money(p.gross), money(p.fee), money(net), p.gross > 0 ? p.email : 'giving@larkspurpantry.example', p.gross > 0 ? 'giving@larkspurpantry.example' : p.email, p.txn, p.ship, p.item, p.note, p.gross >= 0 ? 'Credit' : 'Debit']);
}
writeFileSync(new URL('PayPal - Activity 2026.csv', OUT), csv(ppRows));

// The volunteer's check log, as an Excel file.
const sheet = [['CHECK LOG 2026 - Larkspur St. Pantry (kept by Deb, ask before editing!!)'], [], ["Date rec'd", 'From (name on check)', 'Chk #', 'Amount', 'Notes / what for', 'Deposited?'], ...checks];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheet), 'Checks 2026');
writeFileSync(new URL('Check log 2026.xlsx', OUT), XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

console.log(`QuickBooks: ${[...qb.values()].flat().length} lines, ${qb.size} customers; contacts: ${contacts.size}; PayPal: ${pp.length} rows; checks: ${checks.length}`);
