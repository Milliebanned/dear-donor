// Turns a dropped file into rows of text, in the browser.
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { RawFile } from '../../shared/types.ts';

export async function readAnyFile(file: File): Promise<RawFile> {
  const lower = file.name.toLowerCase();
  if (/\.(xlsx|xlsm|xls|ods)$/.test(lower)) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: '', blankrows: true });
    return { name: file.name, rows: rows.map((r) => r.map((c) => String(c ?? ''))) };
  }
  const text = await file.text();
  const parsed = Papa.parse<string[]>(text.replace(/^﻿/, ''), { skipEmptyLines: false });
  return { name: file.name, rows: parsed.data.map((r) => r.map((c) => String(c ?? ''))) };
}

export const SAMPLE_FILES = [
  'QuickBooks - Sales by Customer Detail.csv',
  'QuickBooks - Customer Contact List.csv',
  'PayPal - Activity 2026.csv',
  'Check log 2026.xlsx',
];

export async function loadSample(): Promise<RawFile[]> {
  return Promise.all(
    SAMPLE_FILES.map(async (name) => {
      const res = await fetch(`/sample/${encodeURIComponent(name)}`);
      const blob = await res.blob();
      return readAnyFile(new File([blob], name));
    }),
  );
}
