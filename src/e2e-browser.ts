import { report } from './lib/report.ts';
import { loadSample, readAnyFile } from './lib/files.ts';
export async function run(fresh = false) {
  return report({ base: '', sample: !fresh }, await loadSample());
}
export async function writeOne(facts: unknown) {
  const t0 = Date.now();
  const r = await fetch('/api/write', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orgName: 'Larkspur Street Food Pantry', signer: 'Deb Alvarado', donors: facts }) });
  return { ms: Date.now() - t0, status: r.status, body: await r.text() };
}

export async function runTestFiles() {
  const names = ['stripe-payments.csv', 'venmo-statement.csv', 'givebutter-transactions.csv'];
  const files = await Promise.all(names.map(async (n) => readAnyFile(new File([await (await fetch(`/test-files/${n}`)).blob()], n))));
  const org = { name: 'Maple Hill Community Kitchen', address: '5 Church St, Maple Hill, VT 05001', ein: '', signer: 'Ana Ruiz', signerTitle: 'Treasurer', impactPerDollar: 2, impactUnit: 'hot meals', yearFacts: 'In 2026 the kitchen served 9,000 hot meals and ran a winter coat drive.', giveUrl: '', year: 2026 };
  return report({ base: '', sample: false }, files, org);
}
