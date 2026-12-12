import { useEffect, useState } from 'react';
import type { DonorPage } from '../shared/types.ts';
import { dollars } from '../shared/ledger.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const longMonth = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

export function YearPage({ id }: { id: string }) {
  const [page, setPage] = useState<DonorPage | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch(`/api/pages?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((p: DonorPage) => {
        setPage(p);
        document.title = `Your ${p.year} with ${p.org.name}`;
      })
      .catch(() => setMissing(true));
  }, [id]);
  if (missing) return <div className="yp"><div className="yp-in"><h1>This page isn't here.</h1><p className="muted">The link may be mistyped, or the charity may have taken it down.</p></div></div>;
  if (!page) return <div className="yp"><div className="yp-in"><p className="muted">Opening your year…</p></div></div>;
  const months = new Set(page.gifts.map((g) => Number(g.date.slice(5, 7)) - 1));
  const impactNum = page.impact?.match(/^[\d,]+/)?.[0];
  const impactRest = page.impact?.slice(impactNum?.length ?? 0).trim();
  return (
    <div className="yp">
      <div className="yp-top">
        <div className="yp-in">
          <div style={{ fontWeight: 700 }}>{page.org.name}</div>
          <h1>{page.greeting}, here is your {page.year} with us.</h1>
          <p style={{ margin: 0, fontSize: '1.05rem' }}>
            {page.monthly ? 'You gave month after month. ' : ''}
            {page.firstYear ? `${page.year} was your first year with us. ` : page.givingSince ? `You have been with us since ${page.givingSince}. ` : ''}
            {page.gifts.length} gift{page.gifts.length === 1 ? '' : 's'}, {dollars(page.totalCents, { round: true })} in all.
          </p>
          {impactNum ? (
            <>
              <div className="bigimpact num">{impactNum}</div>
              <div style={{ fontSize: '1.5rem', fontFamily: 'var(--display)', fontWeight: 800 }}>{impactRest}, made possible by you</div>
            </>
          ) : null}
        </div>
      </div>
      <div className="yp-body">
        <div className="yp-in">
          <div className="year-strip" aria-label="Months you gave">
            {MONTHS.map((m, i) => <div key={m} className={`mo ${months.has(i) ? 'on' : ''}`}>{m[0]}</div>)}
          </div>
          <p className="small faint">Each dark month is a month you gave.</p>
          <p className="note">{page.paragraph}</p>
          {page.tributes.map((t) => <p key={t} className="muted">Given {t.charAt(0).toLowerCase() + t.slice(1)}.</p>)}
          {page.goods.map((g) => <p key={g} className="muted">You also gave {g}.</p>)}
          {page.credits.map((c) => <p key={c} className="small muted">{c}</p>)}
          <h3 style={{ margin: '28px 0 8px' }}>Your gifts</h3>
          <div style={{ borderTop: '2px solid var(--ink)' }}>
            {page.gifts.map((g, i) => (
              <div key={i} className="row" style={{ justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--line)' }}>
                <span>{longMonth(g.date)}{g.program ? <span className="faint small"> · {g.program}</span> : null}</span>
                <span className="num">{dollars(g.cents)}</span>
              </div>
            ))}
          </div>
          {page.org.yearFacts && (
            <div style={{ marginTop: 32 }}>
              <h3>What we did together in {page.year}</h3>
              <p className="muted">{page.org.yearFacts}</p>
            </div>
          )}
          <p style={{ marginTop: 28, fontFamily: 'var(--serif)', fontSize: '1.15rem' }}>
            With thanks,<br /><i>{page.org.signer}</i><br /><span className="small faint">{page.org.signerTitle}, {page.org.name}</span>
          </p>
          {page.org.giveUrl && <a className="btn primary big" href={page.org.giveUrl} target="_blank" rel="noreferrer" style={{ marginTop: 18 }}>Give again in {page.year + 1}</a>}
          <p className="tiny faint" style={{ marginTop: 40 }}>Made with Dear Donor. This page shows first names and gifts only. Your tax receipt is the letter we mailed you.</p>
        </div>
      </div>
    </div>
  );
}
