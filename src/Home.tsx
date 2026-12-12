import { go } from './main.tsx';

const daysUntilJan31 = () => {
  const now = new Date();
  const y = now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
  return Math.max(0, Math.ceil((new Date(y, 0, 31).getTime() - now.getTime()) / 86400000));
};

export function Logo({ short = false }: { short?: boolean }) {
  return (
    <a className="logo" href="/" onClick={(e) => { e.preventDefault(); go('/'); }}>
      <span className="stamp">
        <svg viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"><path d="M2 4h12v8H2z" /><path d="M2 4l6 5 6-5" /></svg>
      </span>
      {!short && <span className="word">Dear Donor</span>}
    </a>
  );
}

const CATCHES = [
  { from: 'Robert Smith · QuickBooks\nBob Smith · PayPal\nSmith, Robert & Linda · checks', title: 'One household, one letter', text: 'Three spellings in three files become “Robert and Linda Smith”, with every gift on one page.' },
  { from: 'Harvest Supper 2026 - 2 tickets\n($150 ea, dinner value $55 ea)', title: 'Tickets stated the IRS way', text: 'The letter names what the guest received, its value, and the $190 that is deductible.' },
  { from: 'D. Lee  $200\nRETURNED NSF 2/20', title: 'Bounced checks left out', text: 'Along with refunds, bank transfers, T-shirt sales and a denied payment. None reach a letter.' },
  { from: 'Fidelity Charitable  $2,000\nDAF grant - recommended by Priya Raman', title: 'Fund grants credited right', text: 'The fund gets the receipt. Priya gets thanked for recommending it, with no receipt she can’t use.' },
];

const STEPS = [
  ['claude', 'Claude reads', 'Read', 'Works out each file: which column is the gift, that QuickBooks puts names on their own row, Gross not Net.'],
  ['jev', 'Jev decides', 'Sort', 'Gift, ticket, fund grant, refund, bounced check or transfer, with a probability for every row.'],
  ['jev', 'Jev decides', 'Match', 'Bob Smith in PayPal is Robert Smith in QuickBooks. Pairs it isn’t sure of come to you.'],
  ['code', 'Code counts', 'Count', 'Totals, the $250 rule, ticket disclosures, refunds, lapsed donors. No AI touches a number.'],
  ['claude', 'Claude writes, Jev checks', 'Write', 'A paragraph from counted facts only, then checked against them before you see it.'],
];

