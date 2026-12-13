import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Logo } from './Home.tsx';
import { loadSample, readAnyFile, SAMPLE_FILES } from './lib/files.ts';
import { matchDonors, readFiles, rewriteLetter, sortRows, writeLetters } from './lib/pipeline.ts';
import type { Api, Matched, ReadFile, Sorted, Written } from './lib/pipeline.ts';
import { signature } from '../shared/parse.ts';
import { buildUnits, decisionsFrom, pairKey, reviewList, SORT_REVIEW } from '../shared/match.ts';
import { buildLedger, dollars } from '../shared/ledger.ts';
import type { DonorYear } from '../shared/ledger.ts';
import { letterFacts, legalPart } from '../shared/letter.ts';
import { SAMPLE_ORG } from '../shared/sample.ts';
import type { AiCall, Category, DonorPage, MatchLevel, OrgSettings, RawFile } from '../shared/types.ts';
import { LetterDoc, addressBlock } from './LetterDoc.tsx';
import { FilesView, LedgerDrawer, MatchView, ProgressView, ReviewView, SortView, YearView } from './views.tsx';

export type View = 'setup' | 'progress' | 'review' | 'read' | 'sort' | 'match' | 'year' | 'letters' | 'send';
type StepState = 'wait' | 'run' | 'done' | 'error';

/** Jev's probability above which a paragraph is shown to the treasurer to read. */
const FLAG = 0.7;

const BLANK_ORG: OrgSettings = { name: '', address: '', ein: '', signer: '', signerTitle: 'Treasurer', impactPerDollar: 0, impactUnit: 'meals', yearFacts: '', giveUrl: '', year: 2026 };

