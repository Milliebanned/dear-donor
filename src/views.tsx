import { useState } from 'react';
import type { Matched, ReadFile, Sorted } from './lib/pipeline.ts';
import { needsReview, pairKey, reviewList, SORT_REVIEW } from '../shared/match.ts';
import { dollars } from '../shared/ledger.ts';
import type { DonorYear, OrgYear } from '../shared/ledger.ts';
import { longDate } from '../shared/letter.ts';
import { CATEGORIES } from '../shared/types.ts';
import type { AiCall, Category, MatchLevel, OrgSettings, Txn } from '../shared/types.ts';

export const CAT_LABEL: Record<Category, string> = {
  gift: 'Gift',
  gift_with_benefit: 'Ticket or auction',
  daf_grant: 'Donor-advised fund',
  employer_match: 'Employer match',
  grant: 'Grant',
  in_kind: 'Donated goods',
  sale: 'Sale, not a gift',
  refund: 'Refund',
  not_received: 'Bounced or failed',
  transfer: 'Transfer or payout',
};
const LEVEL_LABEL: Record<MatchLevel, string> = { same_person: 'Same person', same_household: 'Same household', different: 'Different people' };
const pct = (p: number) => `${Math.round(p * 100)}%`;

function Prob({ p }: { p: number }) {
  return (
    <span className="prob">
      <span className={`bar ${p < SORT_REVIEW ? 'low' : ''}`}><i style={{ width: pct(p) }} /></span>
      <span className="small num">{pct(p)}</span>
    </span>
  );
}

// -------------------------------------------------------------- Progress
const CAT_COLOR: Record<Category, string> = {
  gift: '#1c2410', gift_with_benefit: '#c7cd3f', daf_grant: '#2c55b8', employer_match: '#7f97d6', grant: '#646a5c',
  in_kind: '#2f6b3a', sale: '#c9ccbf', refund: '#e5b3a5', not_received: '#c0482c', transfer: '#dfe1d6',
};

