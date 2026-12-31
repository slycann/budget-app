# Shared Budget App — Build Plan

A web app a household (or any group) shares to track one budget per period (usually a calendar month). Everyone sees purchases and planned costs appear in real time, and purchases are categorized automatically from their notes.

---

## 1. Decisions in brief

| Topic | Decision |
|---|---|
| Frontend | React + TypeScript + Vite, Tailwind CSS, installable on phones as a PWA |
| Backend | **Supabase**: Postgres database, emailed-code sign-in (Face ID optional), realtime updates, and Edge Functions |
| Hosting | Vercel or Netlify for the frontend (free tier), Supabase free tier for the backend |
| Money | Stored as **integer cents**, never floats. One currency (USD) |
| Real-time | Supabase Realtime pushes row changes over a websocket. Each client recomputes the totals from its local list of entries |
| Sharing | A "household" owns the budget. Members join through an invite link. Postgres row-level security (RLS) keeps every household's data private |
| Categorization | Three layers: your household's learned rules, then a built-in keyword list, then an AI fallback (Claude) for anything unmatched |

**Why Supabase:** budgets are relational data (periods, entries, categories, members), and sums or per-category totals are one SQL query away. Realtime, auth and serverless functions come in the same free project, so there is no server to run. (Firebase would also work, but aggregations and access rules are clumsier there.)

---

## 2. Core concepts and the math

- **Household**: the group sharing a budget. A user can belong to more than one, but the UI shows one at a time.
- **Budget period**: a date range and an amount, e.g. Dec 1 – Dec 31, $2,000. Periods in a household can't overlap. A new month's period is created automatically from the previous month's amount.
- **Period cycle**: periods run monthly from a start day, the 1st (calendar months) unless the household picks another day up to the 28th, e.g. the 15th for Dec 15 – Jan 14. There's no setting column: the start day is read from the periods, since each new one starts the day after the previous one ends.
- **Entry**: one row per money item, in one of two states:
  - **spent**: a real purchase (amount, note, date, category, who added it)
  - **planned**: a cost you know is coming (amount, note, *expected* date). Also called a "hold".
- An entry belongs to whichever period contains its date. Back-dating a purchase moves it into the right month automatically.

For the period being viewed:

```
spent      = sum of 'spent'   entries dated in the period
held       = sum of 'planned' entries dated in the period
remaining  = budget − spent                ← "what's left right now"
available  = budget − spent − held         ← "what's left after known plans" (the second total)
daily pace = available ÷ days left in the period
```

Example: budget $2,000, spent $1,157.60, holds $230 → remaining **$842.40**, available **$612.40**. On Dec 7 (25 days left) that's about **$24.50/day**.

**Lifecycle of a planned cost:** create it with an expected date → it counts toward *held* → when it happens, tap **Mark spent**, which opens with the amount pre-filled and editable and today's date → it becomes a *spent* entry, and the original estimate is kept so you can compare planned vs. actual. If its date passes and it's still planned, it moves to an **"Did this happen?"** list (mark spent / move date / delete). It keeps counting as held until you resolve it.

---

## 3. Architecture

```
 Phone / laptop  (React PWA)
   │   supabase-js: login, reads/writes, realtime websocket
   ▼
 Supabase
   ├─ Auth ............ emailed code; the device stays signed in; passkeys optional
   ├─ Postgres ........ tables + RLS policies + a few RPC functions
   ├─ Realtime ........ broadcasts inserts/updates/deletes to household members
   └─ Edge Function ... "categorize"  ──►  Claude API (AI fallback only)
```

**Real-time flow:** User A adds "Trader Joe's $64.12". The client shows it at once (optimistic update) and inserts the row. Postgres commits it, Realtime sends the change to User B's open app, and B's list and totals update within about a second. With only a few hundred entries a month, recomputing the totals on the client is instant and avoids keeping server-side sums in sync.

---

## 4. Data model (Postgres)

One `entries` table holds both purchases and planned costs. "Mark spent" is then a single update rather than a move between tables, and listing, categorizing and realtime all work against one table.

