# Budget

A shared monthly budget that updates in real time for everyone in the household. See [PLAN.md](PLAN.md) for the full design and build phases.

## Setup (one time, about 5 minutes)

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (the free tier is enough). Pick a region near you and save the database password somewhere safe.
2. **Create the database.** In the dashboard, open **SQL Editor → New query**, paste the whole of [`supabase/migrations/20261130000000_init.sql`](supabase/migrations/20261130000000_init.sql), and click **Run**.
3. **Allow sign-in links back to the app.** Go to **Authentication → URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: add `http://localhost:5173/**` (add your deployed URL here later too)
4. **Connect the app.** Copy `.env.example` to `.env.local`, then fill in the **Project URL** and **publishable key**. The dashboard's **Connect** button, or **Project Settings → API Keys**, shows both.
5. **Run it:**

   ```bash
   npm install
   npm run dev
   ```

   Open http://localhost:5173, enter your email, and click the link Supabase sends you.

> Supabase's built-in email sender only sends a few sign-in emails per hour. That's fine for a household; set up custom SMTP in the Supabase dashboard if you hit the limit.

## Sharing a budget

The person who created the budget (the owner) taps **👥** on the dashboard, then **Create invite link**, and sends that link to the other person. Each link works once and expires after 7 days. The new person signs in from the link, picks the name others will see, and joins. From then on, purchases anyone adds show up for everyone within a second or so, along with a short notification.

## Environments and releasing

| Environment | Branch | URL | Database |
|---|---|---|---|
| Local | any | http://localhost:5173 | from `.env.local` |
| Dev | `dev` | https://slycann.github.io/budget-app/dev/ | production Supabase project (shared for now) |
| Production | `main` | https://slycann.github.io/budget-app/ | production Supabase project |

**How a change reaches production:**

1. Commit to `dev` (or merge a feature branch into it) and push. The [Deploy workflow](.github/workflows/deploy.yml) publishes the dev site within a couple of minutes. It shows a yellow "Dev site" strip at the top.
2. Test it at `/budget-app/dev/`.
3. Open a pull request from `dev` into `main`. The [CI workflow](.github/workflows/ci.yml) lints, tests and builds it.
4. Merge the pull request. Production updates automatically.

**Shared database:** dev and production currently use the same Supabase project (the Free plan's two projects are both in use). The app code is tested on dev, but **database changes reach production as soon as they're applied**, so keep migrations backward-compatible: add columns or tables, don't rename or drop ones the live app uses. To test on dev without touching your real budget, sign in there with a second email address. With Gmail, `you+dev@gmail.com` works and goes to the same inbox. When you get a separate dev database, point the `DEV_SUPABASE_*` variables at it; nothing else changes.

**Settings the pipeline needs:**

- Repository variables (**Settings → Secrets and variables → Actions → Variables**): `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`, `DEV_SUPABASE_URL`, `DEV_SUPABASE_PUBLISHABLE_KEY`. These are variables, not secrets, because both values are public by design.
- Supabase redirect list (**Authentication → URL Configuration**): `https://slycann.github.io/budget-app/**`, which covers both sites.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests (money, dates, totals) |
| `npm run typecheck` | Type-check everything |
| `npm run lint` | Lint with oxlint |
| `npm run build` | Type-check and build for production into `dist/` |

## Layout

```
src/
  lib/          pure logic (money, dates, totals) + Supabase client and row types
  hooks/        useHousehold, useBudget (data + realtime subscription)
  components/   SummaryCard, QuickAdd, EntryList, EntryEditor, …
  pages/        Login, Onboarding, Dashboard
supabase/
  migrations/   database schema, access rules (RLS) and RPC functions
```
