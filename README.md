# Intake Tracker

A caffeine and sugar log at **https://intake.camozeroday.dev**. One shared list, no accounts,
installable on a phone. Same visual system as [camozeroday.dev](https://camozeroday.dev).

## What it is

- **Angular 22** single page app, zoneless, signals, standalone components.
- **PWA.** Angular's service worker caches the shell and the drink catalog, so it opens
  instantly from the home screen and shows what it has already seen without a signal.
- **Cloudflare Worker** serving the build as static assets, with a small API under `/api/*`
  backed by **D1**. The Worker only runs for API requests (`run_worker_first`).
- **Shared and public by design.** There is no login. Everyone who opens it sees and adds to
  the same log. It holds nothing personal beyond what went in the cup.

## Run it locally

```bash
npm install
npm run dev:worker     # API on http://127.0.0.1:8787, against a local D1 copy
npm start              # app on http://localhost:4200, /api proxied to the Worker
```

First time only, give the local D1 a schema and catalog:

```bash
npx wrangler d1 execute intake-db --local --file db/schema.sql
npx wrangler d1 execute intake-db --local --file db/seed_catalog.sql
npx wrangler d1 execute intake-db --local --command "INSERT INTO user_settings (user_key) VALUES ('shared')"
```

## Build and deploy

```bash
npm run build          # Angular build to dist/intake-tracker/browser
npm run deploy         # build, then wrangler deploy
npm run db:migrate     # apply pending files in db/migrations to production
npm run types          # regenerate worker-configuration.d.ts for editor types
```

Push to `main` and [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) does the same:
`npm ci`, build, apply migrations, `wrangler deploy`. It needs the `CLOUDFLARE_API_TOKEN`
repository secret. The workflow prints the token's length and charset (never the value) so a bad
paste diagnoses itself.

**The Worker name is load bearing.** The route `intake.camozeroday.dev/*` binds to the script
named `intake-tracker`. To try a build without touching production:

```bash
npx wrangler deploy --name intake-tracker-next
```

## API

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/catalog` | Active drinks, cached for an hour |
| GET | `/api/logs?date=YYYY-MM-DD` | Entries for one day, newest first |
| POST | `/api/logs` | Add an entry. `catalogId` fills brand and name; custom entries send them |
| DELETE | `/api/logs/:id` | Remove an entry |
| GET, PUT | `/api/settings` | Daily targets |
| GET | `/api/summary?from=&to=` | Per day totals for the chart |
| GET | `/api/health` | Liveness |

Inputs are validated against the same limits the schema enforces. A day is capped at 300
entries, which is the only real guard a public log has against someone filling it.

## Database

`db/schema.sql` is the production shape. `db/seed_catalog.sql` is the catalog, 147 drinks with
a source and a verified date on each. `db/migrations/` holds wrangler migrations starting at
`0011`, because `0001` through `0010` are already recorded as applied on the production database
from the first version of this app and their files were lost. Never reuse those names.

`0011_shared_public_log.sql` is the one that made the log shared. It re-keys every row to
`shared` and deletes the two account rows that carried email addresses.

## History

The first version was built in August 2026 without a repository and gated behind Cloudflare
Access. When it came time to make it installable, the source turned out to be unrecoverable:
Cloudflare does not return a deployed Worker's script to an API token, and the assets sat behind
the login. It was rebuilt here on 2026-09-03 against the schema read back from D1, and the Access
policy was removed at cutover.
