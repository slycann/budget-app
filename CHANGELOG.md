# Changelog

Every production release of the Budget app, newest first.

- The section marked **Unreleased** is on the dev site only (https://slycann.github.io/budget-app/dev/).
- Each dated section is a version that went to production (https://slycann.github.io/budget-app/).
- Versions are `MAJOR.MINOR.PATCH`. Until 1.0, MINOR goes up with each release that adds features, however many phases of [PLAN.md](PLAN.md) it includes, and PATCH for releases that only fix things.

Run `npm run status` for a quick summary of where things stand.

## 0.6.0 — Unreleased (on dev)

### Added
- **Phone notifications** when someone else adds a purchase or planned cost, even with the app closed. Each person turns them on for their own device in **⚙️ Settings → Notifications**, which also has a button to send a test. On an iPhone they work from the home-screen icon, not in Safari.

## 0.5.0 — 2026-12-31

Clear instructions for someone new, from the invite to an app on their home screen.

### Added
- **👥 → Create invite** now writes a message to send, with the three setup steps and the link, instead of only a link.
- New people see where they are, "Step 1 of 3": create the account, join the budget, save the app. The last step is a new screen with the instructions for their phone. People who create their own budget get it too.
- A new home-screen icon says why it asks you to sign in again: on an iPhone the app is separate from Safari. It reminds you to type the code instead of tapping a link in the email.

### Changed
- Sign-in emails hold only the code, with no link to tap by mistake, and the code is in the subject line.
- The "add to home screen" steps in ⚙️ Settings match current iPhones, where Share is inside Safari's page menu, and show only the steps for your device.

### Fixed
- If your phone restarts the app while you're in Mail getting a code, the app comes back to the code box instead of asking for your email again.

## 0.4.1 — 2026-12-31

### Fixed
- The top of the app installed on an iPhone is now sharp for everyone. The 0.4.0 fix never switched on for some home-screen icons, such as ones added before 0.3.0, because iOS told the app it was running in a browser tab. On the dev site, the yellow strip hid the problem.

## 0.4.0 — 2026-12-30

Gift and Travel labels for expenses, and a sharp header in the installed iPhone app.

### Added
- **Gift** and **Travel** checkboxes when you add or edit a purchase or planned cost. They mark it with 🎁 or ✈️ in the lists, and you can tick both. They're only labels: the cost still counts against the budget and keeps its own category. The spreadsheet download has a column for each.

### Fixed
- In the app installed on an iPhone, the top of the screen (the budget name and the 🏷️ 👥 ⚙️ buttons) is no longer blurry. iOS draws a frosted strip under the status bar that reaches into the app, so the app now starts below it. Sheets stop below it too.

## 0.3.0 — 2026-12-10

Polish (Phase 6): a big, simple add page, no more PIN, install it on your phone, budget periods that start on payday, past months and next month, and spreadsheet downloads.

### Added
- **The app opens on a big, simple add page**: Spent / Planned, a large amount box, "What was it?", category, date and refund, and a wide **Add** button, with what's left this month above it. A ✓ line confirms what you just added; tap it to fix it. **Swipe either way** (or tap **Budget** at the bottom) for everything else: the summary, planned costs, categories, purchases and past months. Each page keeps its own scroll position.
- Install the app on your home screen (⚙️ Settings shows how). It opens full-screen with its own icon, starts instantly, and even opens offline. When a new version is published, a **Reload** banner offers it; the app never reloads on its own. The dev site installs separately as "Budget (dev)" with a dark icon.
- **‹ ›** beside the month to look back at earlier months: what was left over, the purchases and the categories. You can still fix an entry or a past month's budget.
- **Next month** (› from this month): planned costs dated next month show there, and you can add more. Its budget starts as a copy of this month's; change it to set next month's budget early.
- **Budget periods that start on any day** (⚙️ Settings → Budget periods), for a budget that runs from payday to payday: pick the 15th and periods run Dec 15 – Jan 14, Jan 15 – Feb 14, and so on. Calendar months stay the default. Settings shows what changes before you save: the current period is cut short so none runs longer than a month. It changes it for the whole household. The 29th–31st aren't offered because some months don't have them.
- **Download a spreadsheet** (⚙️ Settings): the month on screen, or everything, as a CSV file for Excel, Numbers or Google Sheets. On a phone it opens the share sheet, with Save to Files, AirDrop and email.
- **⚙️ Settings**: Face ID, installing the app, budget periods, downloads, and signing out.
- A notice when you're offline, a message when the latest changes can't be loaded, and a one-time message when automatic categories reach their daily limit.
- Grey placeholders in the shape of the dashboard while it loads, instead of "Loading…".

### Changed
- **No more PIN or lock screen.** Once a phone or computer has signed in, the app opens straight to your budget; that device is the proof. On a new device (or after signing out), enter your email and type the code we email you. Face ID is still in ⚙️ Settings, as a way to sign back in without waiting for an email.
- Amount fields place the decimal point for you, like a cash register: type 2367 for $23.67, or 200000 for a $2,000.00 budget. Phones show the plain number pad. Typing the point yourself still works, and a pasted amount like "$5" means five dollars.
- Face ID and Sign out moved to ⚙️ Settings. 👥 is now just members and invites.
- **Mark spent** is now a ✓ button beside each planned cost, which leaves room for the note on phones.
- New app icon: a budget ring in the app's green.
- Periods that aren't a calendar month show their year, e.g. "Dec 15 – Jan 14, 2027".

### Fixed
- The yellow dev-site strip no longer sits under the iPhone status bar.
- A planned cost dated next month no longer vanishes until that month starts; it shows under next month.
- Tapping the date in the add form, the category picker or the invite link no longer zooms the page in on iPhone.
- Sheets and notifications stay clear of the iPhone home bar.
- On narrow phones, notes in the planned list and category names are no longer cut to a few letters.

## 0.2.0 — 2026-11-30

Sharing (Phase 2), planned costs (Phase 3), categories (Phase 4), automatic categories with AI (Phase 5), and signing in with a PIN or Face ID.

### Added
- Automatic categories: as you type a note, a chip under it shows the category the app picked ("Starbucks latte" → ☕ Coffee). It recognizes a few hundred common stores and words. Tap the chip to choose a different one.
- The app learns from corrections: when you pick a category it wouldn't have chosen, it offers "Always use Dining Out for: olive garden". The phrase is editable, and later notes containing it get that category automatically.
- **By category** on the dashboard: how much went to each category this month, with planned costs shown as stripes. Tap a category to see only its purchases.
- Categories and rules (🏷️ at the top): add categories with an emoji, rename, hide or delete them, and review, change or delete the rules the app has learned.
- Purchases and planned costs show their category, and the edit screen lets you change it.
- Notes the app doesn't recognize get a category from Claude (Anthropic's AI) right after you add them. The purchase shows "Sorting…" for a moment, and the app saves a phrase from the note as a rule ("Learned automatically"), so the next similar purchase is categorized instantly without asking the AI. Only the note is sent, at most 100 times a day per budget. Choosing a category yourself, or "No category", skips it.
- Sign in with a 6-digit PIN instead of an emailed link. Each device remembers who has used it, so you tap your name and enter your PIN. On a new device you enter your email and PIN once.
- Face ID (Touch ID on a Mac) to open the app, using a passkey. It's offered after you choose a PIN, and you can turn it on or off under 👥.
- Change your PIN under 👥. If you forget it, "Forgot your PIN?" emails a link that leads straight to choosing a new one.
- Planned costs: switch the add form to **Planned** for costs you know are coming, like dinner with friends in two weeks. They're listed soonest first, and once anything is planned the headline becomes **Available after planned costs**, with what's remaining underneath.
- **Mark spent** turns a planned cost into a purchase with what it actually cost. If the amount changed, the purchase list shows the original estimate under it.
- "Did these happen?" lists planned costs whose date has passed, including ones from earlier months, so none disappear unresolved.
- The progress bar shows spending in green and planned costs as amber stripes, and the daily allowance accounts for planned costs.
- Invite links: the owner taps 👥, then **Create invite link**, and sends the link. Each link works once and expires after 7 days.
- Join page for invite links. It shows which budget you're joining, asks for the name others will see, and gives a clear message for used, expired or invalid links.
- Members panel (👥) listing everyone in the budget.
- The member list updates live when someone joins.
- A short notification when someone else adds a purchase.
- Version number shown at the bottom of the sign-in page and dashboard, and in the dev site's yellow strip together with the exact commit.
- `npm run status` summarizes what's in production, what's on dev, and what's waiting to be released.
- Release workflow: merging a release into `main` tags the version and publishes a GitHub Release with these notes.

### Changed
- The app asks for Face ID or your PIN each time it opens, and again after 5 minutes in the background. Everything you add is still recorded under whoever unlocked it.
- Emailed links are only needed the first time you sign in (to confirm your email) and when you forget your PIN. People who are already signed in are asked to choose a PIN the next time they open the app.
- Sign-in links always return to the app's home page, so they work even when the email opens in a different browser.
- If you belong to more than one budget, the one you joined most recently is shown, so accepting an invite switches you to that budget.

## 0.1.0 — 2026-11-30

First production release.

### Added
- Email sign-in links (no passwords) and first-time setup: your name, a name for the budget, and the monthly amount.
- Monthly budget with what's remaining, a daily allowance, and a progress bar. Tap the amount to change it.
- Add, edit and delete purchases, including refunds. Purchases are grouped by day, with the initial of whoever added each one.
- Live updates: changes appear on every open device without a refresh.
- A new month's budget is created automatically from the previous month's amount.
- Database with access rules that keep each household's data private.
- Dev and production sites on GitHub Pages, with production updated by merging a pull request from `dev` into `main`.

### Fixed
- The page no longer loads blank for people who opened it shortly before a new version went live.
