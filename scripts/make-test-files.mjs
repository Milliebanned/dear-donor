// Extra test exports in formats the sample doesn't use: Stripe, Venmo, Givebutter.
// Fictional charity and donors; emails use example.* domains.
//   node scripts/make-test-files.mjs   -> public/test-files/ (not committed, not shipped)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/test-files/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const csv = (rows) => rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n') + '\n';

// Stripe "Payments" export: timestamps, refunds in their own column, failed charges.
writeFileSync(OUT + 'stripe-payments.csv', csv([
  ['id', 'Created date (UTC)', 'Amount', 'Amount Refunded', 'Currency', 'Fee', 'Status', 'Description', 'Customer Email', 'Card Name', 'Card Address Line1', 'Card Address City', 'Card Address State', 'Card Address Zip'],
  ['ch_3Q1', '2026-02-14 18:02:11', '500.00', '0.00', 'usd', '14.80', 'Paid', 'Donation', 'marcus.webb@example.com', 'MARCUS WEBB', '48 Larch Ave', 'Maple Hill', 'VT', '05001'],
  ['ch_3Q2', '2026-04-02 09:15:40', '50.00', '0.00', 'usd', '1.75', 'Paid', 'Donation - Winter Coat Drive', 'priya.r@example.com', 'PRIYA R RAMAN', '', '', '', ''],
  ['ch_3Q3', '2026-05-19 21:44:03', '75.00', '75.00', 'usd', '0.00', 'Refunded', 'Donation (duplicate)', 'tess.ng@example.org', 'TESS NGUYEN', '9 Birch Rd', 'Maple Hill', 'VT', '05001'],
  ['ch_3Q4', '2026-05-19 21:43:10', '75.00', '0.00', 'usd', '2.48', 'Paid', 'Donation', 'tess.ng@example.org', 'TESS NGUYEN', '9 Birch Rd', 'Maple Hill', 'VT', '05001'],
  ['ch_3Q5', '2026-07-08 12:00:00', '250.00', '0.00', 'usd', '0.00', 'Failed', 'Donation', 'g.olsen@example.net', 'GRETA OLSEN', '', '', '', ''],
  ['ch_3Q6', '2026-09-30 16:20:55', '1,200.00', '0.00', 'usd', '35.10', 'Paid', 'Annual gift', 'g.olsen@example.net', 'GRETA OLSEN', '301 Main St', 'Maple Hill', 'VT', '05001'],
  ['ch_3Q7', '2026-11-27 10:05:00', '40.00', '0.00', 'usd', '1.46', 'Paid', 'Kitchen apron (merch)', 'sam.k@example.com', 'SAM KIM', '', '', '', ''],
]));

// Venmo statement: title rows above the table, "+ $" / "- $" amounts, bank transfers.
writeFileSync(OUT + 'venmo-statement.csv', csv([
  ['Account Statement - (@MapleHillKitchen) - December 1st to December 12th 2026'],
  ['Account Activity'],
  ['', 'ID', 'Datetime', 'Type', 'Status', 'Note', 'From', 'To', 'Amount (total)', 'Amount (fee)', 'Funding Source', 'Destination'],
  ['', '4011', '2026-03-01T10:00:00', 'Payment', 'Complete', 'monthly 🥕', 'Marcus Webb', 'Maple Hill Community Kitchen', '+ $25.00', '', 'Venmo balance', ''],
  ['', '4012', '2026-04-01T10:00:00', 'Payment', 'Complete', 'monthly 🥕', 'Marcus Webb', 'Maple Hill Community Kitchen', '+ $25.00', '', 'Venmo balance', ''],
  ['', '4013', '2026-05-01T10:00:00', 'Payment', 'Complete', 'monthly 🥕', 'Marcus Webb', 'Maple Hill Community Kitchen', '+ $25.00', '', 'Venmo balance', ''],
  ['', '4020', '2026-06-12T19:31:00', 'Payment', 'Complete', 'for the coat drive!', 'Tess Nguyen', 'Maple Hill Community Kitchen', '+ $60.00', '', 'Bank', ''],
  ['', '4021', '2026-08-03T08:00:00', 'Standard Transfer', 'Issued', '', '', '', '- $410.00', '', '', 'Bank of Maple Hill *1234'],
  ['', '4022', '2026-10-15T17:45:00', 'Payment', 'Complete', 'Gala ticket x1 (dinner value $40)', 'Dev Patel', 'Maple Hill Community Kitchen', '+ $100.00', '', 'Venmo balance', ''],
  ['', '4023', '2026-11-02T14:10:00', 'Charge', 'Complete', 'propane refill', 'Maple Hill Community Kitchen', 'Hill Gas Co', '- $64.00', '', 'Venmo balance', ''],
  ['', '', '', '', '', '', '', '', '', '', '', ''],
  ['In case of errors or questions about your transactions, contact Venmo.'],
]));

// Givebutter transactions: split names, split address, campaigns, dedications, a business.
writeFileSync(OUT + 'givebutter-transactions.csv', csv([
  ['Transaction ID', 'Transaction Date', 'First Name', 'Last Name', 'Company', 'Email', 'Address 1', 'City', 'State', 'Zip', 'Amount', 'Fee', 'Campaign', 'Payment Method', 'Dedication'],
  ['gb_101', '01/09/2026', 'Priya', 'Raman', '', 'priya.r@example.com', '12 Oak St', 'Maple Hill', 'VT', '05001', '300.00', '8.70', 'Winter Coat Drive', 'Card', 'In honor of Grandma Rose'],
  ['gb_102', '03/22/2026', '', '', 'Hill Street Hardware', 'office@hillhardware.example', '200 Hill St', 'Maple Hill', 'VT', '05001', '1000.00', '0.00', 'General', 'Check', ''],
  ['gb_103', '06/30/2026', 'Dev', 'Patel', '', 'dev.patel@example.net', '77 Pine Ct', 'Maple Hill', 'VT', '05001', '45.00', '1.61', 'Summer Suppers', 'Card', ''],
  ['gb_104', '11/26/2026', 'Tess', 'Nguyen', '', 'tess.ng@example.org', '9 Birch Rd', 'Maple Hill', 'VT', '05001', '260.00', '7.84', 'Thanksgiving Meals', 'Card', 'In memory of Hoa Nguyen'],
]));
console.log('wrote', OUT);
