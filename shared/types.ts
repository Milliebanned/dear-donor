// Shared shapes used by the browser and the functions.

export type TxnField =
  | 'date' | 'name' | 'amount' | 'email' | 'address' | 'type' | 'status'
  | 'item' | 'memo' | 'note' | 'ref' | 'fee' | 'net' | 'deposited'
  /** Some platforms (Givebutter, Stripe customer exports) split the name. */
  | 'firstName' | 'lastName' | 'company'
  /** Address split across columns; joined by code. */
  | 'city' | 'state' | 'zip';
export type ContactField = 'contactKey' | 'fullName' | 'email' | 'address' | 'phone';

/** How to read one file. Written by the AI from the first rows, applied by code. */
export interface FileMapping {
  role: 'transactions' | 'contacts' | 'other';
  /** Plain-English name of what the file is, e.g. "PayPal activity download". */
  source: string;
  /** Short label used on rows, e.g. "PayPal". */
  shortSource: string;
  headerRow: number;
  /** grouped = the donor's name sits on its own row above their lines (QuickBooks reports). */
  layout: 'table' | 'grouped';
  columns: Partial<Record<TxnField | ContactField, number>>;
  dateOrder: 'MDY' | 'DMY' | 'YMD';
  defaultYear: number;
  /** Rows whose first cell starts with one of these are subtotals or footers. */
  skipPrefixes: string[];
  /** What the AI noticed, shown to the person. One short sentence each. */
  notes: string[];
}

export interface RawFile {
  name: string;
  rows: string[][];
}

export interface Txn {
  id: string;
  file: string;
  source: string;
  row: number; // 1-based row number as the person sees it in the file
  date: string | null; // ISO yyyy-mm-dd
  name: string;
  email: string;
  address: string;
  amountCents: number | null;
  type: string;
  status: string;
  item: string;
  memo: string;
  note: string;
  ref: string;
  deposited: string;
}

export interface Contact {
  key: string;
  fullName: string;
  email: string;
  address: string;
}

export const CATEGORIES = {
  gift: 'Money given freely by a person, family, business or church',
  gift_with_benefit: 'Paid for a ticket, dinner or auction item: part gift',
  daf_grant: 'Grant from a donor-advised fund, recommended by a person',
  employer_match: "A company matching an employee's gift",
  grant: 'Grant from a foundation or government',
  in_kind: 'Donated goods, no cash amount',
  sale: 'Merchandise bought, not a gift',
  refund: 'Money paid back, or a reversed gift',
  not_received: 'Bounced, returned, denied or failed payment',
  transfer: 'Bank transfer, withdrawal, payout or fee',
} as const;
export type Category = keyof typeof CATEGORIES;

export interface SortItem {
  /** Signature shared by rows that look alike. */
  sig: string;
  text: string;
  rowIds: string[];
}

export interface SortResult {
  sig: string;
  choice: Category;
  probabilities: Partial<Record<Category, number>>;
  confidence: number;
}

/** Extra facts the AI read out of memos and notes. */
export interface RowDetails {
  sig: string;
  benefitDescription: string | null;
  benefitValueCents: number | null;
  onBehalfOf: string | null;
  tribute: string | null;
  program: string | null;
  inKindDescription: string | null;
}

export interface DonorRecord {
  id: string;
  name: string;
  sources: string[];
  emails: string[];
  addresses: string[];
  txnIds: string[];
}

export type MatchLevel = 'same_person' | 'same_household' | 'different';
export interface MatchResult {
  a: string;
  b: string;
  /** Code found both emails and both street addresses, and neither matches. */
  conflict?: boolean;
  choice: MatchLevel;
  probabilities: Partial<Record<MatchLevel, number>>;
  confidence: number;
}

export interface AiCall {
  step: string;
  provider: 'Anthropic' | 'TypeSafe' | 'Gemini';
  model: string;
  purpose: string;
  ms: number;
  inputTokens: number;
  outputTokens: number;
  cached: boolean;
}

export interface OrgSettings {
  name: string;
  address: string;
  ein: string;
  signer: string;
  signerTitle: string;
  /** e.g. 3 means "$1 provides 3 meals". 0 = no impact line. */
  impactPerDollar: number;
  impactUnit: string; // "meals"
  yearFacts: string; // what the charity did this year, in the treasurer's words
  giveUrl: string;
  year: number;
}

/** A published "your year with us" page: first names and gifts only. */
export interface DonorPage {
  greeting: string; // "Robert and Linda"
  org: { name: string; signer: string; signerTitle: string; giveUrl: string; impactUnit: string; yearFacts: string };
  year: number;
  totalCents: number;
  gifts: { date: string; cents: number; program: string | null }[];
  impact: string | null;
  givingSince: number | null;
  firstYear: boolean;
  monthly: boolean;
  programs: string[];
  tributes: string[];
  paragraph: string;
  goods: string[];
  credits: string[];
}
