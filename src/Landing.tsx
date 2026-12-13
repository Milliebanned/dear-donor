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
  ['02', 'Sort every row', 'Gift, ticket, fund grant, employer match, goods, refund, bounced check or transfer, each with a probability. No names sent.'],
  ['03', 'Match donors across files', 'Robert, Bob and "Smith, Robert & Linda" become one household. Two Maria Garcias stay two.'],
  ['04', 'Needs you', 'Anything uncertain comes to you with its best guess selected. In the sample, one row.'],
  ['05', 'Count and apply the law', 'Every total, date and threshold from tested code, plus your year in review. No AI.'],
  ['06', 'Write the letters', "Claude writes a personal paragraph from that donor's facts. Jev checks it and flags anything invented."],
  ['07', 'Print and send', 'Letters for window envelopes, a mail-merge file, and a lapsed-donor spreadsheet.'],
];

const RULES = [
  ['A single gift of $250 or more', "Gets the required letter. Separate gifts aren't added, so $40 a month isn't one."],
  ['Tickets and auction items over $75', 'State what was received, its value, and the deductible amount.'],
  ['Donated goods', 'Described, never valued.'],
  ['Donor-advised fund grants', "Acknowledged to the fund. The recommender is thanked, without a receipt they can't use."],
  ['Employer matches', 'Acknowledged to the employer.'],
  ['Refunds and bounced checks', 'A refund cancels its gift. A bounced check never reaches a letter.'],
];

const SMALL_STATS = [
  ['2', 'gala-ticket disclosures'],
  ['8', 'lapsed donors found'],
  ['1', 'question for you'],
  ['~3¢', 'of AI per run'],
];

const TRUST = [
  ['Privacy', 'Files are read in your browser. Each step sends the AI only what that decision needs. Nothing is stored except pages you choose to publish.'],
  ['Transparency', 'Every AI call is listed in the app, with provider, model, purpose, time and tokens.'],
  ['Cost', 'A full sample run costs about 3 cents of AI. Repeat demo runs come from a cache, and daily limits protect the free credits.'],
  ['You sign off', 'Not tax advice. You review every letter and can edit any paragraph before it prints.'],
];