```sql
create extension if not exists btree_gist;

create table households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  timezone   text not null default 'America/New_York',  -- defines "today"
  created_at timestamptz not null default now()
);

create table household_members (
  household_id uuid references households on delete cascade,
  user_id      uuid references auth.users on delete cascade,
  display_name text not null,
  role         text not null default 'member' check (role in ('owner','member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table invites (
  token        text primary key,               -- random, 128+ bits
  household_id uuid not null references households on delete cascade,
  created_by   uuid not null references auth.users,
  expires_at   timestamptz not null,           -- e.g. now() + 7 days
  used_by      uuid references auth.users,
  used_at      timestamptz
);

create table budget_periods (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  start_date   date not null,
  end_date     date not null,
  amount_cents bigint not null check (amount_cents >= 0),
  check (end_date >= start_date),
  -- no two periods in a household may overlap
  exclude using gist (household_id with =, daterange(start_date, end_date, '[]') with &&)
);

create table categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  name         text not null,
  color        text,
  icon         text,
  archived     boolean not null default false,
  unique (household_id, name)
);

create table entries (
  id                   uuid primary key default gen_random_uuid(),
  household_id         uuid not null references households on delete cascade,
  status               text not null check (status in ('spent','planned')),
  amount_cents         bigint not null check (amount_cents <> 0),  -- negative = refund
  planned_amount_cents bigint,          -- original estimate, kept after "Mark spent"
  note                 text not null,
  date                 date not null,   -- purchase date, or expected date if planned
  category_id          uuid references categories on delete set null,
  category_source      text check (category_source in ('manual','rule','keyword','ai')),
  is_gift              boolean not null default false,  -- labels; no effect on totals or category
  is_travel            boolean not null default false,
  created_by           uuid not null references auth.users,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index on entries (household_id, date);

create table category_rules (           -- learned "keyword → category" memory
  household_id uuid references households on delete cascade,
  keyword      text not null,           -- normalized, e.g. 'olive garden'
  category_id  uuid not null references categories on delete cascade,
  source       text not null check (source in ('manual','ai')),  -- manual beats ai
  hits         int not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (household_id, keyword)
);
```

**Security (RLS):** turn RLS on for every table. One helper function decides membership, and every policy uses it:

```sql
create function is_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members
                 where household_id = h and user_id = auth.uid());
$$;

create policy "members only" on entries for all
  using (is_member(household_id)) with check (is_member(household_id));
-- same pattern for budget_periods, categories, category_rules, households
```

**RPC functions** (`security definer`, called from the client) for actions RLS alone can't express:

| Function | What it does |
|---|---|
| `create_household(name, budget_cents)` | Creates the household, makes the caller its owner, seeds the default categories, and creates the current month's period |
| `create_invite(household_id)` | Owner only. Returns a token for a link like `/join/<token>` |
| `accept_invite(token)` | Checks expiry and use, then adds the caller as a member. Needed because a non-member can't insert into `household_members` under RLS |
| `ensure_current_period(household_id)` | If no period covers "today" in the household's timezone, creates one copying the latest period's amount and following its cycle. Safe to call on every app open: the overlap constraint stops duplicates when two people open the app at the same moment |
| `set_period_start_day(household_id, day)` | Any member. Changes the start day (1–28) from today: if the new cycle's period containing today started after the current one did, the current one closes the day before and that period starts; otherwise the current one ends where the new cycle's period ends. No period runs longer than a month. A period already set up after the current one is rebuilt on the new cycle, keeping its budget |

**Realtime setup:** `alter publication supabase_realtime add table entries, budget_periods, categories;` then subscribe with a `household_id=eq.<id>` filter. A gotcha to check in the Supabase docs when you get there: delete events can't be filtered and arrive carrying only the row's `id`. That's fine; just remove that id from the local list if it's there.

**Default categories:** Groceries, Dining Out, Coffee, Transportation, Gas, Shopping, Entertainment, Subscriptions, Bills & Utilities, Health, Personal Care, Household, Gifts, Travel, Other.

---

## 5. Auto-categorization

Runs in order and stops at the first match:

1. **Household rules** (`category_rules`): normalize the note (lowercase, strip punctuation, digits and "$" amounts), then find rule keywords contained in it as whole words. The longest keyword wins; ties go to the one with more hits. Manual rules beat AI-learned ones.
2. **Built-in keyword list**: a JSON file shipped with the app, about 200–300 entries. Merchants (`costco`, `trader joes`, `starbucks`, `chipotle`, `doordash`, `uber`, `shell`, `netflix`, `cvs`…) and plain words (`groceries`, `dinner`, `lunch`, `coffee`, `gas`, `parking`, `rent`, `movie`, `gift`, `haircut`, `flight`, `hotel`…).
3. **AI fallback**: if nothing matched, the entry saves right away with no category, and the client calls the `categorize` Edge Function. The function asks Claude to choose from the household's category names and updates the row, and Realtime pushes the new category to everyone. It also returns a short keyword (e.g. "olive garden"), saved as an `ai` rule so the same merchant is free and instant next time.

