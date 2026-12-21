# Meal prep planner

A household meal prep app: a recipe library with per-serving macros worked out from each ingredient, an AI planning chat that builds the week to your macro targets, staples for throw-together meals, a shopping list grouped by aisle, and one combined bulk-prep timeline for a weekend cooking session.

It's a single static page (`index.html`) that runs on any static host. Data and logins live in Supabase. The AI runs in a Supabase Edge Function so the API key never reaches the browser.

## How it fits together

| Piece | Where |
|---|---|
| Web app | `index.html`, served as static files (GitHub Pages) |
| Login | Supabase Auth (email and password) in the `lu-7f3k` project |
| Data | `mp_households`, `mp_members`, `mp_docs` tables in `lu-7f3k`, protected by row-level security so only household members can read or write |
| Live sync | Supabase Realtime on `mp_docs` |
| AI | Edge Function `mp-ai` → Gemini (`gemini-3.6-flash`); needs the `GEMINI_API_KEY` secret |

Server code is kept in `supabase/` for reference. Both the migration and the function are already deployed.

## One-time setup

1. **Gemini key.** In the Supabase dashboard for `lu-7f3k`, open Edge Functions → Secrets and add `GEMINI_API_KEY`. Until it's set, the AI buttons say the AI isn't set up yet; everything else works.
2. **Hosting.** On GitHub, open the repository's Settings → Pages, and under "Build and deployment" choose "Deploy from a branch", branch `main`, folder `/ (root)`. The site appears at `https://<owner>.github.io/<repo>/` after a minute.
3. **Auth emails.** In Supabase → Authentication → URL Configuration, add the Pages URL under Redirect URLs, so password-reset and sign-up confirmation emails link back to the app.

## Sharing with someone

1. Each person signs in, or creates an account, on the app.
2. The first person taps **Start a household**.
3. They open **Household** in the header and send the invite code to the other person.
4. The other person enters it under **Join household**. From then on, recipes, the week plan, shopping ticks and prep progress sync live between everyone's devices.

## On a phone

Open the site and tap **Install app** at the top. On Android (Chrome) that installs it directly. On iPhone it shows the steps: in Safari, Share → Add to Home Screen. Once installed it opens full screen like an app. A service worker (`sw.js`) keeps a copy of the app so it opens without a connection, but your data still needs one. When you change `vendor/` or the icons, bump `CACHE` in `sw.js`.

## Importing from Plan to Eat

On plantoeat.com open the account menu, then My Account, then Export My Recipes, and choose .csv. In the app go to Recipes, then Import from Plan to Eat, and pick the file. You see every recipe before anything is added. Ingredients are matched to the built-in nutrition data, and the AI estimates the ones that don't match.

## The plan

There's no calendar. Each week you pick breakfasts, a few bulk-prep meals (4 servings each by default) and snacks, and set how many servings to make of each. Staples are listed alongside. The shopping list and the bulk-prep instructions cover every serving on the plan. People (default 2) tells the AI planner how much to plan for.

Each breakfast and meal serving aims for at least 30 g protein, at least 10 g fiber, and balanced carbs and fat (carbs 25–55% and fat 20–40% of calories). Every item shows its macros per serving and whether it meets these rules. The AI planner treats the rules as its top priority. As a low priority, it also tries to use up whole packages of what you buy.

## Backups

**Household → Download backup** saves everything as a JSON file. **Restore backup** adds items from a file back in.
