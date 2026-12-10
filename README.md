# Budget

A shared monthly budget that updates in real time for everyone in the household. See [PLAN.md](PLAN.md) for the full design and build phases.

## Setup (one time, about 5 minutes)

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (the free tier is enough). Pick a region near you and save the database password somewhere safe.
2. **Create the database.** In the dashboard, open **SQL Editor → New query**, paste the whole of [`supabase/migrations/20261130000000_init.sql`](supabase/migrations/20261130000000_init.sql), and click **Run**. Then do the same for each later file in [`supabase/migrations`](supabase/migrations), oldest first.
3. **Allow sign-in links back to the app.** Go to **Authentication → URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: add `http://localhost:5173/**` (add your deployed URL here later too)
4. **Connect the app.** Copy `.env.example` to `.env.local`, then fill in the **Project URL** and **publishable key**. The dashboard's **Connect** button, or **Project Settings → API Keys**, shows both.
5. **Run it:**

   ```bash
   npm install
   npm run dev
   ```

   Open http://localhost:5173, enter your email, tap **Email me a sign-in link**, open the link, and choose a PIN.

> Supabase's built-in email sender only sends a few sign-in emails per hour. That's fine for a household; set up custom SMTP in the Supabase dashboard if you hit the limit.

## Signing in

Each person has their own account, and everything they add is recorded under their name.

- **First time:** enter your email and tap **Email me a sign-in link**. Opening the link confirms your email, and then you choose a 6-digit PIN.
- **After that:** the app asks for your PIN, or Face ID, each time it opens, and again after 5 minutes in the background. Each device remembers who has used it, so you tap your name and enter your PIN. On a new device, enter your email and PIN.
- **Face ID** (Touch ID on a Mac) is offered right after you choose a PIN, and can be turned on or off under **⚙️ Settings**. It uses a passkey, which Supabase supports in beta, so the PIN always works as a fallback.
- **Forgot your PIN?** The sign-in and lock screens can email a link that leads straight to choosing a new PIN. You can also change it under **⚙️ Settings**.

PINs are 6 digits because Supabase requires passwords of at least 6 characters; behind the scenes the PIN is your account's password, so Supabase checks it and slows down repeated wrong guesses. The list of names on the sign-in screen is stored only on that device, so the sign-in page shows nothing to someone who just has the link.

## Installing it on your phone

The app can live on your home screen and open full-screen like any other app. **⚙️ Settings** shows how on the device you're using:

- **iPhone or iPad:** open the app in Safari, tap Share, then **Add to Home Screen**.
- **Android:** in Chrome, tap ⋮, then **Install app**. On Chrome or Edge, Settings has an **Install the app** button instead.

