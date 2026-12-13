import type { DonorYear } from '../shared/ledger.ts';
import { legalPart, longDate } from '../shared/letter.ts';
import type { OrgSettings } from '../shared/types.ts';
import type { Written } from './lib/pipeline.ts';

export interface LetterProps {
  d: DonorYear;
  w: Written | undefined;
  paragraph: string;
  org: OrgSettings;
  qr?: string; // data URL
  pageUrl?: string;
  editing?: boolean;
  onEdit?: (text: string) => void;
}

export function addressBlock(d: DonorYear, w: Written | undefined) {
  return [w?.addressee ?? d.names[0], d.address.replace(/,\s*/, '\n')].filter(Boolean).join('\n');
}

export function LetterDoc({ d, w, paragraph, org, qr, pageUrl, editing, onEdit }: LetterProps) {
  const legal = legalPart(d, org);
  const today = longDate(new Date().toISOString().slice(0, 10));
  return (
    <article className="letter-doc">
      {d.required && legal.missing.length === 0 && <div className="irs no-print" aria-label="Includes the wording IRS Publication 1771 requires">IRS<br />WORDING</div>}
      <header className="lh">
        <div>
          <div className="org">{org.name}</div>
          <div className="orgaddr">{org.address}</div>
        </div>
        <div className="orgaddr" style={{ textAlign: 'right' }}>
          {today}
          {org.ein ? <div>EIN {org.ein}</div> : null}
        </div>
      </header>
      <div className="to">{addressBlock(d, w)}</div>
      <p>{w?.salutation ?? `Dear ${d.names[0]},`}</p>
      {editing ? (
        <textarea className="edit-para" value={paragraph} onChange={(e) => onEdit?.(e.target.value)} />
      ) : (
        <p><span className="ai-mark">{paragraph}</span></p>
      )}
      {legal.credits.map((c) => (
        <p key={c} className="legal">{c}</p>
      ))}
      {legal.rows.length > 0 && (
        <>
          <h4>{legal.title}</h4>
          {legal.missing.map((m) => (
            <div key={m} className="missing no-print">Still needed before this letter can go out: {m}.</div>
          ))}
          <div className="tw"><table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Received by</th>
                <th>Note</th>
                <th className="r">Amount</th>
                <th className="r">Deductible</th>
              </tr>
            </thead>
            <tbody>
              {legal.rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.date}</td>
                  <td>{r.how}</td>
                  <td>{r.note}</td>
                  <td className="r num">{r.amount}</td>
                  <td className="r num">{r.deductible}</td>
                </tr>
              ))}
              <tr className="tot">
                <td colSpan={3}>Total for {org.year}</td>
                <td className="r num">{legal.total}</td>
                <td className="r num">{legal.totalDeductible}</td>
              </tr>
            </tbody>
          </table></div>
        </>
      )}
      {legal.statements.map((s) => (
        <p key={s} className="legal">{s}</p>
      ))}
      <div className="sig">
        With thanks,
        <div style={{ fontStyle: 'italic', fontSize: '1.3rem', margin: '6px 0 0' }}>{org.signer}</div>
        <div className="orgaddr">{org.signerTitle}, {org.name}</div>
      </div>
      {qr && pageUrl && (
        <div className="qr">
          <img src={qr} alt="QR code to your year with us" />
          <div>
            <b>See your {org.year} with us.</b> Scan the code or visit
            <div style={{ wordBreak: 'break-all' }}>{pageUrl}</div>
          </div>
        </div>
      )}
    </article>
  );
}
