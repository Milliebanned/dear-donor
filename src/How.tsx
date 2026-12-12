import { Logo } from './Home.tsx';
import { go } from './main.tsx';

const CODE_SORT = `// netlify/functions/sort.ts: one Jev question per kind of row
const res = await jev({
  request: {
    state: "Rows exported from a small US charity's QuickBooks, PayPal and check log.",
    questions: Object.fromEntries(items.map((it, i) =>
      [\`r\${i}\`, choice(\`What is this row? \${it.text}\`, CATEGORIES)])),
  },
});
// -> { choice: 'not_received', probabilities: { not_received: 1, gift: 0, ... } }`;

const CODE_KEYS = `// No API keys anywhere. Netlify injects ANTHROPIC_* and TYPESAFE_*.
const anthropic = new Anthropic();
const typesafe = new TypeSafeClient({ compression: false });`;

export function How() {
  return (
    <div>
      <nav className="nav" style={{ maxWidth: 1240, margin: '0 auto' }}>
        <Logo />
        <button className="btn primary" onClick={() => go('/run?sample=1')}>Try the sample</button>
      </nav>
      <div className="band" style={{ paddingTop: 12 }}><div className="band-in">
      <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 3.6rem)', maxWidth: 820 }}>How Dear Donor uses Netlify AI Gateway</h1>
      <p className="lead" style={{ fontSize: '1.1rem', marginTop: 14 }}>
        Two providers through one gateway, each doing the job it is best at, and plain code doing everything that has to be exactly right.
      </p>

      <div className="two" style={{ marginTop: 26 }}>
        <div className="card pad stack">
          <span className="who claude">Anthropic · Claude Haiku 5.5</span>
          <h3>Reads and writes</h3>
          <ul className="notes">
            <li><b>Read:</b> sees the first 16 rows of each file and returns a column map as structured JSON. It spots QuickBooks' grouped layout, picks Gross over Net, finds the header row in a volunteer's spreadsheet.</li>
            <li><b>Memos:</b> pulls ticket values ("dinner value $55 each"), tributes, programs and who a fund grant was recommended by.</li>
            <li><b>Write:</b> one greeting and paragraph per donor, from a JSON of counted facts only.</li>
          </ul>
        </div>
        <div className="card pad stack">
          <span className="who jev">TypeSafe · Jev 1.14</span>
          <h3>Decides, with probabilities</h3>
          <ul className="notes">
            <li><b>Sort:</b> one Choice question per kind of row (gift, ticket, fund grant, refund, bounced, transfer…). Names are never sent.</li>
            <li><b>Match:</b> one Choice per candidate pair: same person, same household, or different.</li>
            <li><b>Check:</b> one yes/no question per letter: does this paragraph state anything its facts don't?</li>
            <li>Code acts on answers of 80% or more and sends the rest to the treasurer. That's what "Needs you" is.</li>
          </ul>
        </div>
      </div>

      <div className="card pad" style={{ marginTop: 16 }}>
        <span className="who code">Code, no AI</span>
        <h3 style={{ margin: '6px 0 8px' }}>Counts and the law</h3>
        <p className="muted small" style={{ margin: 0 }}>
          Every date, amount and total is parsed and summed by code (<code>shared/parse.ts</code>, <code>shared/ledger.ts</code>), with unit tests. The IRS rules from
          Publication 1771 are code: a written acknowledgment for any single gift of $250 or more (gifts are not added together), a disclosure for any part-gift payment over
          $75 with the deductible amount, donated goods described but not valued, donor-advised fund grants acknowledged to the fund and credited to the person, employer
          matches acknowledged to the employer, refunds cancelling the gift they reverse. The legal half of every letter is written by <code>shared/letter.ts</code>, never by AI.
        </p>
      </div>

      <div className="two" style={{ marginTop: 16 }}>
        <pre className="card pad scroll" style={{ margin: 0, overflow: 'auto', fontSize: '0.78rem', lineHeight: 1.5 }}>{CODE_SORT}</pre>
        <pre className="card pad scroll" style={{ margin: 0, overflow: 'auto', fontSize: '0.78rem', lineHeight: 1.5 }}>{CODE_KEYS}</pre>
      </div>

      <h2 style={{ margin: '36px 0 12px', fontSize: '1.7rem' }}>Privacy and cost</h2>
      <div className="two">
        <div className="card pad small">
          Files are parsed in the browser. Read sends the first rows of a file; Sort sends the type, memo and amount of each kind of row, without names; Match sends the two
          records being compared; Write sends a donor's counted facts. The AI Gateway does not store prompts or outputs. Nothing is saved on the server except donor pages the
          treasurer chooses to publish (first names and gifts only), and AI answers for the built-in sample.
        </div>
        <div className="card pad small">
          A fresh run of the sample (143 rows, 49 letters) is about 33 AI calls and costs about three cents. Repeat runs of the sample come from a cache in Netlify Blobs at no
          cost. Daily limits per visitor and per site protect the free credits. Every call is listed in the app under "AI calls", with model, purpose, time and tokens.
        </div>
      </div>
      </div></div>
      <div className="foot">
        Source: <a href="https://github.com/Milliebanned/dear-donor">github.com/Milliebanned/dear-donor</a>. Dear Donor is not tax advice; the treasurer reviews every letter.
      </div>
    </div>
  );
}
