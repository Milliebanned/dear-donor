// Marketing landing page, ported from the approved design in
// design/landing/index.html. Copy is final; sample data is fictional.
import type { MouseEvent } from 'react';
import { go } from './main.tsx';
import './landing.css';

const DEMO = '/run?sample=1'; // the fictional Larkspur pantry, ready to run
const USE = '/run'; // the treasurer's own files

/** Opens an app route without a full page load (new-tab clicks still work). */
function nav(to: string) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go(to);
  };
}
const toDemo = nav(DEMO);
const toUse = nav(USE);

const PHOTO_WIDTHS = {
  'hero-pantry': [800, 1400, 2200],
  'donor-letter': [640, 1000, 1600],
  'volunteers-cans': [440, 800, 1400, 2000],
} as const;

/** A responsive photo (WebP with JPEG fallback) from public/landing/, made by scripts/landing-images.mjs. */
function Photo({ name, alt, sizes, eager = false }: { name: keyof typeof PHOTO_WIDTHS; alt: string; sizes: string; eager?: boolean }) {
  const widths = PHOTO_WIDTHS[name];
  const set = (ext: string) => widths.map((w) => `/landing/${name}-${w}.${ext} ${w}w`).join(', ');
  return (
    <picture className="fill">
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img
        src={`/landing/${name}-${widths[1]}.jpg`}
        srcSet={set('jpg')}
        sizes={sizes}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        decoding="async"
      />
    </picture>
  );
}

const Arrow = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
    <path d="M4 9h10M10 5l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.9" />
  </svg>
);

function DemoCta() {
  return (
    <div className="cta">
      <a className="pill" href={DEMO} onClick={toDemo}>Run demo</a>
      <a className="arrow" href={DEMO} onClick={toDemo} aria-label="Run demo"><Arrow /></a>
      <a className="pill ghost" href={USE} onClick={toUse}>Use it with your files</a>
    </div>
  );
}

const STEPS = [
  ['02', 'Find the donations', "It sets aside everything that isn't a donation: refunds, bounced checks, bank transfers, and things people bought, like T-shirts."],
  ['03', 'Spot the same donor', 'Bob Smith in PayPal and Robert Smith in QuickBooks are the same person, so they get one letter. Two different people named Maria Garcia stay separate.'],
  ['04', 'Ask you when unsure', "When it isn't sure, it asks you, with its best guess already picked. The demo has one question."],
  ['05', 'Add it all up', "Totals and tax rules are done by regular, tested code, not AI, so the numbers are always right. You also get a summary of your year."],
  ['06', 'Write the letters', "AI writes a short, personal thank-you for each donor, using only their real gifts. A second AI checks it and flags anything made up."],
  ['07', 'Print or email', "Print letters for window envelopes, or download a file for email. You also get a list of last year's donors who didn't give this year."],
];

const RULES = [
  ['One gift of $250 or more', "The donor needs a letter to claim it on their taxes. Small gifts don't add up to this, so $40 a month doesn't need one. They still get a thank-you."],
  ['Gala tickets and auction items over $75', 'The letter says what they got, what it was worth, and how much counts as a donation.'],
  ['Donated goods', 'Listed in the letter, without a dollar value. The donor works that out.'],
  ['Grants from a donor-advised fund', 'The fund gets the tax letter. The person who suggested the grant gets a thank-you.'],
  ['Employer matching gifts', 'The tax letter goes to the employer, not the employee.'],
  ['Refunds and bounced checks', 'Left out of the letters.'],
];

const SMALL_STATS = [
  ['2', 'gala tickets explained'],
  ['8', "past donors who didn't give again"],
  ['1', 'question for you'],
  ['~3¢', 'of AI cost per run'],
];

const TRUST = [
  ['Private', 'Your files are opened on your own computer. The AI only sees what it needs for each step. Nothing is saved unless you choose to publish donor pages.'],
  ['Open', 'You can see every request the app made to the AI, and what each one was for.'],
  ['Cheap', 'A full run costs about 3 cents of AI. Trying the demo again costs nothing.'],
  ['You have the final say', "Not tax advice. You read every letter and can change any of it before it's printed."],
];

const CALLS = [
  ['9:41:02', 'Claude Haiku 5.5', 'Understand the PayPal file', '2,316'],
  ['9:41:05', 'Jev', 'Sort 45 kinds of rows (no names sent)', '4,980'],
  ['9:41:07', 'Jev', 'Look for the same donor in different files', '6,412'],
  ['9:41:22', 'Claude Haiku 5.5', 'Write 3 letters', '1,890'],
  ['9:41:24', 'Jev', 'Fact-check 3 letters', '1,236'],
];

const GAVE_IN = [3, 4, 5, 6, 7, 8, 9, 10]; // April to November

