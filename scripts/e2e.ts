// Full sample run against a deployed preview (open in a signed-in browser)
// or any base URL that can reach the AI Gateway. Usage: node scripts/e2e.ts <base> [--fresh]
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { report } from '../src/lib/report.ts';
import type { RawFile } from '../shared/types.ts';
const dir = new URL('../public/sample/', import.meta.url);
const files: RawFile[] = ['QuickBooks - Sales by Customer Detail.csv', 'QuickBooks - Customer Contact List.csv', 'PayPal - Activity 2026.csv', 'Check log 2026.xlsx'].map((name) => {
  if (name.endsWith('.xlsx')) {
    const wb = XLSX.read(readFileSync(new URL(name, dir)), { type: 'buffer' });
    return { name, rows: XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '', blankrows: true }).map((r) => r.map(String)) };
  }
  return { name, rows: Papa.parse<string[]>(readFileSync(new URL(name, dir), 'utf8')).data };
});
console.log((await report({ base: process.argv[2], sample: !process.argv.includes('--fresh') }, files)).text);
