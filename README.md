# Intake Tracker

Personal caffeine and sugar tracker. Live at **https://intake.camozeroday.dev**, behind
Cloudflare Access.

## Read this before you deploy anything

**The application source is not in this repository, and it is not recoverable from Cloudflare.**

The app was built in August 2026 without a repository. It runs as a deployed Cloudflare Worker,
and Cloudflare will not return a deployed script's contents to an API token
(`GET /workers/scripts/intake-tracker/content` answers `10405 Method not allowed for this
authentication scheme`). The static assets sit behind Access, so they cannot be fetched
anonymously either.

The practical consequence: **running `wrangler deploy` from this repository would replace the
live Worker with whatever is here.** Two people use this app. Do not deploy until the
application has actually been reimplemented and verified against a preview hostname.

What this repository holds today is the part that was genuinely at risk: the database shape and
the drink catalog. Both were read back out of the live D1 database on 2026-09-03.

## What is here

| Path | What it is |
| --- | --- |
| `db/schema.sql` | The production schema, read from `sqlite_master`. Not a guess. |
| `db/seed_catalog.sql` | All 147 catalog drinks as INSERT statements. Reference data only. |

`db/seed_catalog.sql` deliberately contains no personal data. `drink_logs` and `user_settings`
were not exported, because they hold consumption history and the account emails that identify it.

## How the deployed app is put together

Worker `intake-tracker`, compatibility date 2026-08-03, with these bindings:

| Binding | Type | Value |
| --- | --- | --- |
| `ASSETS` | assets | the static front end |
| `DB` | D1 | `56608cbc-f005-40ae-bf95-371916cfaf69` |
| `ENVIRONMENT` | plain text | `production` |
| `POLICY_AUD` | plain text | `12a58d8ee339e3e62cc2488944a61c8b1be20c4c18dd7e4fcddd57370d8416e9` |
| `TEAM_DOMAIN` | plain text | `https://osisekhomelab.cloudflareaccess.com` |

So the Worker does not merely sit behind Access, it validates the Access JWT itself using
`POLICY_AUD` and `TEAM_DOMAIN`. Any reimplementation has to keep doing that, or the API is open
to anyone who reaches the origin.

Identity is the Access email address, stored directly as `user_key`. There are two users and
ten logged entries. Both users have a caffeine target of 1000 mg and a sugar target of 50 g, which
matches the `0010_caffeine_target_1000.sql` migration.

The original project applied ten wrangler D1 migrations (`0001_initial.sql`, six seed batches
through `0009_seed_catalog_08.sql`, then `0010_caffeine_target_1000.sql`). Those files are lost.
`d1_migrations` in the live database still lists them, so a fresh migrations directory must not
reuse those names against the production database.

## If you rebuild it

1. Reimplement the Worker and front end against `db/schema.sql`. Keep the Access JWT validation.
2. Point `wrangler.jsonc` at the existing D1 database id above, so the data survives.
3. Deploy to a **separate** Worker name and hostname first. Verify against the real data.
4. Only then take over the `intake-tracker` name, which is what `intake.camozeroday.dev` binds to.

## PWA, and why it is not done yet

Making this installable on a phone needs a manifest, a service worker, and icons served from the
app's own origin, which means changing the deployed app. That is blocked on the same missing
source.

Worth deciding before it is built: the app is fully gated by Cloudflare Access, and an expired
Access session answers a fetch with a cross origin redirect to a login page. Inside an installed
standalone window that behaves badly, especially on iOS. If this becomes a PWA, either extend the
Access session lifetime substantially, or add an Access policy that bypasses the static shell
(`/manifest.webmanifest`, the service worker, and the icons) while keeping every `/api/` route
gated.