Steps 1–2 run locally on every keystroke, so a category chip ("→ Groceries") appears while you type. Step 3 runs only after saving, so adding a purchase never waits on the network.

**Learning from corrections:** when someone taps the chip and changes the category, show a small prompt: *"Always use Dining Out for: [olive garden ✎]"*. The phrase is pre-filled and editable, and confirming saves a `manual` rule. A Settings page lists all rules for editing and deletion. Letting the user confirm the phrase avoids silently learning bad rules.

**Edge Function sketch** (Supabase Edge Functions run Deno; the API key is stored as a function secret and never reaches the browser):

```ts
// supabase/functions/categorize/index.ts
import Anthropic from "npm:@anthropic-ai/sdk";
import { z } from "npm:zod";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk/helpers/zod";

const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY

// …inside the handler: verify the caller's JWT, load the entry + the household's category names…
const Result = z.object({
  category: z.enum(categoryNames as [string, ...string[]]), // can only answer with your categories
  keyword: z.string(), // short merchant/keyword phrase worth remembering
});

const res = await anthropic.messages.parse({
  model: "claude-haiku-5-5",
  max_tokens: 1024,
  output_config: { effort: "low", format: zodOutputFormat(Result) },
  system:
    'You categorize household purchases. Choose the single best category from the allowed list; use "Other" if nothing fits. ' +
    "keyword = the shortest merchant or item phrase from the note that identifies it.",
  messages: [{ role: "user", content: `Purchase note: ${note}` }],
});

if (res.stop_reason === "refusal" || !res.parsed_output) {
  // leave it uncategorized; the user can pick one
}
// else: update entries.category_id (category_source = 'ai'), and upsert an 'ai' rule
// only if the keyword actually appears in the normalized note
```

Notes on the AI step:
- **Model:** Claude Haiku 5.5 at low effort ($0.10 / $0.50 per million tokens). Only notes your rules and keywords miss reach the AI, and every answer becomes a rule, so call volume drops over time: expect pennies a year. Switching to Claude Opus 5.5 is a one-line change if accuracy disappoints.
- **Refusals:** Claude can in principle decline a request (`stop_reason: "refusal"`). That's very unlikely for purchase notes; the sketch leaves such an entry uncategorized for someone to pick.
- **Guards:** only household members may call the function, notes are capped at about 200 characters, and each household gets a daily call cap.
- **Privacy:** notes that miss the local matching are sent to Anthropic's API. Mention this to the people you share the app with.

---

## 6. Screens

**Dashboard** (the main screen, designed for phones first):

```
┌──────────────────────────────────────┐
│ December 2026            ◀  ▶    ⚙   │
│                                      │
│ Available after holds      $612.40   │
│ Remaining (spent only)     $842.40   │
│ ██████████████▒▒▒░░░░░░░░░░░░░░░░░   │
│ spent $1,157.60 · held $230.00       │
│ ≈ $24.50/day for 25 days             │
├──────────────────────────────────────┤
│ [$ 0.00 ] [ note…              ] [+] │
│  ○ Spent  ○ Planned   → Coffee ▾     │
├──────────────────────────────────────┤
│ Planned · $230.00                    │
│  Dec 14  Dinner w/ Sam & Jo  $120 [✓]│
│  Dec 20  Concert tickets     $110 [✓]│
├──────────────────────────────────────┤
│ Recent                               │
│  Dec 6  Trader Joe's  Groceries $64  A│
│  Dec 6  Latte         Coffee   $5.75 J│
└──────────────────────────────────────┘
```

The bar shows spent (solid), held (shaded) and available (empty). Values below zero turn red. The letters on the right are who added each entry.

