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

Open the site and add it to the home screen: in Safari, Share → Add to Home Screen; in Chrome, the menu → Add to Home screen. It then opens full screen like an app.

## Backups

**Household → Download backup** saves everything as a JSON file. **Restore backup** adds items from a file back in.
