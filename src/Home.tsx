import { go } from './main.tsx';

const daysUntilJan31 = () => {
  const now = new Date();
  const y = now.getMonth() === 0 && now.getDate() > 31 ? now.getFullYear() + 1 : now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
  return Math.max(0, Math.ceil((Date.UTC(y, 0, 31) - Date.now()) / 86400000));
};

export function Logo() {
  return (
    <a className="logo" href="/" onClick={(e) => { e.preventDefault(); go('/'); }}>
      <span className="logo-mark">✉</span> Dear Donor
    </a>
  );
}

export function Home() {
  return (
    <div className="home">
      <nav className="nav">
        <Logo />
        <div className="row">
          <a className="btn ghost" href="/how" onClick={(e) => { e.preventDefault(); go('/how'); }}>How it works</a>
          <a className="btn ghost" href="https://github.com/Milliebanned/dear-donor" target="_blank" rel="noreferrer">Code</a>
        </div>
      </nav>

      <section className="hero">
        <div>
          <div className="deadline"><b>{daysUntilJan31()} days</b> until donors need their letters</div>
          <h1>
            Every donor's tax letter, <em>and their year with you</em>, from the spreadsheets you already have.
          </h1>
          <p className="lede">
            Drop in your QuickBooks reports, PayPal export and the check log a volunteer keeps. Dear Donor works out who gave what, follows the
            IRS rules, and writes a letter each donor will actually read. For small charities with no donor software.
          </p>
          <div className="row wrap">
            <button className="btn primary big" onClick={() => go('/run?sample=1')}>
              Try it with a sample food pantry →
            </button>
            <button className="btn big" onClick={() => go('/run')}>Use my own files</button>
          </div>
          <p className="small faint" style={{ marginTop: 14 }}>
            No sign-up. The sample is four real-looking messy files from a fictional pantry. Your own files stay in your browser: only the rows each
            step needs are sent to the AI, and nothing is kept.
          </p>
        </div>
        <HeroArt />
      </section>

      <section className="facts">
        <div className="card fact">
          <div className="big">$250</div>
          <div>A donor can't deduct a single gift of $250 or more without a written acknowledgment from the charity.</div>
          <a href="https://www.irs.gov/charities-non-profits/charitable-organizations/charitable-contributions-written-acknowledgments" target="_blank" rel="noreferrer">IRS: written acknowledgments</a>
        </div>
        <div className="card fact">
          <div className="big">14%</div>
          <div>of first-time donors give again the next year. The year-end letter is the one message every donor gets.</div>
          <a href="https://www.donorperfect.com/nonprofit-technology-blog/fundraising-software/afp-fep-q4-2025/" target="_blank" rel="noreferrer">Fundraising Effectiveness Project, 2025</a>
        </div>
        <div className="card fact">
          <div className="big">0</div>
          <div>year-end giving statements built into QuickBooks Online. Treasurers stitch exports together by hand, every January.</div>
          <a href="https://quickbooks.intuit.com/learn-support/en-us/reports-and-accounting/re-year-end-donation-letters/01/209385/highlight/true" target="_blank" rel="noreferrer">QuickBooks Community</a>
        </div>
      </section>

      <h2 style={{ fontSize: '1.8rem', marginBottom: 14 }}>Five steps, each done by whoever is best at it</h2>
      <section className="how-strip">
        {[
          ['claude', 'Claude reads', 'Read', 'Works out each file: which column is the gift, that QuickBooks puts names on their own row, Gross not Net.'],
          ['jev', 'Jev decides', 'Sort', 'Gift, ticket, fund grant, refund, bounced check, transfer? With a probability for each row.'],
          ['jev', 'Jev decides', 'Match', '"Bob Smith" in PayPal is "Robert Smith" in QuickBooks. Unsure pairs come to you.'],
          ['code', 'Code counts', 'Count', 'Totals, the $250 rule, ticket disclosures, refunds, lapsed donors. No AI touches a number.'],
          ['claude', 'Claude writes, Jev checks', 'Write', 'A personal paragraph from counted facts only, then checked line by line against them.'],
        ].map(([who, label, title, text]) => (
          <div key={title} className="card step">
            <span className={`who ${who}`}>{label}</span>
            <b>{title}</b>
            <div className="small muted">{text}</div>
          </div>
        ))}
      </section>

      <div className="foot">
        Not tax advice: Dear Donor follows IRS Publication 1771 and shows its working, and you review every letter before it goes out. Built on
        Netlify AI Gateway: Claude Haiku 5.5 and TypeSafe Jev, no API keys.
      </div>
    </div>
  );
}

function HeroArt() {
  return (
    <div className="hero-art paper-stack" aria-hidden>
      <div className="sheet messy" style={{ left: 0, top: 10, width: 300, height: 190, transform: 'rotate(-4deg)' }}>
        {`,Date,Transaction Type,Num,Product/Service
Robert Smith
,04/09/2026,Sales Receipt,1104,Donation
Total for Robert Smith,,,,$250.00
Dr. Anita Okafor-Reyes
,10/17/2026,Invoice,1131,Harvest Supper
Total for Dr. Anita Okafor-Reyes,,,`}
      </div>
      <div className="sheet messy" style={{ left: 60, top: 120, width: 320, height: 150, transform: 'rotate(3deg)' }}>
        {`Date,Name,Type,Status,Gross,Fee,Net
11/03/2026,Bob Smith,Subscription Payment
08/30/2026,Anita Okafor,Donation Payment
12/01/2026,Bank Account,General Withdrawal`}
      </div>
      <div className="sheet messy" style={{ left: 20, top: 230, width: 270, height: 150, transform: 'rotate(-2deg)', background: '#fbf8e8' }}>
        {`Date rec'd  From              Amount
11/3        Smith, Robert & Linda  $500
Dec 1       Okafor A.         250.00
2/12        D. Lee  RETURNED NSF`}
      </div>
      <div className="sheet letter" style={{ right: 0, top: 40, width: 300, height: 360, transform: 'rotate(2deg)' }}>
        <div style={{ color: 'var(--green)', fontWeight: 600, borderBottom: '2px solid var(--green)', paddingBottom: 6, marginBottom: 12 }}>Larkspur Street Food Pantry</div>
        <p style={{ margin: '0 0 8px' }}>Dear Robert and Linda,</p>
        <p style={{ margin: '0 0 10px', background: '#fbeedd', borderRadius: 4 }}>
          From your spring gift in April to the monthly gifts you started in June, you were with us nearly all year. Together that is 3,000 meals,
          and a share of the 400 Thanksgiving boxes we packed in November.
        </p>
        <div style={{ fontFamily: 'var(--sans)', fontSize: '0.68rem', color: '#555' }}>
          <div style={{ fontWeight: 700, letterSpacing: '0.05em', margin: '10px 0 4px' }}>YOUR 2026 GIVING</div>
          <div className="row" style={{ justifyContent: 'space-between' }}><span>April 9 · QuickBooks</span><span>$250.00</span></div>
          <div className="row" style={{ justifyContent: 'space-between' }}><span>May 20 · PayPal</span><span>$100.00</span></div>
          <div className="row" style={{ justifyContent: 'space-between' }}><span>Jun–Nov · PayPal monthly</span><span>$150.00</span></div>
          <div className="row" style={{ justifyContent: 'space-between' }}><span>November 3 · Check #1101</span><span>$500.00</span></div>
          <p style={{ marginTop: 8 }}>No goods or services were provided in exchange for your contributions.</p>
        </div>
      </div>
    </div>
  );
}