export function ProgressView(p: {
  steps: Record<'read' | 'sort' | 'match' | 'write', string>;
  read: ReadFile[];
  sorted: Sorted | null;
  matched: Matched | null;
  writeProgress: [number, number];
  fileNames: string[];
  calls: AiCall[];
}) {
  const st = (k: keyof typeof p.steps) => p.steps[k];
  const rows = p.read.reduce((s, f) => s + f.txns.length, 0);
  const catCounts = new Map<Category, number>();
  if (p.sorted) for (const v of p.sorted.bySig.values()) catCounts.set(v.result.choice, (catCounts.get(v.result.choice) ?? 0) + v.rowIds.length);
  const totalRows = [...catCounts.values()].reduce((s, n) => s + n, 0) || 1;
  const joined = p.matched ? p.matched.results.filter((m) => m.choice !== 'different' && !needsReview(m)) : [];
  const recName = new Map((p.matched?.records ?? []).map((r) => [r.id, r.name]));
  const [done, total] = p.writeProgress;
  const icon = (s: string) => (s === 'run' ? <span className="spinner" /> : s === 'done' ? <span className="dot done">✓</span> : s === 'error' ? <span className="dot warn">!</span> : null);
  const last = p.calls.at(-1);
  return (
    <div>
      <h2>{st('write') === 'run' ? 'Writing your letters' : st('match') === 'done' ? 'Done reading' : 'Reading your year'}</h2>
      <p className="lead">AI reads your files and writes the letters. Regular, tested code does all the math and the tax rules.</p>
      <div className="flow">
        <div className={`stage ${st('read')}`}>
          <div className="hd"><span className="k">Read</span>{icon(st('read'))}</div>
          <div className="who claude">Understanding each file</div>
          <div className="vis">
            {p.fileNames.map((n, i) => (
              <div key={n} className="fileicon" style={{ animationDelay: `${i * 80}ms` }}><i /><span>{n.replace(/\.(csv|xlsx)$/i, '')}</span>{p.read[i] && <b className="tiny num">{p.read[i].txns.length || p.read[i].contacts.length}</b>}</div>
            ))}
          </div>
          <div className="big num">{rows || '…'}</div>
          <div className="cap">rows found in {p.fileNames.length} files</div>
        </div>
        <div className={`stage ${st('sort')}`}>
          <div className="hd"><span className="k">Sort</span>{icon(st('sort'))}</div>
          <div className="who jev">Which rows are donations?</div>
          <div className="vis">
            <div className="catbar">
              {[...catCounts.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => <i key={c} title={`${CAT_LABEL[c]}: ${n}`} style={{ width: `${(n / totalRows) * 100}%`, background: CAT_COLOR[c] }} />)}
            </div>
            <div className="legend">
              {[...catCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, n]) => <span key={c} style={{ ['--c' as string]: CAT_COLOR[c] }}>{CAT_LABEL[c]} {n}</span>)}
            </div>
          </div>
          <div className="big num">{p.sorted ? p.sorted.bySig.size : '…'}</div>
          <div className="cap">kinds of rows sorted (no names sent)</div>
        </div>
        <div className={`stage ${st('match')}`}>
          <div className="hd"><span className="k">Match</span>{icon(st('match'))}</div>
          <div className="who jev">The same donor in different files?</div>
          <div className="vis">
            <div className="names">
              {joined.slice(0, 7).map((m, i) => <span key={i} className="j" style={{ animationDelay: `${i * 60}ms` }}>{recName.get(m.a)} = {recName.get(m.b)}</span>)}
            </div>
          </div>
          <div className="big num">{p.matched ? p.matched.results.length : '…'}</div>
          <div className="cap">possible matches checked{joined.length ? `, ${joined.length} joined` : ''}</div>
        </div>
        <div className={`stage ${st('write')}`}>
          <div className="hd"><span className="k">Write</span>{icon(st('write'))}</div>
          <div className="who claude">A letter for each donor, fact-checked</div>
          <div className="vis">
            <div className="envs">
              {Array.from({ length: Math.min(6, Math.ceil((done / Math.max(total, 1)) * 6)) }, (_, i) => <div key={i} className="env" style={{ top: 40 - i * 7, transform: `rotate(${(i % 2 ? 1 : -1) * (i + 1)}deg)` }} />)}
            </div>
          </div>
          <div className="big num">{total ? `${done}/${total}` : '…'}</div>
          <div className="cap">{total ? 'letters written' : 'after you answer any questions'}</div>
        </div>
      </div>
      {last && (
        <p className="lastcall">
          Latest AI step: {last.purpose} <span className="faint">({last.model}, {last.cached ? 'saved answer' : `${(last.ms / 1000).toFixed(1)}s`})</span>
        </p>
      )}
    </div>
  );
}

