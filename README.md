# Dear Donor

**Every donor's year-end tax letter, and their year with you, from the spreadsheets a small charity already has.**

Live: **https://dear-donor.netlify.app** · Built for [Netlify Unwrapped](https://www.netlify.com/unwrapped/), week 2 (work tools / year in review), on **Netlify AI Gateway**.

A US donor can't deduct any single gift of $250 or more without a written acknowledgment from the charity ([IRS](https://www.irs.gov/charities-non-profits/charitable-organizations/charitable-contributions-written-acknowledgments)). Big charities have donor software for this. Small ones (most US nonprofits have budgets under $50,000) have a volunteer treasurer, a QuickBooks report with no addresses, a PayPal export, and a check log someone typed in Excel. QuickBooks Online has no year-end giving statement, so every January the treasurer stitches them together by hand.

Dear Donor takes those files as they are and gives back every letter, ready to print or mail-merge, plus a page for each donor showing their year.

## Try it in 60 seconds

1. Open https://dear-donor.netlify.app and press **Try it with a sample food pantry**. The sample is four messy files from a fictional pantry: a QuickBooks "Sales by Customer Detail" report (names on their own rows, subtotals), the QuickBooks contact list, a PayPal activity export (fees, refunds, bank withdrawals, T-shirt sales, a denied payment) and a volunteer's check log in Excel (a bounced check, a gift in memory of someone, donated turkeys, cash from a jar).
2. In about ten seconds it has read, sorted and matched 143 rows into 49 donors. Click **Read the files**, **Sort every row** and **Match donors** to see each decision and how sure the AI was.
3. **Needs you** shows the one thing the AI wasn't sure about. Press **Write 49 letters**.
4. Open a letter: *Robert and Linda Smith* (joined from "Robert Smith" in QuickBooks, "Bob Smith" and "Linda Smith" in PayPal), or *Dr. Anita Okafor-Reyes* (a gala ticket: the letter states the dinner's value and the deductible part, as the IRS requires).
5. **Print & send**: publish the donor pages, then print (each letter now has a QR code to the donor's year page), or download the mail-merge file and the list of lapsed donors.
6. **AI calls** lists every call: provider, model, purpose, time, tokens.

To try your own files, press **Use my own files** on the home page.

## How it uses Netlify AI Gateway

Two providers through one gateway, each doing what it is best at, with no API keys in the code (Netlify injects `ANTHROPIC_*` and `TYPESAFE_*` into each function).

| Step | Who | What |
|---|---|---|
| Read | **Claude Haiku 5.5** (Anthropic) | Sees the first 16 rows of a file and returns a column map as structured JSON: QuickBooks' grouped layout, Gross not Net, the header row of a hand-made sheet. Code then reads every row the same way. |
| Sort | **Jev** (TypeSafe) | One Choice question per kind of row: gift, ticket or auction, donor-advised fund grant, employer match, grant, donated goods, sale, refund, bounced, transfer. Returns a probability for every option. Names are never sent. |
| | Claude Haiku 5.5 | Reads memos for what a letter needs: "dinner value $55 each", "In memory of Ruth Alvarez", "recommended by Priya Raman". |
| Match | Jev | One Choice per candidate pair: same person, same household, or different. Code proposes the pairs (shared name word, email or address) and adds what it can check for sure (emails match? addresses? a Jr. suffix?). |
| Count | **Code** | Every total, the $250 rule, ticket disclosures, refunds, lapsed donors. No AI touches a number. |
| Write | Claude Haiku 5.5 | One greeting and personal paragraph per donor, from a JSON of counted facts only. |
| Check | Jev | One yes/no question per paragraph: does it invent a detail the facts don't contain? Flagged letters are shown to the treasurer with a one-click rewrite. |

Code acts on answers of 70% or more and sends the rest to the treasurer. A sure "same person" is still held back when both the emails and the street addresses differ (two different Maria Garcias).

The legal half of each letter is written by code ([`shared/letter.ts`](shared/letter.ts)), following [IRS Publication 1771](https://www.irs.gov/pub/irs-pdf/p1771.pdf):

- an acknowledgment for any **single** gift of $250 or more (gifts are not added together);
- for a part-gift payment over $75 (dinner, auction), the value received and the deductible amount;
- donated goods described, not valued;
- a donor-advised fund grant acknowledged to the fund and credited to the person who recommended it;
- an employer match acknowledged to the employer;
- refunds cancel the gift they reverse.

## Privacy and cost

- Files are parsed in the browser. Only what each step needs is sent: the first rows of a file; the type, memo and amount of each kind of row (no names); the two records being compared; a donor's counted facts.
- The AI Gateway does not store prompts or outputs. The server keeps nothing except donor pages the treasurer chooses to publish (first names and gifts only, no surname, address or email) and AI answers for the built-in sample.
- A fresh run of the sample is about 33 AI calls and costs about three cents. Repeat runs of the sample are served from a cache in Netlify Blobs. Daily limits per visitor and per site protect the credits.

## Run it

```bash
npm install
npm test                  # parsing, IRS rules, matching
npx netlify dev           # AI calls need a deployed site on the Free plan
node scripts/make-sample.mjs   # regenerate the sample files
```

Code map: [`shared/`](shared) is pure logic used by the browser and the functions (parse, match, ledger, letter); [`netlify/functions/`](netlify/functions) holds the AI steps (`read`, `sort`, `match`, `write`) and the donor pages; [`src/`](src) is the React app.

Dear Donor is not tax advice. The treasurer reviews every letter before it goes out. All names in the sample are fictional.

MIT licence.