The installed app keeps a copy of itself on the phone, so it opens instantly and even opens offline (with a note that nothing saves until you're back online). When a new version is published, a **Reload** banner appears; it never reloads on its own, so nothing you're typing is lost.

On iPhone, an app on the home screen has its own storage, separate from Safari. The first time you open it, sign in with your email and PIN, then turn on Face ID under ⚙️ Settings (it reuses the passkey you already have). Emailed links (first sign-in, forgotten PIN) always open in Safari: choose your PIN there, then sign in with it in the app.

The dev site installs as a separate app called "Budget (dev)" with a dark icon, so you can keep both.

## Adding, and the rest of the budget

The app opens on the **Add** page: tap the big amount box, type the amount (2367 for $23.67), say what it was, and tap **Add purchase**. **Swipe** left or right, or tap **Budget** at the bottom, for the summary, planned costs, categories and purchases.

## Past months, next month, budget periods and spreadsheets

- **‹ ›** beside the month step back through earlier months and one month ahead. A past month shows what was left over, its purchases and categories; you can still fix entries or its budget. Months nobody opened the app in are skipped.
- **Next month** shows planned costs dated then and lets you add more. Its budget starts as a copy of this month's; change it to set next month's budget early.
- **⚙️ Settings → Budget periods** sets the day each period starts on. The 1st (calendar months) is the default; pick your payday, say the 15th, and periods run Dec 15 – Jan 14, Jan 15 – Feb 14, and so on. Settings shows what happens to the current period before you save, and the change applies to everyone in the household. Days run up to the 28th because some months don't have a 29th–31st.
- **⚙️ Settings → Download a spreadsheet** saves the month on screen, or everything, as a CSV file for Excel, Numbers or Google Sheets. On a phone it opens the share sheet (Save to Files, AirDrop, email).

## Sharing a budget

The person who created the budget (the owner) taps **👥** on the dashboard, then **Create invite link**, and sends that link to the other person. Each link works once and expires after 7 days. The new person signs in from the link, picks the name others will see, and joins. From then on, purchases anyone adds show up for everyone within a second or so, along with a short notification.

## Environments and releasing

| Environment | Branch | URL | Database |
|---|---|---|---|
| Local | any | http://localhost:5173 | from `.env.local` |
| Dev | `dev` | https://slycann.github.io/budget-app/dev/ | production Supabase project (shared for now) |
| Production | `main` | https://slycann.github.io/budget-app/ | production Supabase project |

**Day to day:** commit to `dev` and push. The [Deploy workflow](.github/workflows/deploy.yml) publishes the dev site within a couple of minutes, with a yellow strip at the top showing the version and commit. Work can collect on dev for as long as you like; production only changes when you release (below). The dev site also has [`/preview`](https://slycann.github.io/budget-app/dev/preview): the real dashboard filled with made-up data kept in memory, so you can try changes without signing in or touching the database. Reloading it starts over.

**Shared database:** dev and production currently use the same Supabase project (the Free plan's two projects are both in use). The app code is tested on dev, but **database changes reach production as soon as they're applied**, so keep migrations backward-compatible: add columns or tables, don't rename or drop ones the live app uses. To test on dev without touching your real budget, sign in there with a second email address. With Gmail, `you+dev@gmail.com` works and goes to the same inbox. When you get a separate dev database, point the `DEV_SUPABASE_*` variables at it; nothing else changes.

**Settings the pipeline needs:**

- Repository variables (**Settings → Secrets and variables → Actions → Variables**): `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`, `DEV_SUPABASE_URL`, `DEV_SUPABASE_PUBLISHABLE_KEY`. These are variables, not secrets, because both values are public by design.
- Supabase redirect list (**Authentication → URL Configuration**): `https://slycann.github.io/budget-app/**`, which covers both sites.
- Supabase passkeys, for Face ID (**Authentication → Passkeys**): turned on, with relying party ID `slycann.github.io` and origin `https://slycann.github.io`, which covers both sites. Passkeys are tied to that domain, so Face ID doesn't work on `localhost`; use the PIN there.
- Supabase password rules (**Authentication → Providers → Email**, or **Sign In / Providers**): minimum length 6 with no required character types, so a 6-digit PIN is accepted.

## Automatic categories with AI

When a note matches none of the household's rules and none of the built-in keywords, the app saves the purchase right away and then asks the [`categorize` Edge Function](supabase/functions/categorize/index.ts) to pick a category. The function sends just that note and the household's category names to Claude Haiku 5.5, fills in the category (everyone sees it through Realtime), and saves a phrase from the note as a rule marked "Learned automatically", so the same kind of purchase is categorized instantly next time. Choosing a category yourself, or "No category", skips the AI.

- **API key:** the function needs an Anthropic API key, stored as a Supabase secret so it never reaches the browser. Create a key at [console.anthropic.com](https://console.anthropic.com), then in the Supabase dashboard open **Edge Functions → Secrets** and add `ANTHROPIC_API_KEY`. Until it's set, unrecognized purchases simply stay without a category.
- **Limit:** at most 100 AI calls per budget per day (UTC), counted by `claim_ai_call()` in [the Phase 5 migration](supabase/migrations/20261130200000_ai_categorize.sql). Each call costs a tiny fraction of a cent, and every answer becomes a rule, so calls get rarer over time.
- **Deploying changes:** the function lives in `supabase/functions/categorize`. Redeploy it with `supabase functions deploy categorize` (keep JWT verification on). It runs as the signed-in person, so row-level security applies to everything it reads and writes.
- **Privacy:** notes the app doesn't recognize are sent to Anthropic's API. Mention this to the people you share the budget with; the Rules tab under 🏷️ says so too.

## Versions and releases

Every production release has a version number, `MAJOR.MINOR.PATCH`. Until the app is ready for everyday use (1.0.0), MINOR goes up with each release that adds features, however many phases of [PLAN.md](PLAN.md) it includes, and PATCH goes up for releases that only fix things. The version on `dev` is always the next release.

**Seeing where things stand:**

| Where | What it tells you |
|---|---|
| `npm run status` | Production version and release date, the version dev is building, what's waiting to be released, and the commits on dev that aren't in production. |
| The app itself | Production shows `Budget v0.2.0` at the bottom of the dashboard and sign-in page. The dev site shows `v0.3.0-dev · 1a2b3c4` (the version being built plus the exact commit) in its yellow strip. |
| [CHANGELOG.md](CHANGELOG.md) | The top section, marked **Unreleased**, is on dev only. Dated sections went to production. |
| [GitHub Releases](https://github.com/slycann/budget-app/releases) | One entry per production version, with its notes. |

**While working on dev:** `package.json` holds the version being built, and anything user-visible gets a line in the CHANGELOG's Unreleased section.

**Releasing to production** (only when you decide dev is ready):

1. In CHANGELOG.md, change `## 0.2.0 — Unreleased (on dev)` to `## 0.2.0 — YYYY-MM-DD` (today's date). Check that `package.json` says the same version.
2. Open a pull request from `dev` into `main`. [CI](.github/workflows/ci.yml) lints, tests and builds it, and checks that the version is newer than the last release and has a dated changelog section.
3. Merge it. Production deploys, and the [Release workflow](.github/workflows/release.yml) tags `v0.2.0` and publishes a GitHub Release with that changelog section as its notes.
4. Back on `dev`, start the next version: bump `package.json` (e.g. to `0.3.0`) and add a `## 0.3.0 — Unreleased (on dev)` section at the top of the CHANGELOG.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run status` | Where things stand: production version, what dev is building, what's unreleased |
| `npm run release:check` | Check a release is ready (version bumped, changelog dated); CI runs this on release PRs |
| `npm test` | Run the unit tests (money, dates, totals, categories, …) |
| `npm run typecheck` | Type-check everything |
| `npm run lint` | Lint with oxlint |
| `npm run build` | Type-check and build for production into `dist/` |

## Layout

```
src/
  lib/          pure logic (money, dates, periods, totals, CSV, categorize + keywords, PIN + lock rules) + Supabase client and row types
  hooks/        useHousehold, useBudget, useCategories (data + realtime subscriptions)
  auth/         session, lock state and sign-in actions (PIN, Face ID, email link)
  components/   DashboardView, PeriodSwitcher, SummaryCard, QuickAdd, EntryList, EntryEditor, SettingsSheet, …
  pages/        SignIn, LockScreen, SetPin, Onboarding, Join, Dashboard
supabase/
  migrations/   database schema, access rules (RLS) and RPC functions
```
