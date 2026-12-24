// Expenses page (docs/expenses-plan.md). This repo is public: no price, tax rate, account id or private name belongs
// in code or tests. They live in the database and in Vercel env vars.

/** A calendar month, "YYYY-MM". */
export type ExpenseMonth = string;

export type ExpenseGroup = { id: string; label: string; sort: number };

export type ExpenseCycle = "monthly" | "yearly";

export type ExpenseFixedCost = {
  id: string;
  /** Shared by every row of one cost: a price change adds a row. Two of them can never cover the same month. */
  series_id: string;
  name: string;
  group_id: string;
  /** null = the price isn't known. It shows as Unavailable, never as $0. */
  amount_cents: number | null;
  cycle: ExpenseCycle;
  /** Always the first day of a month. */
  starts_on: string;
  /** Always the last day of a month; null = still running. */
  ends_on: string | null;
  /** What it's for, in the accountant's spreadsheet; "" = not said. */
  purpose: string;
  /** The amount was not taken from a bill. The spreadsheet says so. */
  is_estimate: boolean;
};

export type ExpenseSource = {
  provider: string;
  label: string;
  /** What it's for, in the accountant's spreadsheet; "" = not said. */
  purpose: string;
  /** Project or repo name -> group id. For OpenAI, the project's id: its costs come with no names. */
  group_map: Record<string, string>;
  default_group: string;
  /** Hundredths of a percent; may be fractional. */
  tax_bps: number;
  /** Tax only these services; null = tax everything. */
  taxed_services: string[] | null;
  /** First day of the first month to read. */
  tracked_from: string;
  /** null = never tried, or a re-read was asked for: every open month is due. */
  last_attempt_at: string | null;
  last_ok_at: string | null;
  last_error: string | null;
};

export type ExpenseActual = {
  provider: string;
  /** First day of the month. */
  month: string;
  group_id: string;
  amount_cents: number;
  is_final: boolean;
  fetched_at: string;
};

/** One charge, or a sum of them, in US dollars after credits and before any tax we add. */
export type ProviderCharge = { key: string | null; service: string | null; amount: number };

export type ExpenseReader = {
  /** False when a setting or key is missing here (a dev machine, or before the key is added). Not an error. */
  isConfigured: () => boolean;
  /** Everything charged in the month up to `now`. Throws if it can't be sure; never returns a guess. */
  read: (month: ExpenseMonth, now: Date) => Promise<ProviderCharge[]>;
};