export function Home() {
  return (
    <div>
      <div className="hero" style={{ paddingTop: 0 }}>
        <nav className="nav" style={{ padding: '18px 0', maxWidth: 1240, margin: '0 auto' }}>
          <span className="onred"><Logo /></span>
          <div className="row">
            <a className="btn ghostw" href="/how" onClick={(e) => { e.preventDefault(); go('/how'); }}>How it works</a>
          </div>
        </nav>
        <div className="hero-in">
          <div>
            <div className="deadline"><b>{daysUntilJan31()} days</b> until every donor needs their letter</div>
            <h1>Every donor’s tax letter, written from the spreadsheets you already have.</h1>
            <p className="lede">
              Drop in your QuickBooks reports, PayPal export and the check log a volunteer keeps. Dear Donor works out who gave what, follows the IRS rules, and
              writes each donor a letter about their year with you. For small charities with no donor software.
            </p>
            <div className="row wrap">
              <button className="btn primary big" onClick={() => go('/run?sample=1')}>Try it with a sample food pantry</button>
              <button className="btn big ghostw" onClick={() => go('/run')}>Use my own files</button>
            </div>
            <p className="note">No sign-up. The sample is four messy files from a fictional pantry. Your own files are read in your browser; only what each step needs goes to the AI.</p>
          </div>
          <Desk />
        </div>
      </div>

      <section className="band">
        <div className="band-in facts">
          <div className="fact">
            <div className="big">$250</div>
            <p>A donor can’t deduct any single gift of $250 or more without a written letter from the charity.</p>
            <a href="https://www.irs.gov/charities-non-profits/charitable-organizations/charitable-contributions-written-acknowledgments" target="_blank" rel="noreferrer">IRS, written acknowledgments</a>
          </div>
          <div className="fact">
            <div className="big">14%</div>
            <p>of first-time donors give again the next year. The year-end letter is the one message every donor gets.</p>
            <a href="https://www.donorperfect.com/nonprofit-technology-blog/fundraising-software/afp-fep-q4-2025/" target="_blank" rel="noreferrer">Fundraising Effectiveness Project, 2025</a>
          </div>
          <div className="fact">
            <div className="big">0</div>
            <p>year-end giving statements in QuickBooks Online. Treasurers stitch the exports together by hand every January.</p>
            <a href="https://quickbooks.intuit.com/learn-support/en-us/reports-and-accounting/re-year-end-donation-letters/01/209385/highlight/true" target="_blank" rel="noreferrer">QuickBooks Community</a>
          </div>
        </div>
      </section>

      <section className="band soft">
        <div className="band-in">
          <h2>What it catches in the sample files</h2>
          <div className="catches">
            {CATCHES.map((c) => (
              <div key={c.title} className="catch">
                <div className="from" style={{ whiteSpace: 'pre-line' }}>{c.from}</div>
                <b>{c.title}</b>
                <div className="small">{c.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band ink">
        <div className="band-in">
          <h2>Five steps, each done by whoever is best at it</h2>
          <p style={{ color: '#cfcfcb', maxWidth: '46em' }}>Two AI providers through Netlify AI Gateway, with no API keys in the code, and plain code for everything that has to be exactly right.</p>
          <div className="pipeline">
            {STEPS.map(([who, label, title, text]) => (
              <div key={title}>
                <span className={`who ${who}`}>{label}</span>
                <b>{title}</b>
                <div className="small">{text}</div>
              </div>
            ))}
          </div>
          <div className="row wrap" style={{ marginTop: 28 }}>
            <button className="btn primary big" onClick={() => go('/run?sample=1')}>See it run on the sample</button>
            <button className="btn big" style={{ background: 'transparent', color: '#fff', borderColor: '#fff' }} onClick={() => go('/how')}>How it works</button>
          </div>
        </div>
      </section>

      <div className="foot">
        Not tax advice: Dear Donor follows IRS Publication 1771, shows its working, and you review every letter. Everyone in the sample is fictional.
      </div>
    </div>
  );
}

function Desk() {
  return (
    <div className="desk" aria-label="Messy QuickBooks, PayPal and check log rows becoming one finished letter">
      <div className="src" style={{ left: 0, top: 0, width: '62%', transform: 'rotate(-3deg)' }}>
        <span className="lab">QuickBooks · Sales by Customer Detail</span>
        {`,Date,Transaction Type,Num,Product/Service,Amount
`}<mark>Robert Smith</mark>{`
,04/09/2026,Sales Receipt,1104,Donation,250.00
`}<s>Total for Robert Smith,,,,,$250.00</s>
      </div>
      <div className="src" style={{ left: '6%', top: '30%', width: '60%', transform: 'rotate(2deg)' }}>
        <span className="lab">PayPal · Activity download</span>
        {`Date,Name,Type,Gross,Fee,Net
06/03/2026,`}<mark>Bob Smith</mark>{`,Subscription,25.00,-0.99
05/20/2026,`}<mark>Linda Smith</mark>{`,Donation,100.00,-2.48
`}<s>{`12/01/2026,Bank Account,Withdrawal,-3103.00`}</s>
      </div>
      <div className="src s3" style={{ left: '1%', top: '60%', width: '52%', transform: 'rotate(-1.5deg)', background: '#fffbe6' }}>
        <span className="lab">Check log 2026.xlsx (kept by Deb)</span>
        {`Date rec'd  From                Amount
11/3        `}<mark>Smith, Robert & Linda</mark>{`  $500
`}<s>{`2/12        D. Lee  RETURNED NSF   200`}</s>
      </div>
      <div className="paper">
        <div className="lh">Larkspur Street Food Pantry <span>Dec 12, 2026</span></div>
        <div className="seal">IRS<br />READY</div>
        <p style={{ margin: '0 0 6px', fontFamily: 'var(--sans)', fontSize: '0.78rem' }}>Robert and Linda Smith<br />114 Wren Lane</p>
        <p style={{ margin: '12px 0 8px' }}>Dear Robert and Linda,</p>
        <p style={{ margin: '0 0 6px' }}>
          <span className="ai">Your monthly gifts from June, on top of your spring and Thanksgiving gifts, kept our shelves steady all year: 3,000 meals.</span>
        </p>
        <div className="gl">
          <b>YOUR 2026 GIVING</b>
          <div><span>April 9 · Sales Receipt #1104</span><span>$250.00</span></div>
          <div><span>May 20 · PayPal</span><span>$100.00</span></div>
          <div><span>June–Nov · PayPal, 6 × $25</span><span>$150.00</span></div>
          <div><span>November 3 · Check #1101</span><span>$500.00</span></div>
          <div style={{ fontWeight: 700, border: 0 }}><span>Total</span><span>$1,000.00</span></div>
          <p style={{ margin: '8px 0 0' }}>No goods or services were provided in exchange for your contributions.</p>
        </div>
      </div>
    </div>
  );
}