// ----------------------------------------------------------------- Files
export function FilesView({ read }: { read: ReadFile[] }) {
  return (
    <div>
      <h2>How each file was read</h2>
      <p className="lead">The AI looked at the top of each file to understand it. Then every row was read the same way. Here is what it found.</p>
      <div className="files">
        {read.map((f) => {
          const header = f.file.rows[f.mapping.headerRow] ?? [];
          return (
            <div key={f.file.name} className="card file-card">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3>{f.file.name}</h3>
                  <div className="small muted">{f.mapping.source}</div>
                </div>
                <span className={`chip ${f.mapping.role === 'transactions' ? 'green' : 'blue'}`}>{f.mapping.role === 'transactions' ? `${f.txns.length} rows` : `${f.contacts.length} contacts`}</span>
              </div>
              <div className="maps">
                {Object.entries(f.mapping.columns).map(([field, col]) => (
                  <span key={field} className="map">
                    {header[col as number] || `column ${(col as number) + 1}`} → <b>{field}</b>
                  </span>
                ))}
                {f.mapping.layout === 'grouped' && <span className="map">names on their own rows → <b>name</b></span>}
              </div>
              <ul className="notes">
                {f.mapping.notes.map((n) => <li key={n}>{n}</li>)}
                {f.skipped > 0 && <li>{f.skipped} total or footer rows skipped.</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Sort
export function SortView({ sorted, txns, overrides, setOverride }: { sorted: Sorted; txns: Txn[]; overrides: Map<string, Category>; setOverride: (sig: string, c: Category) => void }) {
  const byId = new Map(txns.map((t) => [t.id, t]));
  const groups = new Map<Category, { sig: string; p: number; n: number; text: string; example: Txn | undefined; ai: Category }[]>();
  for (const [sig, v] of sorted.bySig) {
    const c = overrides.get(sig) ?? v.result.choice;
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c)!.push({ sig, p: v.result.probabilities[v.result.choice] ?? 0, n: v.rowIds.length, text: v.text, example: byId.get(v.rowIds[0]), ai: v.result.choice });
  }
  const order = Object.keys(CATEGORIES) as Category[];
  return (
    <div>
      <h2>Which rows are donations</h2>
      <p className="lead">
        {txns.length} rows, sorted into donations and everything else. Rows that look alike were sorted together, so the AI made {sorted.bySig.size} decisions,
        without seeing anyone's name. The bar shows how sure it was. You can change any of them.
      </p>
      <div className="catsum">
        {order.filter((c) => groups.has(c)).map((c) => (
          <div key={c} className="card">
            <div className="n num">{groups.get(c)!.reduce((s, g) => s + g.n, 0)}</div>
            <div className="small muted">{CAT_LABEL[c]}</div>
          </div>
        ))}
      </div>
      {order.filter((c) => groups.has(c)).map((c) => (
        <div key={c} className="card pad" style={{ marginBottom: 14 }}>
          <h3 style={{ marginBottom: 8 }}>{CAT_LABEL[c]} <span className="small faint" style={{ fontFamily: 'var(--sans)', fontWeight: 400 }}>{CATEGORIES[c]}</span></h3>
          <div className="scroll"><table className="t">
            <thead><tr><th>Example</th><th>File</th><th>Rows</th><th>How sure</th><th>Change</th></tr></thead>
            <tbody>
              {groups.get(c)!.sort((a, b) => a.p - b.p).slice(0, 40).map((g) => (
                <tr key={g.sig}>
                  <td>
                    <div>{[g.example?.type, g.example?.item, g.example?.memo, g.example?.note, g.example?.status !== 'Completed' ? g.example?.status : ''].filter(Boolean).join(' · ') || '—'}</div>
                    <div className="tiny faint">{g.example?.amountCents != null ? dollars(g.example.amountCents) : 'no amount'}{g.example?.deposited ? ` · deposited: ${g.example.deposited}` : ''}</div>
                  </td>
                  <td className="small">{g.example?.source}</td>
                  <td className="num">{g.n}</td>
                  <td><Prob p={g.p} />{overrides.has(g.sig) && <div className="tiny faint">AI said {CAT_LABEL[g.ai]}</div>}</td>
                  <td>
                    <select value={overrides.get(g.sig) ?? g.ai} onChange={(e) => setOverride(g.sig, e.target.value as Category)} className="sel">
                      {order.map((o) => <option key={o} value={o}>{CAT_LABEL[o]}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      ))}
    </div>
  );
}

// ----------------------------------------------------------------- Match
export function MatchView({ matched, donors, overrides }: { matched: Matched; donors: DonorYear[]; overrides: Map<string, MatchLevel> }) {
  const joined = donors.filter((d) => d.names.length > 1).sort((a, b) => b.names.length - a.names.length);
  const recName = new Map(matched.records.map((r) => [r.id, r.name]));
  // A pair counts as kept apart only if the two records really ended up in different donors
  // (two names can be joined through a third, e.g. Bob -> Robert -> "Smith, Robert & Linda").
  const unitOf = new Map(donors.flatMap((d) => d.names.map((n) => [n, d.unitId] as const)));
  const kept = matched.results.filter(
    (m) => (overrides.get(pairKey(m.a, m.b)) ?? (needsReview(m) ? 'different' : m.choice)) === 'different' && unitOf.get(recName.get(m.a) ?? '') !== unitOf.get(recName.get(m.b) ?? ''),
  );
  return (
    <div>
      <h2>The same donor in different files</h2>
      <p className="lead">
        Your files had {matched.records.length} names. Many were the same person written differently, like Bob and Robert Smith. After matching,{' '}
        {donors.filter((d) => d.gifts.length > 0 && !d.anonymous).length} donors gave this year, and each gets one letter.
      </p>
      <div className="two">
        <div className="card pad">
          <h3 style={{ marginBottom: 10 }}>Joined ({joined.length})</h3>
          {joined.map((d) => (
            <div key={d.unitId} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="row wrap" style={{ gap: 6 }}>
                {d.names.map((n) => <span key={n} className="chip">{n}</span>)}
              </div>
              {d.people.length > 1 && <div className="tiny faint" style={{ marginTop: 4 }}>{d.people.length} people, one household: one letter to both</div>}
            </div>
          ))}
        </div>
        <div className="card pad">
          <h3 style={{ marginBottom: 10 }}>Kept apart ({kept.length})</h3>
          {kept.slice(0, 30).map((m) => (
            <div key={pairKey(m.a, m.b)} className="row small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)', justifyContent: 'space-between' }}>
              <span>{recName.get(m.a)} ≠ {recName.get(m.b)}</span>
              <span className="faint">{m.conflict ? 'different email and address' : `${pct(m.probabilities.different ?? 0)} different`}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Review
export function ReviewView(p: {
  matched: Matched;
  sorted: Sorted;
  ledger: { donors: DonorYear[]; org: OrgYear };
  txns: Txn[];
  matchOverrides: Map<string, MatchLevel>;
  setMatch: (k: string, l: MatchLevel) => void;
  catOverrides: Map<string, Category>;
  setCat: (sig: string, c: Category) => void;
  benefitOverrides: Map<string, number>;
  setBenefit: (id: string, cents: number) => void;
  toWrite: number;
  written: boolean;
  onWrite: () => void;
  elapsed: string;
}) {
  const recById = new Map(p.matched.records.map((r) => [r.id, r]));
  const byId = new Map(p.txns.map((t) => [t.id, t]));
  const pairs = reviewList(p.matched.records, p.matched.results);
  const unsure = [...p.sorted.bySig.entries()].filter(([, v]) => (v.result.probabilities[v.result.choice] ?? 0) < SORT_REVIEW);
  const needValue = p.ledger.donors.flatMap((d) => d.gifts.filter((g) => g.category === 'gift_with_benefit' && (g.needsBenefitValue || p.benefitOverrides.has(g.txnId))).map((g) => ({ d, g })));
  const total = pairs.length + unsure.length + needValue.length;
  const rec = (id: string) => {
    const r = recById.get(id);
    if (!r) return null;
    const ts = r.txnIds.map((t) => byId.get(t)).filter(Boolean) as Txn[];
    return (
      <div className="rec">
        <div className="nm">{r.name}</div>
        <div className="faint tiny">{r.sources.join(' · ')}</div>
        <div className="small" style={{ marginTop: 6 }}>{r.emails.join(', ') || <span className="faint">no email</span>}</div>
        <div className="small">{r.addresses.join(' | ') || <span className="faint">no address</span>}</div>
        <div className="tiny faint" style={{ marginTop: 6 }}>{ts.length} gift{ts.length === 1 ? '' : 's'}: {ts.slice(0, 3).map((t) => `${t.date ? longDate(t.date) : '?'} ${t.amountCents != null ? dollars(t.amountCents) : ''}`).join(', ')}</div>
      </div>
    );
  };
  return (
    <div>
      <div className="banner">
        <div className="t num">{p.elapsed}</div>
        <div className="grow">
          <b>{p.txns.length} rows read, sorted and matched into {p.ledger.org.donors} donors.</b>{' '}
          {total ? `${total === 1 ? 'One thing' : `${total} things`} the AI wasn't sure about ${total === 1 ? 'is' : 'are'} below. Its best guess is already selected.` : 'Nothing needs you: every decision was made with high confidence.'}
        </div>
      </div>

      {pairs.length > 0 && <h3 style={{ margin: '8px 0 12px' }}>Are these the same donor?</h3>}
      <div className="stack">
        {pairs.map((m) => {
          const k = pairKey(m.a, m.b);
          const chosen = p.matchOverrides.get(k) ?? (m.conflict ? 'different' : m.choice);
          return (
            <div key={k} className="card review">
              <div className="pair">{rec(m.a)}{rec(m.b)}</div>
              <div className="choices">
                {(['same_person', 'same_household', 'different'] as MatchLevel[]).map((l) => (
                  <button key={l} className={`choice ${chosen === l ? 'on' : ''}`} onClick={() => p.setMatch(k, l)}>
                    {LEVEL_LABEL[l]}
                    <small>AI: {pct(m.probabilities[l] ?? 0)} likely</small>
                  </button>
                ))}
              </div>
              {m.conflict && m.choice !== 'different' && (
                <div className="why">The names match, but both the emails and the street addresses differ, so they were kept apart until you say otherwise.</div>
              )}
            </div>
          );
        })}
      </div>

      {unsure.length > 0 && <h3 style={{ margin: '24px 0 12px' }}>What are these rows?</h3>}
      {unsure.length > 0 && (
        <div className="card pad">
          <table className="t">
            <tbody>
              {unsure.map(([sig, v]) => {
                const ex = byId.get(v.rowIds[0]);
                return (
                  <tr key={sig}>
                    <td>
                      <div>{[ex?.type, ex?.item, ex?.memo, ex?.note].filter(Boolean).join(' · ') || ex?.name}</div>
                      <div className="tiny faint">{ex?.source} · {ex?.amountCents != null ? dollars(ex.amountCents) : 'no amount'} · {v.rowIds.length} row{v.rowIds.length > 1 ? 's' : ''}</div>
                    </td>
                    <td><Prob p={v.result.probabilities[v.result.choice] ?? 0} /></td>
                    <td>
                      <select value={p.catOverrides.get(sig) ?? v.result.choice} onChange={(e) => p.setCat(sig, e.target.value as Category)} className="sel">
                        {(Object.keys(CATEGORIES) as Category[]).map((o) => <option key={o} value={o}>{CAT_LABEL[o]} ({pct(v.result.probabilities[o] ?? 0)})</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {needValue.length > 0 && <h3 style={{ margin: '24px 0 12px' }}>What did they get in return?</h3>}
      {needValue.map(({ d, g }) => (
        <div key={g.txnId} className="card pad row wrap" style={{ marginBottom: 10 }}>
          <div className="grow">
            <b>{d.names[0]}</b> paid {dollars(g.cents)} on {longDate(g.date)} for {g.benefitDescription ?? 'an event or auction item'}. The IRS requires the letter to state its fair market value.
          </div>
          <label className="row small">$
            <input type="number" min={0} step={1} defaultValue={p.benefitOverrides.has(g.txnId) ? (p.benefitOverrides.get(g.txnId)! / 100) : ''} placeholder="value"
              onChange={(e) => e.target.value !== '' && p.setBenefit(g.txnId, Math.round(Number(e.target.value) * 100))}
              style={{ width: 100, padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 8 }} />
          </label>
        </div>
      ))}

      <div className="card pad row wrap" style={{ marginTop: 24, justifyContent: 'space-between' }}>
        <div>
          <b>{p.toWrite} letters to write.</b> <span className="muted">{p.ledger.org.requiredLetters} are legally required. Changes above update the count instantly.</span>
        </div>
        <button className="btn primary big" onClick={p.onWrite}>{p.written ? 'Write them again' : `Write ${p.toWrite} letters →`}</button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Year
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function YearView({ org, ledger, onLetters }: { org: OrgSettings; ledger: { donors: DonorYear[]; org: OrgYear }; onLetters: () => void }) {
  const o = ledger.org;
  const max = Math.max(...o.byMonth, 1);
  const [showLapsed, setShowLapsed] = useState(false);
  return (
    <div>
      <h2>{org.name}'s {org.year}</h2>
      <p className="lead">Your charity's year at a glance. Every number is counted straight from your files.</p>
      <div className="stats">
        <div className="stat"><div className="n num">{dollars(o.raisedCents, { round: true })}</div><div className="l">given by people and groups</div></div>
        <div className="stat"><div className="n num">{o.donors}</div><div className="l">donors, after joining duplicates</div></div>
        <div className="stat"><div className="n num">{o.newDonors}</div><div className="l">gave for the first time</div></div>
        <div className="stat"><div className="n num" style={{ color: 'var(--alert)' }}>{o.lapsed.length}</div><div className="l">gave last year, not this year</div></div>
      </div>
      <div className="two">
        <div className="card pad">
          <h3>Gifts by month</h3>
          <div className="months">
            {o.byMonth.map((c, i) => (
              <div key={i} className={`m ${i === o.biggestMonth ? 'top' : ''}`} title={`${MONTH_NAMES[i]}: ${dollars(c, { round: true })}`}>
                <i style={{ height: `${(c / max) * 100}%` }} />
                <span>{MONTHS[i]}</span>
              </div>
            ))}
          </div>
          <p className="small muted">Busiest month: {MONTH_NAMES[o.biggestMonth]}, {dollars(o.byMonth[o.biggestMonth], { round: true })}.</p>
        </div>
        <div className="card pad stack">
          <h3>What the law needs</h3>
          <div className="row"><span className="chip green">{o.requiredLetters}</span> donors gave a single gift of $250 or more, or bought a ticket or auction item over $75.</div>
          <div className="row"><span className="chip gold">{o.disclosures}</span> ticket or auction payments need the value received stated.</div>
          <div className="row"><span className="chip">{Object.values(o.notGifts).reduce((s, n) => s + (n ?? 0), 0)}</span>
            rows kept out of the letters: {Object.entries(o.notGifts).map(([k, n]) => `${n} ${CAT_LABEL[k as Category].toLowerCase()}`).join(', ')}.</div>
          <button className="btn primary" onClick={onLetters}>See the letters →</button>
        </div>
      </div>
      <div className="card pad" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>Who didn't come back</h3>
          <button className="btn ghost small" onClick={() => setShowLapsed((s) => !s)}>{showLapsed ? 'Hide' : `Show all ${o.lapsed.length}`}</button>
        </div>
        <p className="small muted">Fewer than 1 in 5 first-time donors give again the next year. These {o.lapsed.length} gave in {org.year - 1} but not in {org.year}, checked across every file, so someone who moved from checks to PayPal isn't counted as gone.</p>
        {showLapsed && (
          <table className="t">
            <tbody>
              {o.lapsed.map((d) => (
                <tr key={d.unitId}><td>{d.names[0]}</td><td className="num">{dollars(d.lastYear.reduce((s, g) => s + (g.cents ?? 0), 0))} in {org.year - 1}</td><td className="small faint">last gift {longDate(d.lastYear.at(-1)?.date ?? '')}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Ledger
export function LedgerDrawer({ calls, onClose }: { calls: AiCall[]; onClose: () => void }) {
  const tIn = calls.reduce((s, c) => s + (c.cached ? 0 : c.inputTokens), 0);
  const tOut = calls.reduce((s, c) => s + (c.cached ? 0 : c.outputTokens), 0);
  const claude = calls.filter((c) => c.provider === 'Anthropic' && !c.cached);
  const jev = calls.filter((c) => c.provider === 'TypeSafe' && !c.cached);
  const cost = claude.reduce((s, c) => s + (c.inputTokens * 0.1 + c.outputTokens * 0.5) / 1e6, 0) + jev.reduce((s, c) => s + (c.inputTokens * 0.04) / 1e6, 0);
  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <aside className="drawer">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: '1.5rem' }}>Every AI call</h2>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <p className="small muted">
          Every request this run made to the AI, through Netlify AI Gateway. {calls.length} requests; {calls.filter((c) => c.cached).length} were saved answers from an earlier demo run.
          {' '}{tIn.toLocaleString()} tokens in, {tOut.toLocaleString()} out: about ${cost.toFixed(3)} at list prices.
        </p>
        {calls.map((c, i) => (
          <div key={i} className="call">
            <div>
              <div className={`prov ${c.provider}`}>{c.provider} · {c.model}</div>
              <div>{c.step}: {c.purpose}</div>
            </div>
            <div className="small faint num" style={{ textAlign: 'right' }}>
              {c.cached ? 'cached' : `${(c.ms / 1000).toFixed(1)}s`}
              <div>{c.inputTokens.toLocaleString()} / {c.outputTokens.toLocaleString()}</div>
            </div>
          </div>
        ))}
      </aside>
    </>
  );
}