export function Run({ sample, live = false }: { sample: boolean; live?: boolean }) {
  const [view, setView] = useState<View>(sample ? 'progress' : 'setup');
  const [org, setOrg] = useState<OrgSettings>(sample ? SAMPLE_ORG : BLANK_ORG);
  const [files, setFiles] = useState<RawFile[]>([]);
  const [steps, setSteps] = useState<Record<'read' | 'sort' | 'match' | 'write', StepState>>({ read: 'wait', sort: 'wait', match: 'wait', write: 'wait' });
  const [read, setRead] = useState<ReadFile[]>([]);
  const [sorted, setSorted] = useState<Sorted | null>(null);
  const [matched, setMatched] = useState<Matched | null>(null);
  const [catOverrides, setCatOverrides] = useState<Map<string, Category>>(new Map());
  const [matchOverrides, setMatchOverrides] = useState<Map<string, MatchLevel>>(new Map());
  const [benefitOverrides, setBenefitOverrides] = useState<Map<string, number>>(new Map());
  const [letters, setLetters] = useState<Map<string, Written>>(new Map());
  const [edits, setEdits] = useState<Map<string, string>>(new Map());
  const [pages, setPages] = useState<Map<string, { id: string; qr: string; url: string }>>(new Map());
  const [calls, setCalls] = useState<AiCall[]>([]);
  const [error, setError] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  // Time spent working, not counting time the treasurer spends on the review screen.
  const [workMs, setWorkMs] = useState(0);
  const [phaseStart, setPhaseStart] = useState<number | null>(null);
  const [writeProgress, setWriteProgress] = useState<[number, number]>([0, 0]);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [, tick] = useState(0);
  const started = useRef(false);

  // The built-in sample replays cached answers unless ?live=1 asks for fresh ones.
  const api: Api = useMemo(() => ({ base: '', sample: sample && !live, onCalls: (c) => setCalls((x) => [...x, ...c]) }), [sample, live]);

  useEffect(() => {
    if (!phaseStart) return;
    const t = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [phaseStart]);

  // ---------------------------------------------------------- the pipeline
  async function start(input: RawFile[], o: OrgSettings) {
    setError('');
    setView('progress');
    const t0 = Date.now();
    setStartedAt(t0);
    setPhaseStart(t0);
    setWorkMs(0);
    setFiles(input);
    try {
      setSteps((s) => ({ ...s, read: 'run' }));
      const r = await readFiles(api, input, o.year);
      setRead(r);
      setSteps((s) => ({ ...s, read: 'done', sort: 'run' }));
      const txns = r.flatMap((f) => f.txns);
      const so = await sortRows(api, txns);
      setSorted(so);
      setSteps((s) => ({ ...s, sort: 'done', match: 'run' }));
      const m = await matchDonors(api, txns, so.cats, r.flatMap((f) => f.contacts));
      setMatched(m);
      // Unsure pairs start on the AI's best guess, except where contact details contradict it.
      setMatchOverrides(new Map(reviewList(m.records, m.results).map((x) => [pairKey(x.a, x.b), x.conflict ? 'different' : x.choice])));
      setSteps((s) => ({ ...s, match: 'done' }));
      setWorkMs((w) => w + Date.now() - t0);
      setPhaseStart(null);
      // Leave the finished picture up for a moment so a fast (cached) run can be seen.
      await new Promise((r) => setTimeout(r, Math.max(0, 1600 - (Date.now() - t0))));
      setView('review');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSteps((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === 'run' ? 'error' : v])) as typeof s);
    }
  }

  useEffect(() => {
    if (!sample || started.current) return;
    started.current = true;
    loadSample().then((f) => start(f, SAMPLE_ORG));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample]);

  // ------------------------------------------------------- derived ledger
  const txns = useMemo(() => read.flatMap((f) => f.txns), [read]);
  const sigOf = useMemo(() => new Map(txns.map((t) => [t.id, signature(t)])), [txns]);
  const cats = useMemo(() => {
    const m = new Map(sorted?.cats ?? []);
    for (const [id, sig] of sigOf) {
      const o = catOverrides.get(sig);
      if (o) m.set(id, o);
    }
    return m;
  }, [sorted, catOverrides, sigOf]);
  const ledger = useMemo(() => {
    if (!matched || !sorted) return null;
    // Re-derive records with the overridden categories so a row moved into or out of "gift" counts.
    const units = buildUnits(matched.records, decisionsFrom(matched.results, matchOverrides));
    return buildLedger({ year: org.year, units, records: matched.records, txns, cats, details: sorted.details, benefitOverrides });
  }, [matched, sorted, matchOverrides, txns, cats, benefitOverrides, org.year]);

  const donorsToWrite = useMemo(() => (ledger ? ledger.donors.filter((d) => d.gifts.length > 0 && !d.anonymous) : []), [ledger]);
  const factsFor = (d: DonorYear) => letterFacts(d, org);

  async function write() {
    if (!ledger) return;
    setError('');
    setView('progress');
    setSteps((s) => ({ ...s, write: 'run' }));
    setWriteProgress([0, donorsToWrite.length]);
    const t0 = Date.now();
    setPhaseStart(t0);
    try {
      const out = await writeLetters(api, org, donorsToWrite.map((d) => ({ id: d.unitId, facts: factsFor(d) })), (done, total) => setWriteProgress([done, total]));
      setLetters(new Map(out.map((w) => [w.id, w])));
      setSteps((s) => ({ ...s, write: 'done' }));
      setWorkMs((w) => w + Date.now() - t0);
      setPhaseStart(null);
      setFinishedAt(Date.now());
      setView('letters');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSteps((s) => ({ ...s, write: 'error' }));
    }
  }

  async function rewrite(d: DonorYear) {
    const prev = edits.get(d.unitId) ?? letters.get(d.unitId)?.paragraph ?? '';
    const w = await rewriteLetter(api, org, { id: d.unitId, facts: factsFor(d) }, prev);
    setLetters((m) => new Map(m).set(d.unitId, w));
    setEdits((m) => {
      const n = new Map(m);
      n.delete(d.unitId);
      return n;
    });
  }

  async function publish() {
    const list = donorsToWrite.filter((d) => letters.has(d.unitId));
    const payload = list.map((d) => {
      const w = letters.get(d.unitId)!;
      const f = factsFor(d);
      const greeting = (w.salutation || '').replace(/^Dear\s+/i, '').replace(/,\s*$/, '');
      const page: DonorPage = {
        greeting,
        org: { name: org.name, signer: org.signer, signerTitle: org.signerTitle, giveUrl: org.giveUrl, impactUnit: org.impactUnit, yearFacts: org.yearFacts },
        year: org.year,
        totalCents: d.gifts.filter((g) => g.category !== 'in_kind').reduce((s, g) => s + (g.cents ?? 0), 0),
        gifts: d.gifts.filter((g) => g.cents !== null).map((g) => ({ date: g.date, cents: g.cents ?? 0, program: g.program })),
        impact: f.impact,
        givingSince: f.givingSince,
        firstYear: f.firstGiftThisYear,
        monthly: f.monthlyGiver,
        programs: f.programs as string[],
        tributes: f.tributes as string[],
        paragraph: edits.get(d.unitId) ?? w.paragraph,
        goods: f.donatedGoods as string[],
        credits: legalPart(d, org).credits,
      };
      return { ref: d.unitId, page };
    });
    const res = await fetch('/api/pages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pages: payload }) });
    const json = (await res.json()) as { ids?: Record<string, string>; error?: string };
    if (!json.ids) throw new Error(json.error ?? 'Publishing failed.');
    const next = new Map<string, { id: string; qr: string; url: string }>();
    for (const [ref, id] of Object.entries(json.ids)) {
      const url = `${location.origin}/y/${id}`;
      next.set(ref, { id, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 220, color: { dark: '#1d2a2e', light: '#ffffff' } }) });
    }
    setPages(next);
  }

  // ------------------------------------------------------------- layout
  const reviewCount = (matched ? reviewList(matched.records, matched.results).length : 0) +
    (sorted ? [...sorted.bySig.values()].filter((v) => (v.result.probabilities[v.result.choice] ?? 0) < SORT_REVIEW).length : 0) +
    (ledger ? ledger.donors.flatMap((d) => d.gifts).filter((g) => g.needsBenefitValue).length : 0);
  const allCached = calls.length > 0 && calls.every((c) => c.cached);
  const elapsed = (workMs + (phaseStart ? Date.now() - phaseStart : 0)) / 1000;
  const mmss = `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`;
  const stepDot = (st: StepState, n: number) => <span className={`dot ${st === 'done' ? 'done' : st === 'run' ? 'work' : st === 'error' ? 'warn' : ''}`}>{st === 'done' ? '✓' : st === 'error' ? '!' : n}</span>;

  const nav: [View, string, StepState | null, number, boolean][] = [
    ['read', 'Read the files', steps.read, 1, read.length > 0],
    ['sort', 'Sort every row', steps.sort, 2, !!sorted],
    ['match', 'Match donors', steps.match, 3, !!matched],
    ['review', 'Needs you', matched ? (steps.write === 'done' ? 'done' : 'wait') : null, 4, !!matched],
    ['year', 'Your year', ledger ? 'done' : null, 5, !!ledger],
    ['letters', letters.size ? `${letters.size} letters` : 'Letters', steps.write, 6, letters.size > 0],
    ['send', 'Print & send', pages.size ? 'done' : null, 7, letters.size > 0],
  ];

  return (
    <>
      <div className="no-print">
        <header className="top">
          <div className="top-in">
            <Logo />
            <nav className="steps" aria-label="Steps">
              {view === 'setup' && <button className="stepbtn on"><span className="dot">0</span>Your files</button>}
              {nav.map(([v, label, st, n, enabled]) => (
                <button key={v} className={`stepbtn ${view === v ? 'on' : ''}`} disabled={!enabled} onClick={() => setView(v)}>
                  {v === 'review' && reviewCount > 0 && steps.write !== 'done' ? <span className="dot need">{reviewCount}</span> : stepDot(st ?? 'wait', n)}
                  {label}
                </button>
              ))}
              <button className="stepbtn" onClick={() => setLedgerOpen(true)} disabled={!calls.length}>
                <span className="dot" style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}>{calls.length}</span>
                AI calls
              </button>
            </nav>
            {startedAt && (
              <div className="clock" title={allCached ? 'The sample replays saved AI answers; use Run it live for fresh ones' : 'Working time from files to letters'}>
                <span>{allCached ? 'replayed in' : finishedAt ? 'done in' : 'working'}</span><b className="num">{mmss}</b>
              </div>
            )}
          </div>
        </header>
        <main className="main">
          {error && (
            <div className="banner gold">
              <div className="grow">
                <b>Something went wrong.</b> {error}
              </div>
              <button className="btn" onClick={() => (steps.write === 'error' ? write() : start(files, org))}>Try again</button>
            </div>
          )}
          {view === 'setup' && <Setup org={org} setOrg={setOrg} onStart={(f) => start(f, org)} />}
          {view === 'progress' && (
            <ProgressView steps={steps} read={read} sorted={sorted} matched={matched} writeProgress={writeProgress} fileNames={files.map((f) => f.name)} calls={calls} />
          )}
          {view === 'read' && <FilesView read={read} />}
          {view === 'sort' && sorted && <SortView sorted={sorted} txns={txns} overrides={catOverrides} setOverride={(sig, c) => setCatOverrides((m) => new Map(m).set(sig, c))} />}
          {view === 'match' && matched && ledger && <MatchView matched={matched} donors={ledger.donors} overrides={matchOverrides} />}
          {view === 'review' && matched && sorted && ledger && (
            <ReviewView
              matched={matched}
              sorted={sorted}
              ledger={ledger}
              txns={txns}
              matchOverrides={matchOverrides}
              setMatch={(k, l) => setMatchOverrides((m) => new Map(m).set(k, l))}
              catOverrides={catOverrides}
              setCat={(sig, c) => setCatOverrides((m) => new Map(m).set(sig, c))}
              benefitOverrides={benefitOverrides}
              setBenefit={(id, cents) => setBenefitOverrides((m) => new Map(m).set(id, cents))}
              toWrite={donorsToWrite.length}
              written={steps.write === 'done'}
              onWrite={write}
              elapsed={mmss}
            />
          )}
          {view === 'year' && ledger && <YearView org={org} ledger={ledger} onLetters={() => setView(letters.size ? 'letters' : 'review')} />}
          {view === 'letters' && ledger && (
            <LettersView
              donors={donorsToWrite}
              letters={letters}
              edits={edits}
              setEdit={(id, t) => setEdits((m) => new Map(m).set(id, t))}
              org={org}
              pages={pages}
              onRewrite={rewrite}
              finished={mmss}
              cached={allCached}
              rowsRead={txns.length}
              onSend={() => setView('send')}
            />
          )}
          {view === 'send' && ledger && (
            <SendView donors={donorsToWrite} letters={letters} edits={edits} org={org} pages={pages} onPublish={publish} lapsed={ledger.org.lapsed} />
          )}
        </main>
      </div>
      {ledgerOpen && <LedgerDrawer calls={calls} onClose={() => setLedgerOpen(false)} />}
      {/* Everything that prints. */}
      <div className="print-only">
        {donorsToWrite
          .filter((d) => letters.has(d.unitId))
          .map((d) => (
            <LetterDoc key={d.unitId} d={d} w={letters.get(d.unitId)} paragraph={edits.get(d.unitId) ?? letters.get(d.unitId)!.paragraph} org={org} qr={pages.get(d.unitId)?.qr} pageUrl={pages.get(d.unitId)?.url} />
          ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Setup
function Setup({ org, setOrg, onStart }: { org: OrgSettings; setOrg: (o: OrgSettings) => void; onStart: (f: RawFile[]) => void }) {
  const [picked, setPicked] = useState<RawFile[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  async function add(list: FileList | null) {
    if (!list) return;
    setBusy(true);
    const got = await Promise.all([...list].slice(0, 8).map(readAnyFile));
    setPicked((p) => [...p, ...got.filter((g) => g.rows.length > 1)].slice(0, 8));
    setBusy(false);
  }
  const field = (k: keyof OrgSettings, label: string, ph: string, type = 'text') => (
    <label className="field">
      <span>{label}</span>
      <input id={`org-${k}`} type={type} value={String(org[k] ?? '')} placeholder={ph} onChange={(e) => setOrg({ ...org, [k]: type === 'number' ? Number(e.target.value) : e.target.value })} />
    </label>
  );
  return (
    <div>
      <h2>Your files</h2>
      <p className="lead">
        Drop in whatever you have for the year: QuickBooks reports (Sales by Customer Detail, Customer Contact List), PayPal, Stripe or Venmo
        exports, and any spreadsheet of checks. CSV or Excel. Include last year's rows if you have them, to see who lapsed.
      </p>
      <div
        className={`drop ${over ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
      >
        <p style={{ margin: '0 0 12px', fontWeight: 600 }}>{busy ? 'Reading…' : 'Drop files here'}</p>
        <label className="btn">
          Choose files
          <input type="file" multiple accept=".csv,.tsv,.txt,.xlsx,.xls,.ods" style={{ display: 'none' }} onChange={(e) => add(e.target.files)} />
        </label>
        <p className="small faint" style={{ margin: '12px 0 0' }}>
          Files are read in your browser. Only the first rows of each file, and later the rows each decision needs, are sent to the AI.
        </p>
      </div>
      {picked.length > 0 && (
        <div className="card pad" style={{ marginTop: 16 }}>
          {picked.map((f, i) => (
            <div key={i} className="row" style={{ justifyContent: 'space-between', padding: '4px 0' }}>
              <span>{f.name}</span>
              <span className="faint small">{f.rows.length} rows</span>
            </div>
          ))}
        </div>
      )}
      <h3 style={{ margin: '28px 0 12px' }}>About your charity</h3>
      <div className="two">
        {field('name', 'Charity name', 'Larkspur Street Food Pantry')}
        {field('address', 'Address for the letterhead', '210 Larkspur Street, Alder Falls, OR')}
        {field('ein', 'EIN (optional)', '12-3456789')}
        {field('signer', 'Who signs the letters', 'Deb Alvarado')}
        {field('signerTitle', 'Their title', 'Treasurer')}
        {field('year', 'Tax year', '2026', 'number')}
        {field('impactPerDollar', 'Impact per dollar (optional)', '3', 'number')}
        {field('impactUnit', '…of what', 'meals')}
      </div>
      <label className="field" style={{ marginTop: 12 }}>
        <span>What your charity did this year, in a sentence or two (the letters may mention it)</span>
        <textarea id="org-yearFacts" value={org.yearFacts} onChange={(e) => setOrg({ ...org, yearFacts: e.target.value })} placeholder="We served 1,240 families and opened on Saturdays from June." style={{ minHeight: 80 }} />
      </label>
      <div className="row" style={{ marginTop: 20 }}>
        <button className="btn primary big" disabled={!picked.length || !org.name || !org.signer} onClick={() => onStart(picked)}>
          Read my files →
        </button>
        <span className="small faint">Or <a href="/run?sample=1">try the sample</a> ({SAMPLE_FILES.length} files) first.</span>
      </div>
    </div>
  );
}

// --------------------------------------------------------------- Letters
function LettersView(p: {
  donors: DonorYear[];
  letters: Map<string, Written>;
  edits: Map<string, string>;
  setEdit: (id: string, t: string) => void;
  org: OrgSettings;
  pages: Map<string, { id: string; qr: string; url: string }>;
  onRewrite: (d: DonorYear) => Promise<void>;
  finished: string;
  cached: boolean;
  rowsRead: number;
  onSend: () => void;
}) {
  const [sel, setSel] = useState(() => p.donors.find((d) => d.names.length > 1 && d.required)?.unitId ?? p.donors[0]?.unitId);
  const [filter, setFilter] = useState<'all' | 'required' | 'check' | 'statement'>('all');
  const [showAi, setShowAi] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const flagged = (id: string) => (p.letters.get(id)?.check.flagged ?? 0) >= FLAG && !p.edits.has(id);
  const list = p.donors.filter((d) => (filter === 'required' ? d.required : filter === 'statement' ? !d.required : filter === 'check' ? flagged(d.unitId) || legalPart(d, p.org).missing.length > 0 : true));
  const d = p.donors.find((x) => x.unitId === sel) ?? list[0];
  const w = d ? p.letters.get(d.unitId) : undefined;
  const required = p.donors.filter((x) => x.required).length;
  const toCheck = p.donors.filter((x) => flagged(x.unitId) || legalPart(x, p.org).missing.length > 0).length;
  return (
    <div>
      <div className="banner">
        <div className="t num">{p.finished}</div>
        <div className="grow">
          <b>{p.letters.size} letters are ready</b>, from {p.rowsRead} rows in your files. {required} are legally required, {p.letters.size - required} are thank-you statements.
          {toCheck ? ` ${toCheck} to look at.` : ''}
          {p.cached && <div className="small" style={{ color: '#cfcfcb', marginTop: 4 }}>This run replayed the sample’s saved AI answers, so it was instant. <a href="/run?sample=1&live=1" style={{ color: '#fff' }}>Run it live</a> to watch every call happen (about 40 seconds).</div>}
        </div>
        <button className="btn" onClick={p.onSend}>Print & send →</button>
      </div>
      <div className="letters">
        <div className="card llist">
          <div className="filters">
            {(['all', 'required', 'statement', 'check'] as const).map((f) => (
              <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
                {f === 'all' ? `All ${p.donors.length}` : f === 'required' ? `Required ${required}` : f === 'statement' ? 'Statements' : `To check ${toCheck}`}
              </button>
            ))}
          </div>
          {list.map((x) => {
            const lw = p.letters.get(x.unitId);
            return (
              <button key={x.unitId} className={`litem ${x.unitId === d?.unitId ? 'on' : ''}`} onClick={() => { setSel(x.unitId); setEditing(false); }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="nm">{lw?.addressee ?? x.names[0]}</span>
                  <span className="small num faint">{dollars(x.totalCents, { round: true })}</span>
                </div>
                <div className="row wrap" style={{ gap: 4, marginTop: 4 }}>
                  {x.required ? <span className="chip green">IRS letter</span> : <span className="chip">Statement</span>}
                  {x.names.length > 1 && <span className="chip blue">{x.names.length} names joined</span>}
                  {flagged(x.unitId) && <span className="chip red">Check wording</span>}
                  {legalPart(x, p.org).missing.length > 0 && <span className="chip red">Value needed</span>}
                  {x.credits.length > 0 && <span className="chip gold">Fund / match</span>}
                </div>
              </button>
            );
          })}
        </div>
        {d && w && (
          <div>
            <div className="row wrap" style={{ marginBottom: 12 }}>
              <label className="row small" style={{ gap: 6 }}>
                <input type="checkbox" checked={showAi} onChange={(e) => setShowAi(e.target.checked)} /> Highlight the words AI wrote
              </label>
              <span className="grow" />
              <button className="btn" onClick={() => setEditing((e) => !e)}>{editing ? 'Done editing' : 'Edit paragraph'}</button>
              <button className="btn" disabled={busy} onClick={async () => { setBusy(true); try { await p.onRewrite(d); } finally { setBusy(false); } }}>
                {busy ? 'Rewriting…' : 'Rewrite'}
              </button>
            </div>
            <div className="small muted" style={{ marginBottom: 12 }}>
              {d.names.length > 1 && <>Joined from: {d.names.map((n) => `"${n}"`).join(', ')}. </>}
              {d.required ? `Required because: ${d.reasons.join('; ')}.` : 'No single gift reached $250, so the law does not require this letter. Sending it anyway is how donors come back.'}{' '}
              <span title="Jev's probability that the paragraph states something not in the facts">
                {w.check.fallback
                  ? 'The AI could not write this paragraph, so a plain one is in its place. Press Rewrite to try again, or edit it.'
                  : <>Fact check: {w.check.flagged < FLAG ? `passed (${Math.round((1 - w.check.flagged) * 100)}% sure every claim is in the facts)` : `please read it (${Math.round(w.check.flagged * 100)}% chance it adds something)`}.</>}
              </span>
            </div>
            {d.cancelled.length > 0 && <div className="why" style={{ marginBottom: 12 }}>Left out: {d.cancelled.map((c) => c.reason).join('; ')}.</div>}
            <div className={`desk-bg ${showAi ? 'show-ai' : ''}`}>
              <LetterDoc d={d} w={w} paragraph={p.edits.get(d.unitId) ?? w.paragraph} org={p.org} editing={editing} onEdit={(t) => p.setEdit(d.unitId, t)} qr={p.pages.get(d.unitId)?.qr} pageUrl={p.pages.get(d.unitId)?.url} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Send
function csvCell(s: string | number) {
  const v = String(s);
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SendView(p: {
  donors: DonorYear[];
  letters: Map<string, Written>;
  edits: Map<string, string>;
  org: OrgSettings;
  pages: Map<string, { id: string; qr: string; url: string }>;
  onPublish: () => Promise<void>;
  lapsed: DonorYear[];
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const missing = p.donors.filter((d) => legalPart(d, p.org).missing.length > 0);
  function mailMerge() {
    const head = ['Addressee', 'Salutation', 'Email', 'Address', 'Total', 'Deductible', 'IRS letter required', 'Personal paragraph', 'Gifts', 'Statements', 'Your year page'];
    const rows = p.donors.map((d) => {
      const w = p.letters.get(d.unitId);
      const l = legalPart(d, p.org);
      return [
        w?.addressee ?? d.names[0], w?.salutation ?? '', d.email, addressBlock(d, w).split('\n').slice(1).join(', '), l.total, l.totalDeductible, d.required ? 'yes' : 'no',
        p.edits.get(d.unitId) ?? w?.paragraph ?? '', l.rows.map((r) => `${r.date} ${r.how} ${r.amount}`).join('; '), [...l.credits, ...l.statements].join(' '), p.pages.get(d.unitId)?.url ?? '',
      ];
    });
    download(`${p.org.year} donor letters - mail merge.csv`, [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n'));
  }
  function winBack() {
    const rows = p.lapsed.map((d) => [d.names[0], d.email, d.address, dollars(d.lastYear.reduce((s, g) => s + (g.cents ?? 0), 0)), d.lastYear.at(-1)?.date ?? '']);
    download(`Lapsed donors - gave in ${p.org.year - 1}, not ${p.org.year}.csv`, [['Name', 'Email', 'Address', `Gave in ${p.org.year - 1}`, 'Last gift'], ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n'));
  }
  return (
    <div>
      <h2>Print & send</h2>
      <p className="lead">Nothing is sent for you. Print the letters, or take the mail-merge file to Word, Gmail or your email tool.</p>
      {missing.length > 0 && (
        <div className="banner gold">
          <div className="grow">
            <b>{missing.length} letters still need the value of a ticket or auction item</b> before they meet the IRS rule. Add it under "Needs you".
          </div>
        </div>
      )}
      <div className="two">
        <div className="card pad stack">
          <h3>1. Give each donor their year</h3>
          <p className="small muted">
            Publish a private page for each donor: first names, their gifts by month, the impact, your note. No surname, address or email. Each
            letter then carries a QR code to it.
          </p>
          {p.pages.size ? (
            <p className="small"><span className="chip green">Published</span> {p.pages.size} pages. Example: <a href={[...p.pages.values()][0].url} target="_blank" rel="noreferrer">{[...p.pages.values()][0].url}</a></p>
          ) : (
            <button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await p.onPublish(); } catch (e) { setErr(String(e)); } finally { setBusy(false); } }}>
              {busy ? 'Publishing…' : `Publish ${p.donors.length} pages and add QR codes`}
            </button>
          )}
          {err && <p className="small" style={{ color: 'var(--alert-ink)' }}>{err}</p>}
        </div>
        <div className="card pad stack">
          <h3>2. Print every letter</h3>
          <p className="small muted">One letter per page, ready for window envelopes. Use "Save as PDF" to keep a copy for your records.</p>
          <button className="btn primary" onClick={() => window.print()}>Print {p.letters.size} letters</button>
        </div>
        <div className="card pad stack">
          <h3>3. Email instead</h3>
          <p className="small muted">A CSV with the greeting, paragraph, gift lines and required wording for each donor, for mail merge.</p>
          <button className="btn" onClick={mailMerge}>Download mail-merge file</button>
        </div>
        <div className="card pad stack">
          <h3>4. Win back last year's donors</h3>
          <p className="small muted">{p.lapsed.length} people gave in {p.org.year - 1} and not in {p.org.year}, checked across every file, so a donor who moved from checks to PayPal isn't on it.</p>
          <button className="btn" disabled={!p.lapsed.length} onClick={winBack}>Download the list</button>
        </div>
      </div>
    </div>
  );
}
