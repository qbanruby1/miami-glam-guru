# Miami Glam Guru

Private, mobile-first notes for Emi. The app is a static PWA: no accounts of its own, no tracking, and no server in this repo. Sign-in and saved library data use her Supabase project. Course files stay in a private Storage bucket and are never committed here.

Tagline: Beauty with intelligence. Glamour with confidence. Luxury with strategy. Wellness with purpose.

## Run it locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173/). Create the one account from **Create your account**, then sign in with email and password or a magic link.

`npm run build` writes the static site to `dist/`. `npm run preview` serves that folder.

## Apply the database

In the Supabase SQL editor, run the whole file:

`supabase/migrations/20261215160000_miami_glam_guru.sql`

Do this once, before relying on sync or uploads. The script creates the library tables, the course-title catalog, row level security, and the private `academy` bucket. It does not upload course files.

Then in Authentication → URL configuration:

- Site URL: `https://qbanruby1.github.io/miami-glam-guru/`
- Redirect URLs: `https://qbanruby1.github.io/miami-glam-guru/` and `http://localhost:5173/**`

After the account exists, disable new sign-ups in the Supabase Auth settings. Magic links are sign-in only (`shouldCreateUser: false`). Open a magic link in the same browser that requested it.

## Deploy to GitHub Pages

The built files use relative paths, so the same `dist/` folder works at `https://qbanruby1.github.io/miami-glam-guru/` and if you upload that folder as plain static files somewhere else.

1. Create a GitHub repository named `miami-glam-guru` under `qbanruby1`.
2. Push this project’s `main` branch to it.
3. In the repo settings, set Pages to deploy with GitHub Actions.
4. `.github/workflows/deploy.yml` builds and deploys on every push to `main`.

The publishable Supabase key in `.env` is the client key. It is meant to ship in the static app. Do not add a secret or service-role key.

## What is stored where

- Guide text is bundled for offline reading after install, and the screens stay behind sign-in.
- Dossiers, vetting checklists, trip budgets, comparisons, personal notes, and Academy notes are saved per user in Supabase and cached in `localStorage` for offline edits. They sync when the phone is online again.
- Academy uploads go to `academy/<user id>/<course>/<file>` in a private bucket. A tap creates a short-lived signed URL (two minutes). PDFs open in the browser. Presentations download. Files over 50 MB are refused.
- Pivot Point and Aveda course files must never be committed or placed in `public/`.

## Offline and install

The production build includes a web app manifest and a service worker. On Android Chrome, use **Add to Home Screen** once the site is installed over HTTPS. The guide and any notes already on the phone remain available offline. Opening or uploading a course file needs a connection.