Other screens:
- **Sign in** (email, then the emailed code, or Face ID; only on a new device or after signing out) → **Onboarding** (name the household, set the monthly budget) or **Join** (`/join/<token>`)
- **Entry editor**: amount, note, date, category, spent/planned, refund toggle, Gift and Travel labels, delete with undo
- **Categories**: totals per category for the period, split into spent and held
- **History**: switch between past periods (‹ › beside the month on the dashboard)
- **Settings** (⚙️): Face ID, installing the app, the day budget periods start on, CSV export, sign out. Members and invites are under 👥, categories and rules under 🏷️, and the budget amount on the summary card. The timezone isn't editable yet.

---

## 7. Project layout

```
budget-app/
├─ src/
│  ├─ lib/
│  │  ├─ supabase.ts          client setup
│  │  ├─ money.ts             parse "$12.50" → 1250, format cents
│  │  ├─ periods.ts           which period contains a date, days left
│  │  ├─ totals.ts            pure: (period, entries) → spent/held/remaining/available
│  │  └─ categorize/
│  │     ├─ normalize.ts
│  │     ├─ keywords.json     built-in keyword → category list
│  │     └─ categorize.ts     rules → keywords (local layers)
│  ├─ hooks/                  useSession, useHousehold, useEntries (fetch + realtime)
│  ├─ components/             SummaryCard, QuickAdd, EntryList, PlannedList, CategoryChip…
│  └─ pages/                  Login, Onboarding, Join, Dashboard, History, Settings
├─ supabase/
│  ├─ migrations/0001_init.sql
│  └─ functions/categorize/index.ts
└─ tests/                     Vitest unit tests for lib/
```

Keep `money`, `periods`, `totals` and `categorize` as pure functions with unit tests. They hold all the logic that's easy to get subtly wrong.

---

## 8. Build phases

Each phase ends with something usable. The "Done when" line is the check that the phase works.

**Versions:** each release to production gets the next minor version (0.2.0, 0.3.0, …), however many phases it includes. Work collects on `dev` until you decide to release. Fixes between feature releases get patch versions (0.2.1). After the Phase 6 polish, 1.0.0. Phase 1 shipped as 0.1.0; Phases 2–5 and PIN / Face ID sign-in as 0.2.0. Phase 6 is on dev for 0.3.0. The live status is in [CHANGELOG.md](CHANGELOG.md), and README → "Versions and releases" explains how a release works.

**Phase 0: Setup**
- Vite + React + TS + Tailwind, git repo, Supabase project and CLI (`supabase init`), env vars for the project URL and publishable/anon key
- Deploy the empty app to Vercel/Netlify
- *Done when:* the deployed URL loads and can reach Supabase.

**Phase 1: Budget + purchases (one user)**
- Migration `0001_init.sql`: tables, RLS, `create_household`, `ensure_current_period`
- Magic-link login, onboarding, quick-add purchase, list/edit/delete
- Summary card: budget, spent, remaining
- Unit tests for money, periods, totals
- *Done when:* you can log in, set December's budget, add purchases and watch "remaining" drop.

**Phase 2: Sharing + real time**
- Realtime subscription (entries, periods, categories) and a refetch whenever the tab regains focus or reconnects
- Invites: `create_invite`, `accept_invite`, `/join/<token>`
- Who-added-it initials, plus a toast when someone else adds something
- *Done when:* two people on two devices see each other's purchases appear within about a second.

**Phase 3: Planned costs**
- Spent/Planned toggle in quick-add, planned list, **Mark spent**, the "Did this happen?" list
- Second total (available after holds), segmented progress bar, daily pace
- *Done when:* a $120 planned dinner lowers *available* but not *remaining*, and marking it spent at $95 moves $95 into spent and frees the hold.

**Phase 4: Categories + rule-based auto-categorization**
- Default categories, category management, normalize + keyword list + household rules, live chip
- Correction prompt saves rules; Rules page in Settings
- Per-category breakdown for the period
- Table-driven tests: about 50 sample notes with their expected categories
- *Done when:* "starbucks latte" lands in Coffee on its own, and after correcting "Olive Garden" once, later Olive Garden entries categorize themselves.

**Phase 5: AI fallback**
- `categorize` Edge Function, `ANTHROPIC_API_KEY` secret, guards, AI rule caching
- *Done when:* a note like "bday present for Mia" shows up as Gifts within a few seconds with no manual input.