export function Landing() {
  return (
    <div className="lp">
      {/* HERO */}
      <section id="top" className="hero">
        <Photo name="hero-pantry" alt="Volunteers in green aprons handing out fresh produce at a food pantry" sizes="100vw" eager />
        <div className="hero-shade" aria-hidden="true" />
        <header className="hd">
          <div className="navpill">
            <a href="#top" className="brand">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
                <rect width="22" height="22" rx="7" fill="#1c2410" />
                <path d="M5.5 8l5.5 4 5.5-4M5.5 7.5h11v7h-11z" fill="none" stroke="#eef27a" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
              Dear Donor
            </a>
            <nav className="nl" aria-label="Sections">
              <a href="#steps">How it works</a>
              <a href="#law">The law</a>
              <a href="#sample">Sample run</a>
              <a href="#trust">Privacy</a>
            </nav>
            <div className="navbtns">
              <a className="navcta ghost" href={USE} onClick={toUse}>Use it</a>
              <a className="navcta" href={DEMO} onClick={toDemo}>Run demo</a>
            </div>
          </div>
        </header>
        <div className="hero-copy">
          <span className="hero-label">For small charities · Year-end donor letters</span>
          <h1>Year-end tax letters for every donor. <span>Written for you.</span></h1>
          <p className="hero-sub">Upload the donation records you already have, like a QuickBooks report, a PayPal export or a spreadsheet of checks. Dear Donor works out who gave what and writes every donor a personal thank-you letter they can use for their taxes.</p>
          <DemoCta />
        </div>
        <div className="hcard">
          <div className="hcard-top"><span style={{ fontWeight: 600, fontSize: 15 }}>Robert &amp; Linda Smith</span><span className="badge">Required</span></div>
          <div className="hcard-rows">
            <span><span>QuickBooks · PayPal · Check</span><span>9 gifts</span></span>
            <span style={{ color: 'var(--ink)', fontWeight: 600 }}><span>Total for 2026</span><span>$1,000.00</span></span>
          </div>
          <div className="hcard-foot">Letter ready · fact-checked</div>
        </div>
        <div className="wordmark" aria-hidden="true">Dear Donor</div>
      </section>

      {/* STEPS */}
      <section id="steps" className="sec steps">
        <div className="steps-intro">
          <span className="tag">HOW IT WORKS</span>
          <h2 className="h2">From your files to finished letters in about a minute</h2>
          <p>You upload your files. AI reads them and writes the friendly parts. Regular, tested code does the math and the tax rules. If something is unclear, it asks you.</p>
          <a className="dark-pill" href={DEMO} onClick={toDemo}>
            Run demo
            <span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></span>
          </a>
        </div>
        <div className="acc">
          <div className="acc-open">
            <div className="acc-open-hd">
              <h3><span className="stepnum">01</span>Read your files</h3>
              <span className="acc-meta">Works with QuickBooks, PayPal, Stripe, Venmo and spreadsheets</span>
            </div>
            <div className="acc-body">
              <div className="acc-notes">
                <div className="note"><b>PayPal - Activity 2026.csv</b><div>It uses what the donor gave, not what was left after PayPal's fee.</div></div>
                <div className="note"><b>QuickBooks - Sales by Customer Detail.csv</b><div>It knows each donor's name sits on its own line, above their gifts.</div></div>
              </div>
              <div className="acc-text">
                <p>Every app exports donations differently. The AI looks at the top of each file to understand how it's laid out, then every row is read the same way. You can see how each file was read.</p>
                <div className="chips"><span>QuickBooks</span><span>PayPal</span><span>Excel check log</span></div>
              </div>
            </div>
          </div>
          {STEPS.map(([n, title, text]) => (
            <div key={n} className="acc-row">
              <span className="stepnum">{n}</span>
              <div><div className="t1">{title}</div><div className="t2">{text}</div></div>
              <span className="plus" aria-hidden="true">+</span>
            </div>
          ))}
        </div>
      </section>

      {/* PERSONAL */}
      <section className="personal">
        <div className="photo">
          <Photo name="donor-letter" alt="A man smiling as he reads a letter at his kitchen table" sizes="(min-width: 1064px) 50vw, 100vw" />
          <div className="photo-shade" aria-hidden="true" />
          <div className="photo-cap">
            <span className="big">Not a form letter.<br />Their year, with you.</span>
            <span className="sm">Fewer than 1 in 5 first-time<br />donors give again</span>
          </div>
        </div>
        <div className="letterpanel">
          <span className="tag">THE LETTER</span>
          <h2>A real thank-you, plus what their taxes need.</h2>
          <p>The first paragraph is about that donor's year. Below it, the list of gifts and the wording the IRS asks for are filled in exactly, every time.</p>
          <div className="receipt">
            <div className="receipt-hd"><span>Larkspur Street Food Pantry</span><span>Jan 9, 2027</span></div>
            <p><b>Dear Robert and Linda,</b> <mark>from your spring gift in April to the monthly gifts you began in June, you were with us nearly all year, as you have been since 2025. Together your gifts paid for about 3,000 meals.</mark></p>
            <div className="gifts">
              <span><span>Apr 9 · Sales Receipt #1104</span><span>$250.00</span></span>
              <span><span>May 20 · PayPal</span><span>$100.00</span></span>
              <span><span>Jun–Nov · PayPal, 6 × $25</span><span>$150.00</span></span>
              <span><span>Nov 3 · Check #1101</span><span>$500.00</span></span>
              <span className="total"><span>Total contributions</span><span>$1,000.00</span></span>
            </div>
            <p className="irs">No goods or services were provided in exchange for these contributions.</p>
            <div className="by"><span>Highlighted: written by AI</span><span>Fact-checked by a second AI</span></div>
            <div className="zigzag" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* STATEMENT */}
      <section className="statement">
        <div className="madefor">
          <span className="tag">MADE FOR</span>
          <span className="who">Food pantries</span>
          <span className="who">Churches</span>
          <span className="who">School PTAs</span>
          <span className="who">Volunteer treasurers</span>
        </div>
        <div className="thumb">
          <Photo name="volunteers-cans" alt="Volunteers sorting canned food donations" sizes="220px" />
        </div>
        <p className="big-statement">
          Big charities have donor software. Small ones have a volunteer, three files that don't agree, and a lost weekend every January.{' '}
          <span>Dear Donor gives that weekend back, and every letter goes out before your donors do their taxes.</span>
        </p>
      </section>

      {/* CARDS */}
      <section className="sec">
        <h2 className="h2 center-h2">From messy files to clean letters</h2>
        <div className="cards">
          <div className="fcard">
            <span className="kicker">Match</span>
            <div className="vis">
              <span className="vrow"><span>Robert Smith</span><span className="src">QuickBooks</span></span>
              <span className="vrow"><span>Bob Smith</span><span className="src">PayPal</span></span>
              <span className="vrow"><span>Smith, Robert &amp; Linda</span><span className="src">Checks</span></span>
              <span className="vresult">Robert and Linda Smith</span>
            </div>
            <div><div className="title">One household</div><p className="desc">John Miller and John Miller Jr. stay apart too.</p></div>
          </div>
          <div className="fcard">
            <span className="kicker">Needs you</span>
            <div className="vis">
              <span className="q">What is this $500 check?</span>
              <span className="qsrc">Check log: "Summer lunch program"</span>
              {/* Illustration only: static, not interactive. */}
              <span className="opt"><span>A gift</span><b>42%</b></span>
              <span className="opt off"><span>A grant</span><span>37%</span></span>
            </div>
            <div><div className="title">It asks when it isn't sure</div><p className="desc">Its best guess is already picked. The whole demo has one question.</p></div>
          </div>
          <div className="fcard">
            <span className="kicker">Fact check</span>
            <div className="vis gap10">
              <p className="flagged">This was your first time giving to Larkspur Street Food Pantry. <mark>Our Saturday morning doors stayed open all year</mark> because of people like you.</p>
              <div className="flagbar"><span>Saturdays only began in June</span><span className="mock-btn">Rewrite</span></div>
            </div>
            <div><div className="title">Nothing made up</div><p className="desc">If the AI writes something that isn't true, it's flagged. One click rewrites it, or you can edit it.</p></div>
          </div>
          <div className="fcard">
            <span className="kicker">Send</span>
            <div className="vis">
              <span className="sendrow"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M5 6V2h8v4M5 13H2V6h14v7h-3M5 10h8v6H5z" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>Every letter, one per page</span>
              <span className="sendrow"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 4h14v10H2zM2 4l7 5 7-5" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>Mail-merge file for Word</span>
              <span className="sendrow"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 2h14v14H2zM2 7h14M2 11h14M7 2v14" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>Lapsed-donor spreadsheet</span>
            </div>
            <div><div className="title">Window-envelope ready</div><p className="desc">Or save them all as one PDF.</p></div>
          </div>
        </div>
      </section>

      {/* LAW */}
      <section id="law" className="law-wrap">
        <div className="law">
          <div className="law-intro">
            <span className="tag">THE TAX RULES</span>
            <h2 className="h2">The tax rules, handled for you</h2>
            <p>These come from the IRS guide for charities (Publication 1771). The AI never changes a total or a date. This isn't tax advice: you read every letter before it goes out.</p>
          </div>
          <div className="rules">
            {RULES.map(([rule, what]) => (
              <div key={rule} className="rule"><b>{rule}</b><span>{what}</span></div>
            ))}
          </div>
        </div>
      </section>

      {/* SAMPLE RESULTS */}
      <section id="sample" className="sec">
        <div className="sample-hd">
          <span className="tag">TRY THE DEMO</span>
          <h2 className="h2">Four messy files in. Every letter out in about a minute.</h2>
        </div>
        <div className="bigstats">
          <div className="bigstat"><span className="l">Rows read</span><span className="n">143</span><span className="s">from QuickBooks, PayPal and a spreadsheet of checks</span></div>
          <div className="bigstat"><span className="l">Donors</span><span className="n">49</span><span className="s">each with their own letter</span></div>
          <div className="bigstat hl">
            <span className="flag">THE ONES THAT MATTER</span>
            <span className="l">Needed by law</span><span className="n">25</span><span className="s">letters for gifts of $250 or more</span>
          </div>
        </div>
        <div className="smallstats">
          {SMALL_STATS.map(([n, l]) => (
            <div key={l} className="smallstat"><span className="n">{n}</span><span className="l">{l}</span></div>
          ))}
        </div>
        <p className="fineprint">Larkspur Street Food Pantry is made up for the demo. These are its results.</p>
      </section>

      {/* DONOR YEAR PAGES */}
      <section id="year" className="sec year">
        <div className="year-intro">
          <span className="tag">DONOR YEAR PAGES</span>
          <h2 className="h2">A QR code on the letter. Their year, on their phone.</h2>
          <p>You can also give each donor a web page about their year: how many meals they paid for, the months they gave, each gift, and a button to give again.</p>
          <div className="lock">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8.5" width="12" height="8.5" rx="2" fill="none" stroke="#1c2410" strokeWidth="1.5" /><path d="M7 8.5V6a3 3 0 016 0v2.5" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>
            First names and gifts only. No surname, address or email.
          </div>
        </div>
        <div className="phone-stage">
          <div className="phone">
            <div className="screen">
              <span className="org">Larkspur Street Food Pantry</span>
              <div className="ttl">Robert and Linda, your 2026 with us</div>
              <div className="impact"><div className="n">3,000</div><div className="u">meals, made possible by you</div></div>
              <div className="months" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => <span key={i} className={GAVE_IN.includes(i) ? 'on' : undefined} />)}
              </div>
              <span className="cap">You gave from April to November</span>
              <div className="glist">
                <span><span>April 9</span><b>$250</b></span>
                <span><span>May 20</span><b>$100</b></span>
                <span><span>June to November, monthly</span><b>$150</b></span>
                <span><span>November 3</span><b>$500</b></span>
              </div>
              {/* Illustration only: the real button lives on each donor's published page. */}
              <span className="give">Give again</span>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST */}
      <section id="trust" className="sec">
        <h2 className="h2 center-h2">Your donors' details stay private</h2>
        <div className="trust">
          {TRUST.map(([title, text]) => (
            <div key={title} className="tcard"><div className="title">{title}</div><p>{text}</p></div>
          ))}
        </div>
        <div className="calls">
          <div className="calls-hd"><b>What the AI did in one run</b><span>Example from the demo</span></div>
          <div className="calls-scroll">
            <table className="t">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '12%' }}>Time</th>
                  <th scope="col" style={{ width: '22%' }}>Provider</th>
                  <th scope="col" style={{ width: '18%' }}>Model</th>
                  <th scope="col" style={{ width: '36%' }}>What for</th>
                  <th scope="col" style={{ width: '12%' }}>Tokens</th>
                </tr>
              </thead>
              <tbody>
                {CALLS.map(([time, model, purpose, tokens]) => (
                  <tr key={time}><td>{time}</td><td>Netlify AI Gateway</td><td>{model}</td><td>{purpose}</td><td>{tokens}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="final-wrap">
        <div className="final">
          <Photo name="volunteers-cans" alt="" sizes="100vw" />
          <div className="final-shade" aria-hidden="true" />
          <div className="final-in">
            <h2>Get every letter out <span>before tax time.</span></h2>
            <p>Bring the files you already have. Leave with every letter written, a file for email, and a list of donors worth calling.</p>
            <DemoCta />
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="foot">
        <div className="foot-in">
          <div className="foot-about">
            <b>Dear Donor</b>
            <span>Year-end tax letters for small charities, written from the files you already have. Each one is a personal thank-you.</span>
          </div>
          <nav aria-label="Footer">
            <a href="#steps">How it works</a>
            <a href="#law">The law</a>
            <a href="#sample">Sample run</a>
            <a href="#year">Donor pages</a>
            <a href="#trust">Privacy</a>
          </nav>
        </div>
        <div className="foot-mark" aria-hidden="true">Dear Donor</div>
      </footer>
      <p className="credit">Photos from Unsplash.</p>
    </div>
  );
}
