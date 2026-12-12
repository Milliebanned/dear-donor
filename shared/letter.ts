// The legal half of every letter, written by code from the ledger.
// The AI writes only the personal paragraph and the greeting.
import type { DonorYear } from './ledger.ts';
import { dollars } from './ledger.ts';
import type { OrgSettings } from './types.ts';

export const longDate = (iso: string) =>
  iso
    ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : 'date not recorded';

export interface LetterRow {
  date: string;
  how: string;
  amount: string;
  deductible: string;
  note: string;
}

export interface LegalPart {
  title: string;
  rows: LetterRow[];
  total: string;
  totalDeductible: string;
  statements: string[];
  credits: string[];
  missing: string[]; // things the treasurer still has to fill in
}

export function legalPart(d: DonorYear, org: OrgSettings): LegalPart {
  const cash = d.gifts.filter((g) => g.category !== 'in_kind');
  const goods = d.gifts.filter((g) => g.category === 'in_kind');
  const benefits = cash.filter((g) => g.category === 'gift_with_benefit');
  const missing: string[] = [];
  const rows: LetterRow[] = cash.map((g) => ({
    date: longDate(g.date),
    how: g.how,
    amount: dollars(g.cents),
    deductible: g.deductibleCents === null ? 'value needed' : dollars(g.deductibleCents),
    note: [g.category === 'gift_with_benefit' ? g.benefitDescription ?? 'Event or auction' : '', g.tribute ?? '', g.program ? `For ${g.program}` : '']
      .filter(Boolean)
      .join(' · '),
  }));
  const statements: string[] = [];
  for (const g of benefits) {
    if (g.needsBenefitValue) {
      missing.push(`The value of what was received for the ${dollars(g.cents)} payment on ${longDate(g.date)}`);
      continue;
    }
    statements.push(
      `In exchange for your payment of ${dollars(g.cents)} on ${longDate(g.date)}, you received ${g.benefitDescription ?? 'goods or services'}, with an estimated fair market value of ${dollars(g.benefitValueCents)}. The amount of your contribution that is deductible for federal income tax purposes is limited to the excess of your payment over that value: ${dollars(g.deductibleCents)}.`,
    );
  }
  if (cash.length) {
    statements.push(
      benefits.length
        ? 'Other than as described above, no goods or services were provided in exchange for your contributions.'
        : 'No goods or services were provided in exchange for your contributions.',
    );
  }
  for (const g of goods) {
    statements.push(
      `On ${longDate(g.date)} we gratefully received: ${g.inKindDescription}. As the charity, we describe donated goods but do not value them; please keep your own record of their value for your tax return.`,
    );
  }
  const credits = d.credits.map((c) =>
    c.kind === 'daf_grant'
      ? `Your recommended grant of ${dollars(c.cents)} from ${c.from} arrived on ${longDate(c.date)}. Because it came from a donor-advised fund, ${c.from} receives the tax acknowledgment for it, so it is not included in the receipt above.`
      : `${c.from} matched your gift with ${dollars(c.cents)} on ${longDate(c.date)}. The matching gift is acknowledged to ${c.from}, so it is not included in the receipt above.`,
  );
  const tax = `${org.name} is a tax-exempt organization under section 501(c)(3) of the Internal Revenue Code${org.ein ? `, EIN ${org.ein}` : ''}. Please keep this letter for your tax records.`;
  if (cash.length || goods.length) statements.push(tax);
  return {
    title: `Your ${org.year} giving to ${org.name}`,
    rows,
    total: dollars(cash.reduce((s, g) => s + (g.cents ?? 0), 0)),
    totalDeductible: cash.some((g) => g.deductibleCents === null) ? 'pending' : dollars(cash.reduce((s, g) => s + (g.deductibleCents ?? 0), 0)),
    statements,
    credits,
    missing,
  };
}

/** Facts the AI may use for the personal paragraph. Nothing else is sent. */
export function letterFacts(d: DonorYear, org: OrgSettings) {
  const months = [...new Set(d.gifts.map((g) => Number(g.date.slice(5, 7))))].sort((a, b) => a - b);
  const monthName = (m: number) => new Date(Date.UTC(2026, m - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  const cashCents = d.gifts.filter((g) => g.category !== 'in_kind').reduce((s, g) => s + (g.cents ?? 0), 0);
  // Impact counts only the gift part of a ticket or auction payment.
  const giftCents = d.gifts.filter((g) => g.category !== 'in_kind').reduce((s, g) => s + (g.deductibleCents ?? g.cents ?? 0), 0);
  return {
    namesAsWritten: d.names,
    peopleGroups: d.people,
    giftCount: d.gifts.length,
    monthsGiven: months.map(monthName),
    total: dollars(cashCents, { round: true }),
    impact: org.impactPerDollar > 0 && giftCents > 0 ? `${Math.round((giftCents / 100) * org.impactPerDollar).toLocaleString('en-US')} ${org.impactUnit}` : null,
    givingSince: d.firstYear < org.year ? d.firstYear : null,
    firstGiftThisYear: d.firstYear === org.year && d.lastYear.length === 0,
    gaveLastYear: d.lastYear.length > 0,
    monthlyGiver: months.length >= 4,
    programs: [...new Set(d.gifts.map((g) => g.program).filter(Boolean))],
    tributes: [...new Set(d.gifts.map((g) => g.tribute).filter(Boolean))],
    donatedGoods: d.gifts.filter((g) => g.category === 'in_kind').map((g) => g.inKindDescription),
    attendedEvent: d.gifts.some((g) => g.category === 'gift_with_benefit'),
    givenForSomeoneElse: d.gifts.filter((g) => g.onBehalfOf && (g.category === 'daf_grant' || g.category === 'employer_match')).map((g) => `${g.category === 'daf_grant' ? 'grant recommended by' : 'matching the gift of'} ${g.onBehalfOf}`),
    fundOrEmployerCredit: d.credits.map((c) => `${c.kind === 'daf_grant' ? 'grant recommended through' : 'matched by'} ${c.from}`),
    organizationYear: org.yearFacts,
  };
}
export type LetterFacts = ReturnType<typeof letterFacts>;
