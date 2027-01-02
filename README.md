# Budget

A shared monthly budget that updates in real time for everyone in the household. See [PLAN.md](PLAN.md) for the full design and build phases.

## Setup (one time, about 5 minutes)

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (the free tier is enough). Pick a region near you and save the database password somewhere safe.
2. **Create the database.** In the dashboard, open **SQL Editor → New query**, paste the whole of [`supabase/migrations/20261130000000_init.sql`](supabase/migrations/20261130000000_init.sql), and click **Run**. Then do the same for each later file in [`supabase/migrations`](supabase/migrations), oldest first.
3. **Allow sign-in links back to the app.** Go to **Authentication → URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: add `http://localhost:5173/**` (add your deployed URL here later too)
4. **Put the sign-in code in the emails.** Go to **Authentication → Emails** (Email Templates). In both **Magic link or OTP** and **Confirm signup**, replace the subject and the body with these, then **Save**. (Supabase allows this once custom SMTP is set up.)

   Subject: `{{ .Token }} is your Budget code`

   ```html
   <meta name="format-detection" content="telephone=no">
   <style>.code a, a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }</style>
   <h2>Your Budget sign-in code</h2>
   <p class="code" style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   <p>Go back to the Budget screen that asked for it, and type it there. It works once and expires soon.</p>
   <p>If you didn't ask for this, you can ignore this email.</p>
   ```

   Leave out the link Supabase puts there. On an iPhone it signs in Safari, not the app on the home screen, so the app keeps asking for a code.

   The first two lines are for iPhone Mail, which takes the code for a phone number and shows it as a blue link.
5. **Connect the app.** Copy `.env.example` to `.env.local`, then fill in the **Project URL** and **publishable key**. The dashboard's **Connect** button, or **Project Settings → API Keys**, shows both.
6. **Run it:**

   ```bash
   npm install
   npm run dev
   ```

   Open http://localhost:5173, enter your email, tap **Email me a sign-in code**, and type the code from the email.

> Supabase's built-in email sender only sends a few sign-in emails per hour. That's fine for a household; set up custom SMTP in the Supabase dashboard if you hit the limit.

## Signing in

Each person has their own account, and everything they add is recorded under their name.

There's no password or PIN. **The device you've signed in on is the proof**: it stays signed in, and opening the app goes straight to the budget.

- **First time, or on a new device:** enter your email and tap **Email me a sign-in code**, then type the code from the email. The first time, that also creates your account.
- **After that:** nothing to enter. The phone's own passcode or Face ID is the only lock, so anyone who can open your phone can open the budget.
- **Sign out** (⚙️ Settings) signs out on that device only. The sign-in screen then lists the people who have used the device: tap your name and we email you a code.
- **Face ID** (Touch ID on a Mac), optional, under **⚙️ Settings**: lets you sign back in on that device without waiting for an email. It uses a passkey, which Supabase supports in beta, so an emailed code always works as a fallback.

The list of names on the sign-in screen is stored only on that device, so the sign-in page shows nothing to someone who just has the link. Accounts made before this change still have their old PIN as a password, which only versions up to 0.2.0 use.

## Installing it on your phone

The app can live on your home screen and open full-screen like any other app. **⚙️ Settings** shows how on the device you're using:

- **iPhone or iPad:** in Safari, tap the menu by the address, then **Share → Add to Home Screen**. Leave **Open as Web App** on and tap **Add**.
- **Android:** in Chrome, tap ⋮, then **Install** or **Add to Home screen**. On Chrome or Edge, Settings has an **Install the app** button instead.