const CALLS = [
  ['9:41:02', 'Claude Haiku 5.5', 'Read: work out how to read "PayPal - Activity 2026.csv"', '2,316'],
  ['9:41:05', 'Jev', 'Sort: decide what 45 kinds of row are, no names sent', '4,980'],
  ['9:41:07', 'Jev', 'Match: judge 24 possible duplicate donors', '6,412'],
  ['9:41:22', 'Claude Haiku 5.5', 'Write: greetings and paragraphs for 3 donors', '1,890'],
  ['9:41:24', 'Jev', 'Check 3 paragraphs against their facts', '1,236'],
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
          <span className="hero-label">Year-end giving statements · IRS Publication 1771</span>
          <h1>Every letter the IRS requires. <span>Each one personal.</span></h1>
          <p className="hero-sub">Drop in the QuickBooks report, PayPal export and check log you already have. Dear Donor returns every acknowledgment your donors need, plus a thank-you for everyone else.</p>
          <DemoCta />
        </div>
        <div className="hcard">
          <div className="hcard-top"><span style={{ fontWeight: 600, fontSize: 15 }}>Robert &amp; Linda Smith</span><span className="badge">Required</span></div>
          <div className="hcard-rows">
            <span><span>QuickBooks · PayPal · Check</span><span>9 gifts</span></span>
            <span style={{ color: 'var(--ink)', fontWeight: 600 }}><span>Total for 2026</span><span>$1,000.00</span></span>
          </div>
          <div className="hcard-foot">Letter ready · checked against its facts</div>
        </div>
        <div className="wordmark" aria-hidden="true">Dear Donor</div>
      </section>

      {/* STEPS */}
      <section id="steps" className="sec steps">
        <div className="steps-intro">
          <span className="tag">HOW IT WORKS</span>
          <h2 className="h2">Seven steps, four messy files, one run</h2>
          <p>AI reads the files and writes the warm parts. Plain, tested code does the counting and the law. Anything uncertain comes to you first.</p>
          <a className="dark-pill" href={DEMO} onClick={toDemo}>
            Run demo
            <span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></span>
          </a>
        </div>
        <div className="acc">
          <div className="acc-open">
            <div className="acc-open-hd">
              <h3><span className="stepnum">01</span>Read the files</h3>
              <span className="acc-meta">Claude Haiku 5.5 · Netlify AI Gateway</span>
            </div>
            <div className="acc-body">
              <div className="acc-notes">
                <div className="note"><b>PayPal - Activity 2026.csv</b><div>"Gross" is what the donor gave. "Net" is after PayPal's fee.</div></div>
                <div className="note"><b>QuickBooks - Sales by Customer Detail.csv</b><div>Each donor's name sits on its own row, above their gifts.</div></div>
              </div>
              <div className="acc-text">
                <p>The AI looks at the first rows of each file and works out its layout. Plain code then reads every row with it, and you can see how each file was read, in plain English.</p>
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
            <span className="sm">Only 14% of first-time<br />donors give again</span>
          </div>
        </div>
        <div className="letterpanel">
          <span className="tag">THE LETTER</span>
          <h2>Warm words from the AI. The legal half from code.</h2>
          <p>The opening is built only from that donor's counted facts. The gift table, deductible amounts and IRS wording are always written by code.</p>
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
            <div className="by"><span>Highlighted: written by Claude</span><span>Checked by Jev</span></div>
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
          <span>Dear Donor gives that weekend back, and every letter goes out before your donors file.</span>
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
            <div><div className="title">Its best guess, preselected</div><p className="desc">One question in the whole sample.</p></div>
          </div>
          <div className="fcard">
            <span className="kicker">Jev checks</span>
            <div className="vis gap10">
              <p className="flagged">This was your first time giving to Larkspur Street Food Pantry. <mark>Our Saturday morning doors stayed open all year</mark> because of people like you.</p>
              <div className="flagbar"><span>Saturdays only began in June</span><span className="mock-btn">Rewrite</span></div>
            </div>
            <div><div className="title">Nothing invented</div><p className="desc">Flagged with a one-click rewrite. Edit any paragraph.</p></div>
          </div>
          <div className="fcard">
            <span className="kicker">Send</span>
            <div className="vis">
              <span className="sendrow"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M5 6V2h8v4M5 13H2V6h14v7h-3M5 10h8v6H5z" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>Every letter, one per page</span>
              <span className="sendrow"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 4h14v10H2zM2 4l7 5 7-5" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>Mail-merge file for Word</span>
              <span className="sendrow"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 2h14v14H2zM2 7h14M2 11h14M7 2v14" fill="none" stroke="#1c2410" strokeWidth="1.5" /></svg>Lapsed-donor spreadsheet</span>
            </div>
            <div><div className="title">Window-envelope ready</div><p className="desc">Or save every letter as one PDF.</p></div>
          </div>
        </div>
      </section>

      {/* LAW */}
      <section id="law" className="law-wrap">
        <div className="law">
          <div className="law-intro">
            <span className="tag">IRS PUBLICATION 1771</span>
            <h2 className="h2">The rules, kept by tested code</h2>
            <p>The AI can't change a total, a date or a threshold. Not tax advice: the treasurer reviews every letter.</p>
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
          <span className="tag">THE LARKSPUR SAMPLE</span>
          <h2 className="h2">Four messy files in. Every letter out in about a minute.</h2>
        </div>
        <div className="bigstats">
          <div className="bigstat"><span className="l">Rows read</span><span className="n">143</span><span className="s">across QuickBooks, PayPal and the check log</span></div>
          <div className="bigstat"><span className="l">Donors and letters</span><span className="n">49</span><span className="s">households matched, each with a personal letter</span></div>
          <div className="bigstat hl">
            <span className="flag">THE ONES THAT MATTER</span>
            <span className="l">Legally required</span><span className="n">25</span><span className="s">letters for single gifts of $250 or more</span>
          </div>
        </div>
        <div className="smallstats">
          {SMALL_STATS.map(([n, l]) => (
            <div key={l} className="smallstat"><span className="n">{n}</span><span className="l">{l}</span></div>
          ))}
        </div>
        <p className="fineprint">Larkspur Street Food Pantry is fictional; these are the sample's results.</p>
      </section>

      {/* DONOR YEAR PAGES */}
      <section id="year" className="sec year">
        <div className="year-intro">
          <span className="tag">DONOR YEAR PAGES</span>
          <h2 className="h2">A QR code on the letter. Their year, on their phone.</h2>
          <p>Optionally publish a "Your 2026 with us" page for each donor: the big impact number, the months they gave, every gift, and a "Give again" button.</p>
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
        <h2 className="h2 center-h2">Your donors' details stay yours</h2>
        <div className="trust">
          {TRUST.map(([title, text]) => (
            <div key={title} className="tcard"><div className="title">{title}</div><p>{text}</p></div>
          ))}
        </div>
        <div className="calls">
          <div className="calls-hd"><b>AI calls for this run</b><span>Example from a sample run</span></div>
          <div className="calls-scroll">
            <table className="t">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '12%' }}>Time</th>
                  <th scope="col" style={{ width: '22%' }}>Provider</th>
                  <th scope="col" style={{ width: '18%' }}>Model</th>
                  <th scope="col" style={{ width: '36%' }}>Purpose</th>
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
            <h2>Get every letter out <span>before your donors file.</span></h2>
            <p>Bring the files you already have. Leave with a stack of letters, a mail-merge file and a list of donors worth calling.</p>
            <DemoCta />
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="foot">
        <div className="foot-in">
          <div className="foot-about">
            <b>Dear Donor</b>
            <span>Every IRS-required donor letter from a small charity's messy files, each one a personal look back at that donor's year.</span>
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
