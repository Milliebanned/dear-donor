// Step 3, Match: is "Bob Smith" in PayPal the same donor as "Robert Smith"
// in QuickBooks? Code proposes the pairs; Jev judges each one and says how
// sure it is. Sure answers are applied, unsure ones go to the treasurer.
import type { Config } from '@netlify/functions';
import { choice } from '@typesafe-ai/sdk';
import { chunk, jev } from './lib/ai.ts';
import { aiEndpoint } from './lib/guard.ts';
import type { MatchLevel, MatchResult } from '../../shared/types.ts';

interface Body {
  sample?: boolean;
  pairs: { a: string; b: string; aText: string; bText: string; evidence?: string }[];
}

const LEVELS: Record<MatchLevel, string> = {
  same_person: 'Same donor, written differently (nickname, initials, maiden name, joint gift)',
  same_household: 'Different people sharing a home, such as spouses',
  different: 'Different donors, or not enough to link them',
};

export default aiEndpoint<Body>('match', async (body, calls) => {
  const pairs = body.pairs.slice(0, 400);
  const groups = chunk(pairs, 40);
  const results: MatchResult[] = [];
  await Promise.all(
    groups.map(async (g, gi) => {
      const res = await jev({
        step: 'Match',
        purpose: `Judge ${g.length} possible duplicate donors (batch ${gi + 1} of ${groups.length})`,
        calls,
        request: {
          state: "Donor records from a small US charity's files. The same donor is often written differently in each file. Emails and street addresses are the strongest evidence. A shared name alone is not enough: two people can share a common name. When both emails and addresses are known and differ, they are usually different donors. A record naming two people ('Smith, Robert & Linda') is the same household as each of them. An initial with an uncommon surname ('Okafor A.' and 'Anita Okafor-Reyes') is usually the same person.",
          questions: Object.fromEntries(
            g.map((p, i) => [`p${i}`, choice(`Are these two records the same donor?\n\nRECORD A\n${p.aText}\n\nRECORD B\n${p.bText}\n\nChecked by code: ${p.evidence ?? 'nothing'}`, LEVELS)]),
          ),
        },
      });
      g.forEach((p, i) => {
        const a = res.answers[`p${i}`];
        results.push({ a: p.a, b: p.b, choice: a.choice as MatchLevel, probabilities: a.probabilities, confidence: a.confidence });
      });
    }),
  );
  return { results };
});

export const config: Config = { path: '/api/match' };
