// Step 2, Sort: what is each row? Jev picks one category per kind of row and
// says how sure it is. Claude then reads the memos for details a letter
// needs: what a ticket was worth, who a fund grant was for, tributes.
import type { Config } from '@netlify/functions';
import { choice } from '@typesafe-ai/sdk';
import { chunk, claudeJson, jev } from './lib/ai.ts';
import { aiEndpoint } from './lib/guard.ts';
import { CATEGORIES } from '../../shared/types.ts';
import type { Category, RowDetails, SortResult } from '../../shared/types.ts';

interface Body {
  sample?: boolean;
  items: { sig: string; text: string }[];
}

const detailSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['rows'],
  properties: {
    rows: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['i', 'benefitDescription', 'benefitValue', 'onBehalfOf', 'tribute', 'program', 'inKindDescription'],
        properties: {
          i: { type: 'integer' },
          benefitDescription: { type: ['string', 'null'] },
          benefitValue: { type: ['number', 'null'] },
          onBehalfOf: { type: ['string', 'null'] },
          tribute: { type: ['string', 'null'] },
          program: { type: ['string', 'null'] },
          inKindDescription: { type: ['string', 'null'] },
        },
      },
    },
  },
};

const DETAIL_SYSTEM = `You read the memo and note text of donation records for a small US charity. For each numbered row, pull out only what the text states. Use null when the text does not say it. Never guess a value.
- benefitDescription: for an event ticket or auction purchase, what the payer received, in a few words a donor would recognise (e.g. "Harvest Supper dinner for two").
- benefitValue: the total dollar value of what they received, only if the text states it (e.g. "2 tickets, dinner value $55 each" -> 110; "(value $450)" -> 450).
- onBehalfOf: for a donor-advised fund grant or an employer matching gift, the person it was recommended by or matches (e.g. "Priya Raman").
- tribute: "In memory of ..." or "In honor of ...", as written.
- program: a program or appeal the gift was for, in lower case (e.g. "summer lunch program", "backpack drive"). Not for generic words like "donation" or "year-end".
- inKindDescription: for donated goods, what was given (e.g. "40 frozen turkeys for Thanksgiving boxes").`;

export default aiEndpoint<Body>('sort', async (body, calls) => {
  const items = body.items.slice(0, 600);
  const criteria = Object.fromEntries(Object.entries(CATEGORIES)) as Record<Category, string>;

  // One Jev request per 60 kinds of row, all in parallel; each row is its own question.
  const groups = chunk(items, 60);
  const answers = await Promise.all(
    groups.map((g, gi) =>
      jev({
        step: 'Sort',
        purpose: `Decide what ${g.length} kinds of row are (batch ${gi + 1} of ${groups.length})`,
        calls,
        request: {
          state: "Rows exported from a small US charity's QuickBooks, PayPal and check log. Each question describes one kind of row.",
          questions: Object.fromEntries(g.map((it, i) => [`r${i}`, choice(`What is this row? ${it.text}`, criteria)])),
        },
      }).then((res) => ({ g, res })),
    ),
  );
  const results: SortResult[] = [];
  for (const { g, res } of answers) {
    g.forEach((it, i) => {
      const a = res.answers[`r${i}`];
      results.push({ sig: it.sig, choice: a.choice as Category, probabilities: a.probabilities, confidence: a.confidence });
    });
  }

  // Details only for rows that might be gifts and carry some text.
  const giftish = new Set<Category>(['gift', 'gift_with_benefit', 'daf_grant', 'employer_match', 'grant', 'in_kind']);
  const withText = items.filter((it, i) => giftish.has(results[i].choice) && /(Memo|Note|Item\/product): /.test(it.text));
  const details: RowDetails[] = [];
  await Promise.all(
    chunk(withText, 40).map(async (g) => {
      const out = await claudeJson<{ rows: { i: number; benefitDescription: string | null; benefitValue: number | null; onBehalfOf: string | null; tribute: string | null; program: string | null; inKindDescription: string | null }[] }>({
        step: 'Sort',
        purpose: `Read the memos of ${g.length} kinds of gift`,
        system: DETAIL_SYSTEM,
        user: g.map((it, i) => `${i}. ${it.text}`).join('\n'),
        schema: detailSchema,
        maxTokens: 4000,
        calls,
      });
      for (const r of out.rows) {
        const it = g[r.i];
        if (!it) continue;
        details.push({
          sig: it.sig,
          benefitDescription: r.benefitDescription,
          benefitValueCents: r.benefitValue === null ? null : Math.round(r.benefitValue * 100),
          onBehalfOf: r.onBehalfOf,
          tribute: r.tribute,
          program: r.program,
          inKindDescription: r.inKindDescription,
        });
      }
    }),
  );
  return { results, details };
});

export const config: Config = { path: '/api/sort' };