**Phase 6: Polish** (on dev for 0.3.0)
- PWA install (icons, `vite-plugin-pwa`), mobile layout pass, loading and empty states, error toasts — done. Updates wait for a **Reload** tap rather than reloading on their own; production's service worker ignores `/budget-app/dev/` so the two sites don't interfere.
- Period history (‹ › through saved periods, plus next month as a stand-in until its budget is saved), editing the budget amount, CSV export — done
- Two-page dashboard — done. It opens on **Add** (a big form: Spent/Planned, amount, note, category, date, refund, a wide Add button, and what's left above it); a swipe either way, or the buttons at the bottom, flips to **Budget** (summary, planned, categories, purchases, past and next periods). The app fills the screen exactly (`src/main.tsx`) so each page scrolls on its own.
- Custom date ranges — done, as a monthly cycle from any day up to the 28th (⚙️ Settings → Budget periods), calendar months by default. Migration `20261206000000_period_cycle.sql`: `ensure_current_period` follows the cycle and `set_period_start_day` changes it. One-off ranges of any length aren't offered.

---

## 9. Edge cases already decided

| Case | Handling |
|---|---|
| Overspending | Totals go negative and turn red; nothing blocks entry |
| Refunds / returns | Negative amount through a "Refund" toggle, which adds back to the budget |
| Gift and Travel checkboxes | Labels only (🎁 ✈️): the entry still counts against the budget and keeps its own category. Separate from the Gifts and Travel categories |
| Back-dated purchase | Counts in whichever period contains its date |
| Purchase dated outside every period | Saved, but flagged "not in any budget period" |
| Planned cost dated next month | Counts toward next month's holds and shows when you view that month |
| Planned date passed | Still held; shows in "Did this happen?" until resolved |
| Planned cost with no date picked | Defaults to the last day of the current period ("sometime this month") |
| Two people edit the same entry | Last save wins. Entries are mostly append-only, so this is rare |
| New month starts | `ensure_current_period` creates it from the previous amount on first open, on the household's cycle |
| Start day changed mid-period | The current period is cut short or closed so none runs longer than a month; entries keep their dates and land in whichever period now contains them |
| Timezones | Entry dates are plain dates; "today" uses the household's timezone setting |
| Floating-point errors | Integer cents everywhere; convert only for display |

---

## 10. Decisions (answered 2026-11-30)

1. **Rollover:** none. Each month starts fresh at its set amount.
2. **Budget amount:** copied forward from the previous month, editable any time.
3. **Permissions:** every member can edit or delete any entry and change the budget. Only the owner manages members and invites.
4. **AI categorization:** yes, with Claude Haiku 5.5. Unmatched notes are sent to Anthropic's API.
5. **Budgets per person:** one shared household budget. The data model allows more later, but the app shows no switcher.
6. **Hosting and environments:** GitHub Pages, with production from `main` at `/budget-app/` and dev from `dev` at `/budget-app/dev/`. Production updates when a pull request from `dev` into `main` is merged. Dev and production share the production Supabase project for now, because the Free plan's two project slots are in use. See README → Environments and releasing.
7. **Sign-in (changed 2026-11-30):** a 6-digit PIN per person instead of emailed links, with Face ID through passkeys. The PIN is the Supabase account password. Each device remembers who has used it, so you pick your name and enter your PIN; the app asks again each time it opens. Emailed links remain for the first sign-in and forgotten PINs. A PIN on its own, without picking a name, was ruled out: two people couldn't share a PIN, a guessed PIN would sign in as whoever owns it, and it would need custom server code to look up the owner.
8. **Sign-in (changed 2026-12-10):** no PIN or password, and no lock screen. A device that has signed in stays signed in (its saved Supabase session is the proof), so the app opens straight to the budget; the phone's own lock is the only guard. A new device signs in with a code emailed by Supabase (typed into the app, because emailed links open in Safari rather than the installed app). Face ID stays as an optional way to sign back in after signing out. A web app can't read a hardware ID from the phone, and guessing one from the browser (fingerprinting) is unreliable and easy to fake, so that was ruled out.
9. **Setting up someone new (2026-12-31):** three guided steps: create the account in the browser from the invite, join, then save the app to the home screen. An iPhone keeps a home-screen app's sign-in separate from Safari's, so the new icon needs one more code; the app says so rather than trying to carry the sign-in over.

## 11. Later ideas (not in v1)

Per-category budgets (e.g. $500 for groceries), recurring planned costs (subscriptions held automatically each month), alerts when available drops below a threshold, receipt photo → amount and note, an offline entry queue, splitting costs between people.
