// Step 5, Write: Claude writes the greeting and one personal paragraph per
// donor, from facts code counted. Jev then checks every paragraph against
// its facts; a paragraph that seems to add a fact is shown to the treasurer
// with a one-click rewrite. The legal part of the letter is never
// written by AI.
import type { Config } from '@netlify/functions';
import { noul } from '@typesafe-ai/sdk';
import { claudeJson, jev } from './lib/ai.ts';
import { aiEndpoint } from './lib/guard.ts';
import type { AiCall } from '../../shared/types.ts';

interface DonorIn {
  id: string;
  facts: Record<string, unknown>;
}
interface Body {
  sample?: boolean;
  orgName: string;
  signer: string;
  donors: DonorIn[];
  /** The flagged paragraph, when asking for a rewrite of one donor. */
  redo?: string;
}
interface Written {
  id: string;
  addressee: string;
  salutation: string;
  paragraph: string;
  isOrganization: boolean;
}

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['letters'],
  properties: {
    letters: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'addressee', 'salutation', 'paragraph', 'isOrganization'],
        properties: {
          id: { type: 'string' },
          addressee: { type: 'string' },
          salutation: { type: 'string' },
          paragraph: { type: 'string' },
          isOrganization: { type: 'boolean' },
        },
      },
    },
  },
};

const system = (org: string, signer: string) => `You write the personal opening of year-end thank-you letters for ${org}, a small charity. ${signer} signs them. A separate, fixed section below your words lists every gift and the tax wording, so you never mention taxes, receipts or deductions.

For each donor you get only facts counted from the charity's records. Write:
- addressee: the name for the envelope. Use the fullest, most formal version among namesAsWritten (prefer "Robert" to "Bob"; drop initials-only versions). For several people in peopleGroups, join them: "Robert and Linda Smith". For an organization, its name.
- salutation: "Dear Robert and Linda," style, first names only; "Dear friends at Grace Fellowship Church," for a congregation or group; "Dear Brightline Software team," style for a company.
- paragraph: 2 or 3 sentences, 40 to 75 words, warm and plain, in the first person plural ("we"). Make it specific to this donor using only the facts: the months they gave, giving every month, the programs they named, a tribute, the year they started, a first gift this year, an event they came to, goods they gave, the impact number. You may use organizationYear for one concrete thing their giving made possible. Never add a number, date, name, program or event that is not in the facts. Mention the total at most once and only as given.
- Do not start with "On behalf of", "Thank you for your generous", "We are so grateful", "Your generosity" or "Your first gift". Begin each donor's paragraph differently from the others in this batch. No exclamation marks. No clichés like "make a difference" or "means the world".
- givenForSomeoneElse means a fund or company gave on a person's behalf: name that person warmly. fundOrEmployerCredit means this donor recommended a fund grant or had a gift matched: thank them for it.
- isOrganization: true for a business, congregation, foundation, fund sponsor or other group.`;

function fallback(f: Record<string, unknown>, org: string): string {
  const months = (f.monthsGiven as string[]) ?? [];
  const when = months.length >= 4 ? 'all through the year' : months.length ? `in ${months.join(' and ')}` : 'this year';
  return `We wanted to write and say thank you for standing with ${org} ${when}. Every gift is counted below, and each one went straight to the work.`;
}

async function check(batch: Written[], facts: Map<string, Record<string, unknown>>, calls: AiCall[], round: number) {
  const res = await jev({
    step: 'Write',
    purpose: `Check ${batch.length} paragraphs against their facts${round ? ' (after rewrite)' : ''}`,
    calls,
    request: {
      state: 'Each question holds the facts about one donor and a paragraph written for them. The paragraph must not state anything the facts do not support.',
      questions: Object.fromEntries(
        batch.map((w, i) => [
          `c${i}`,
          noul(`FACTS\n${JSON.stringify(facts.get(w.id))}\n\nPARAGRAPH\n${w.paragraph}\n\nDoes the paragraph state a number, date, name, program, event or other fact that is not in the facts?`, {
            true: 'It states at least one specific number, month, name, program or event that the facts do not contain, or gets one wrong.',
            false: 'Every specific detail can be found in the facts. Warm wording, thanks and general statements are fine.',
          }),
        ]),
      ),
    },
  });
  return batch.map((_, i) => res.answers[`c${i}`].noul);
}

export default aiEndpoint<Body>('write', async (body, calls) => {
  const donors = body.donors.slice(0, 12);
  const facts = new Map(donors.map((d) => [d.id, d.facts]));
  const sys = system(body.orgName, body.signer);
  const extra = body.redo ? `\nThe previous paragraph for this donor was flagged for stating something not in the facts. Previous: "${body.redo}". Write a new one using only the facts.` : '';
  const first = await claudeJson<{ letters: Written[] }>({
    step: 'Write',
    purpose: body.redo ? 'Rewrite a flagged paragraph' : `Write greetings and paragraphs for ${donors.length} donors`,
    system: sys,
    user: JSON.stringify(donors.map((d) => ({ id: d.id, ...d.facts }))) + extra,
    schema,
    maxTokens: 8000,
    think: false,
    calls,
  });
  const byId = new Map(first.letters.map((l) => [l.id, l]));
  const written = donors.map(
    (d) =>
      byId.get(d.id) ?? {
        id: d.id,
        addressee: String((d.facts.namesAsWritten as string[])?.[0] ?? 'Friend'),
        salutation: 'Dear friend,',
        paragraph: fallback(d.facts, body.orgName),
        isOrganization: false,
      },
  );
  const scores = await check(written, facts, calls, body.redo ? 1 : 0);
  return { letters: written.map((w, i) => ({ ...w, check: { flagged: scores[i], rewritten: !!body.redo, fallback: false } })) };
});

export const config: Config = { path: '/api/write' };
