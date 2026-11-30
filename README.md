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

## Deploying

Every push to `main` builds the app and publishes it to GitHub Pages at
https://slycann.github.io/budget-app/ (see [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

- The build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the repository's
  Actions **variables** (not secrets, since both are public by design).
- The Pages URL must be in Supabase's redirect list (**Authentication → URL Configuration**):
  `https://slycann.github.io/budget-app/**`.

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
