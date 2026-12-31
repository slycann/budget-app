// Row shapes for the Supabase tables (see supabase/migrations).
// Dates are 'YYYY-MM-DD' strings; money is integer cents.

export type ISODate = string;

export type EntryStatus = 'spent' | 'planned';
export type CategorySource = 'manual' | 'rule' | 'keyword' | 'ai';

export interface Household {
  id: string;
  name: string;
  timezone: string;
  created_at: string;
}

export interface Member {
  household_id: string;
  user_id: string;
  display_name: string;
  role: 'owner' | 'member';
  joined_at: string;
}

export interface BudgetPeriod {
  id: string;
  household_id: string;
  start_date: ISODate;
  end_date: ISODate;
  amount_cents: number;
}

export interface Category {
  id: string;
  household_id: string;
  name: string;
  color: string | null;
  icon: string | null;
  archived: boolean;
}

/** What the categorize Edge Function returns: the entry it filled in and the rule it learned, if any. */
export interface AiCategorizeResult {
  entry: Entry | null;
  rule: CategoryRule | null;
}

/** A learned phrase → category mapping ("olive garden" → Dining Out). */
export interface CategoryRule {
  household_id: string;
  /** Normalized with normalizeNote(), e.g. 'olive garden'. */
  keyword: string;
  category_id: string;
  /** 'manual' = someone confirmed it; 'ai' = learned from the AI step. */
  source: 'manual' | 'ai';
  hits: number;
  updated_at: string;
}

export interface Entry {
  id: string;
  household_id: string;
  status: EntryStatus;
  amount_cents: number;
  planned_amount_cents: number | null;
  note: string;
  date: ISODate;
  category_id: string | null;
  category_source: CategorySource | null;
  /** Labels (see labels.ts). They don't change the budget math or the category. */
  is_gift: boolean;
  is_travel: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/** Fields the user fills in when adding an entry. */
export interface NewEntry {
  status: EntryStatus;
  amount_cents: number;
  note: string;
  date: ISODate;
  category_id: string | null;
  category_source: CategorySource | null;
  is_gift: boolean;
  is_travel: boolean;
}

export type EntryPatch = Partial<
  Pick<Entry, 'amount_cents' | 'planned_amount_cents' | 'note' | 'date' | 'status' | 'category_id' | 'category_source' | 'is_gift' | 'is_travel'>
>;
