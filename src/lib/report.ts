// A text report of a full run over some files. Used by the test scripts.
import { readFiles, sortRows, matchDonors, writeLetters } from './pipeline.ts';
import type { Api } from './pipeline.ts';
import { buildUnits, decisionsFrom, needsReview } from '../../shared/match.ts';
import { buildLedger, dollars } from '../../shared/ledger.ts';
import { letterFacts, legalPart } from '../../shared/letter.ts';
import { SAMPLE_ORG } from '../../shared/sample.ts';
import type { AiCall, OrgSettings, RawFile } from '../../shared/types.ts';

export async function report(apiIn: Omit<Api, 'onCalls'>, files: RawFile[], charity: OrgSettings = SAMPLE_ORG) {
  const out: string[] = [];
  const log = (s: string) => out.push(s);
  const calls: AiCall[] = [];
  const api: Api = { ...apiIn, onCalls: (c) => calls.push(...c) };
  const t0 = Date.now();
  const read = await readFiles(api, files, 2026);
  for (const r of read) log(`READ ${r.file.name}: ${r.mapping.role} ${r.mapping.layout} header=${r.mapping.headerRow} cols=${JSON.stringify(r.mapping.columns)} -> ${r.txns.length} txns, ${r.contacts.length} contacts, ${r.skipped} skipped\n   ${r.mapping.notes.join('\n   ')}`);
  const txns = read.flatMap((r) => r.txns);
  const contacts = read.flatMap((r) => r.contacts);
  const t1 = Date.now();
  const sorted = await sortRows(api, txns);
  for (const [, v] of sorted.bySig) {
    const p = v.result.probabilities[v.result.choice] ?? 0;
    log(`SORT ${v.result.choice.padEnd(18)} ${(p * 100).toFixed(0).padStart(3)}%  x${v.rowIds.length}  ${v.text.slice(0, 120)}${v.details ? `  ${JSON.stringify(v.details).slice(0, 200)}` : ''}`);
  }
  const t2 = Date.now();
  const matched = await matchDonors(api, txns, sorted.cats, contacts);
  const recName = new Map(matched.records.map((r) => [r.id, r.name]));
  for (const m of matched.results) {
    const p = m.probabilities[m.choice] ?? 0;
    if (m.choice !== 'different' || needsReview(m)) log(`MATCH ${m.choice.padEnd(14)} ${(p * 100).toFixed(0).padStart(3)}% ${needsReview(m) ? (m.conflict ? 'CONFLICT ' : 'REVIEW ') : ''} ${recName.get(m.a)}  <->  ${recName.get(m.b)}`);
  }
  log(`MATCH pairs asked: ${matched.results.length}, records: ${matched.records.length}`);
  const t3 = Date.now();
  const units = buildUnits(matched.records, decisionsFrom(matched.results, new Map()));
  const { donors, org } = buildLedger({ year: 2026, units, records: matched.records, txns, cats: sorted.cats, details: sorted.details, benefitOverrides: new Map() });
  log(`COUNT raised ${dollars(org.raisedCents)} donors ${org.donors} new ${org.newDonors} returning ${org.returningDonors} lapsed ${org.lapsed.length} (${org.lapsed.map((d) => d.names[0]).join(', ')}) required ${org.requiredLetters} disclosures ${org.disclosures} notGifts ${JSON.stringify(org.notGifts)}`);
  const toWrite = donors.filter((d) => d.gifts.length && !d.anonymous);
  (globalThis as { __facts?: unknown }).__facts = toWrite.map((d) => ({ id: d.unitId, facts: letterFacts(d, charity) }));
  (globalThis as { __partial?: string }).__partial = out.join('\n');
  const letters = await writeLetters(api, charity, toWrite.map((d) => ({ id: d.unitId, facts: letterFacts(d, charity) })));
  const t4 = Date.now();
  const byId = new Map(letters.map((l) => [l.id, l]));
  for (const d of toWrite.filter((d) => d.names.length > 1 || d.credits.length || d.required || d.reasons.length).slice(0, 18)) {
    const l = byId.get(d.unitId);
    const legal = legalPart(d, charity);
    log(`\nLETTER ${l?.addressee} [${d.names.join(' / ')}] ${d.required ? 'REQUIRED: ' + d.reasons.join('; ') : 'statement'} check=${l?.check.flagged.toFixed(2)}${l?.check.rewritten ? ' rewritten' : ''}${l?.check.fallback ? ' FALLBACK' : ''}\n  ${l?.salutation}\n  ${l?.paragraph}\n  total ${legal.total} deductible ${legal.totalDeductible}; statements: ${legal.statements.slice(0, -1).join(' // ')} credits: ${legal.credits.join(' ')} missing: ${legal.missing.join(' ')}`);
  }
  const flagged = letters.filter((l) => l.check.rewritten).length;
  const tally = calls.reduce((s, c) => ({ n: s.n + 1, cached: s.cached + (c.cached ? 1 : 0), inT: s.inT + c.inputTokens, outT: s.outT + c.outputTokens }), { n: 0, cached: 0, inT: 0, outT: 0 });
  log(`\nDONE in ${((Date.now() - t0) / 1000).toFixed(1)}s (read ${((t1 - t0) / 1000).toFixed(1)} sort ${((t2 - t1) / 1000).toFixed(1)} match ${((t3 - t2) / 1000).toFixed(1)} write ${((t4 - t3) / 1000).toFixed(1)}); letters ${letters.length}, rewritten ${flagged}; ${tally.n} AI calls (${tally.cached} cached), ${tally.inT} in / ${tally.outT} out tokens`);
  return { text: out.join('\n'), calls };
}
