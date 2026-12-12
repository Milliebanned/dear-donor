import { report } from './lib/report.ts';
import { loadSample } from './lib/files.ts';
export async function run(fresh = false) {
  return report({ base: '', sample: !fresh }, await loadSample());
}
export async function writeOne(facts: unknown) {
  const t0 = Date.now();
  const r = await fetch('/api/write', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orgName: 'Larkspur Street Food Pantry', signer: 'Deb Alvarado', donors: facts }) });
  return { ms: Date.now() - t0, status: r.status, body: await r.text() };
}