The installed app keeps a copy of itself on the phone, so it opens instantly and even opens offline (with a note that nothing saves until you're back online). When a new version is published, a **Reload** banner appears; it never reloads on its own, so nothing you're typing is lost.

On iPhone, an app on the home screen has its own storage, separate from Safari, so it signs in on its own, once: use the same email and type the emailed code into the app. If the phone restarts the app while you're in Mail, it comes back to the code box.

The dev site installs as a separate app called "Budget (dev)" with a dark icon, so you can keep both.

## Adding, and the rest of the budget

The app opens on the **Add** page: tap the big amount box, type the amount (2367 for $23.67), say what it was, and tap **Add purchase**. **Swipe** left or right, or tap **Budget** at the bottom, for the summary, planned costs, categories and purchases.

Tick **Gift** or **Travel** (or both) to mark a cost with 🎁 or ✈️ in the lists. They're only labels: the cost still counts against the budget and keeps its own category. The spreadsheet download has a column for each.

## Past months, next month, budget periods and spreadsheets

- **‹ ›** beside the month step back through earlier months and one month ahead. A past month shows what was left over, its purchases and categories; you can still fix entries or its budget. Months nobody opened the app in are skipped.
- **Next month** shows planned costs dated then and lets you add more. Its budget starts as a copy of this month's; change it to set next month's budget early.
- **⚙️ Settings → Budget periods** sets the day each period starts on. The 1st (calendar months) is the default; pick your payday, say the 15th, and periods run Dec 15 – Jan 14, Jan 15 – Feb 14, and so on. Settings shows what happens to the current period before you save, and the change applies to everyone in the household. Days run up to the 28th because some months don't have a 29th–31st.
- **⚙️ Settings → Download a spreadsheet** saves the month on screen, or everything, as a CSV file for Excel, Numbers or Google Sheets. On a phone it opens the share sheet (Save to Files, AirDrop, email).

## Sharing a budget

The person who created the budget (the owner) taps **👥** on the dashboard, then **Create invite**, and sends the message it writes: a link plus the steps below. Each link works once and expires after 7 days.

The app guides the new person through three steps, on their phone:

1. **Create the account.** Open the invite link, enter an email, and type the emailed code on that page. There's no password.
2. **Join the budget.** Pick the name others will see and tap **Join budget**.
3. **Save it to the home screen.** The app shows the steps for that phone. On an iPhone, the new icon asks for one more sign-in, with the same email and a new code. After that it opens straight to the budget.

From then on, purchases anyone adds show up for everyone within a second or so, along with a short message in the app. To hear about them with the app closed, turn on [phone notifications](#phone-notifications).

## Environments and releasing

| Environment | Branch | URL | Database |
|---|---|---|---|
| Local | any | http://localhost:5173 | from `.env.local` |
| Dev | `dev` | https://slycann.github.io/budget-app/dev/ | production Supabase project (shared for now) |
| Production | `main` | https://slycann.github.io/budget-app/ | production Supabase project |

**Day to day:** commit to `dev` and push. The [Deploy workflow](.github/workflows/deploy.yml) publishes the dev site within a couple of minutes, with a yellow strip at the top showing the version and commit. Work can collect on dev for as long as you like; production only changes when you release (below). Because dev uses the real database, anything entered there is real. **Test in a separate test household:** in the dev app, sign out, sign in with a second address such as `you+test@gmail.com` (Gmail delivers it to your normal inbox), and create a household like "Test budget". Nobody else sees it, and its settings (budget, categories, period start day) don't touch the real budget. Sign out and back in with your normal address to return to the real one. The dev site also has [`/preview`](https://slycann.github.io/budget-app/dev/preview): the real dashboard filled with made-up data kept in memory, so you can try changes without signing in or touching the database. Reloading it starts over.

**Shared database:** dev and production currently use the same Supabase project (the Free plan's two projects are both in use). The app code is tested on dev, but **database changes reach production as soon as they're applied**, so keep migrations backward-compatible: add columns or tables, don't rename or drop ones the live app uses. To test on dev without touching your real budget, sign in there with a second email address. With Gmail, `you+dev@gmail.com` works and goes to the same inbox. When you get a separate dev database, point the `DEV_SUPABASE_*` variables at it; nothing else changes.

**Settings the pipeline needs:**

- Repository variables (**Settings → Secrets and variables → Actions → Variables**): `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`, `DEV_SUPABASE_URL`, `DEV_SUPABASE_PUBLISHABLE_KEY`. These are variables, not secrets, because both values are public by design.
- Supabase redirect list (**Authentication → URL Configuration**): `https://slycann.github.io/budget-app/**`, which covers both sites.
- Supabase passkeys, for Face ID (**Authentication → Passkeys**): turned on, with relying party ID `slycann.github.io` and origin `https://slycann.github.io`, which covers both sites. Passkeys are tied to that domain, so Face ID doesn't work on `localhost`; use an emailed code there.
- Supabase email templates (**Authentication → Emails**): **Magic link or OTP** and **Confirm signup** should hold only the sign-in code, `{{ .Token }}`, with no link (Setup step 4).
- Supabase password rules (**Authentication → Providers → Email**, or **Sign In / Providers**): minimum length 6 with no required character types. Only versions up to 0.2.0 use passwords (as PINs).

## Automatic categories with AI

When a note matches none of the household's rules and none of the built-in keywords, the app saves the purchase right away and then asks the [`categorize` Edge Function](supabase/functions/categorize/index.ts) to pick a category. The function sends just that note and the household's category names to Claude Haiku 5.5, fills in the category (everyone sees it through Realtime), and saves a phrase from the note as a rule marked "Learned automatically", so the same kind of purchase is categorized instantly next time. Choosing a category yourself, or "No category", skips the AI.

- **API key:** the function needs an Anthropic API key, stored as a Supabase secret so it never reaches the browser. Create a key at [console.anthropic.com](https://console.anthropic.com), then in the Supabase dashboard open **Edge Functions → Secrets** and add `ANTHROPIC_API_KEY`. Until it's set, unrecognized purchases simply stay without a category.
- **Limit:** at most 100 AI calls per budget per day (UTC), counted by `claim_ai_call()` in [the Phase 5 migration](supabase/migrations/20261130200000_ai_categorize.sql). Each call costs a tiny fraction of a cent, and every answer becomes a rule, so calls get rarer over time.
- **Deploying changes:** the function lives in `supabase/functions/categorize`. Redeploy it with `supabase functions deploy categorize` (keep JWT verification on). It runs as the signed-in person, so row-level security applies to everything it reads and writes.
- **Privacy:** notes the app doesn't recognize are sent to Anthropic's API. Mention this to the people you share the budget with; the Rules tab under 🏷️ says so too.

## Phone notifications

**⚙️ Settings → Notifications → Turn on** sends this device a notification when someone else adds a purchase or planned cost, even with the app closed: "Ellen added $12.50", with the note underneath. It's per device, and you never get one for what you add yourself. Signing out turns it off. On an iPhone (iOS 16.4 or later) it only works from the home-screen icon.

- **How it works:** a new entry puts a row in `push_queue` and the database calls the [`notify` Edge Function](supabase/functions/notify/index.ts), which sends what's waiting through Apple's, Google's or Mozilla's push service. [`public/push-sw.js`](public/push-sw.js) shows it. If sending fails, the entry is still saved.
- **Setup:** run [the migration](supabase/migrations/20270101000000_push_notifications.sql) and deploy the function with `supabase functions deploy notify --no-verify-jwt` (the database calls it without a sign-in). It creates its own keys the first time someone opens Settings. They stay in `push_config`, which only the function can read; replacing them means everyone has to turn notifications on again.
- **Privacy:** the text is encrypted for the receiving device, so the push services can't read it. It does show on the lock screen, depending on the phone's settings.

## Versions and releases

Every production release has a version number, `MAJOR.MINOR.PATCH`. Until the app is ready for everyday use (1.0.0), MINOR goes up with each release that adds features, however many phases of [PLAN.md](PLAN.md) it includes, and PATCH goes up for releases that only fix things. The version on `dev` is always the next release.

**Seeing where things stand:**

| Where | What it tells you |
|---|---|
| `npm run status` | Production version and release date, the version dev is building, what's waiting to be released, and the commits on dev that aren't in production. |
| The app itself | Production shows `Budget v0.3.0` at the bottom of the dashboard and sign-in page. The dev site shows `v0.4.0-dev · 1a2b3c4` (the version being built plus the exact commit) in its yellow strip. |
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
  lib/          pure logic (money, dates, periods, totals, CSV, categorize + keywords, sign-in helpers) + Supabase client and row types
  hooks/        useHousehold, useBudget, useCategories (data + realtime subscriptions)
  auth/         session and sign-in actions (emailed code, Face ID)
  components/   DashboardView, PeriodSwitcher, SummaryCard, QuickAdd, EntryList, EntryEditor, SettingsSheet, …
  pages/        SignIn, Onboarding, Join, Dashboard
supabase/
  migrations/   database schema, access rules (RLS) and RPC functions
```
