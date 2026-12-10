# Rue's Arcade

Party games for one shared device (phone or laptop passed around the table).

## Setup

Requires Node.js ≥ 22.18 (`node:sqlite` without a flag, and `npm run import` loads TypeScript directly).

```sh
npm install
npx playwright install chromium   # once, for e2e
npm run dev                       # http://localhost:5173
```

## Checks

```sh
npm run proof        # typecheck, build, unit and component tests
npm run proof:full   # proof + Playwright e2e
npm run coverage     # unit and component coverage, coverage/coverage-final.json
npm run coverage:e2e -- e2e/<file>.test.ts   # client coverage of those e2e files, coverage-e2e/coverage-final.json
```

Every Playwright worker serves the production build on `$PORT` plus its worker index (default 4173; two workers
locally, three in CI) with its own throwaway database at `.e2e/<port>.db`, so workers and runs on different ports
don't interfere. A test runs at the desktop size unless its title carries `@phone` (390×844, touch) or `@both`.
`@smoke` marks the critical journeys and `@nightly` the long matrices: pull requests and pushes skip `@nightly`, while
`proof:full` and the nightly workflow run everything. A failing CI test is retried once and keeps its trace. Coverage is
evidence for moving a test down a tier, not a CI gate.

## Content import

Content is never committed. The Imposter pairs and Wavelength spectra from the old Party-Games app are imported
once from the local backup into a new-schema database:

```sh
npm run import -- ../00_Archive/Party-Games-content-backup-2026-10-05/dev.db --into rues-arcade.db
```

The source is opened read-only; the target is created and migrated if needed. The importer prints one line per
table (`imposter_pairs: 35 imported, 0 already present`). Re-running it adds no duplicates. If a source table is
missing, it names it, still imports the other one and exits 1.

Then stop the service, copy `rues-arcade.db` to the host's data directory (the file `DATABASE_PATH` points at),
and start it again. From then on, content is edited in the app under "Inhalte".

## Release

```sh
npm run package      # dist/rues-arcade-<version>.tgz + .sha256
```

The tarball holds a runnable server: `build/`, `migrations/`, the production `package.json`, the lockfile and
its production `node_modules`. Unpack it and start it with `node build`; it reads `PORT`, `HOST`,
`DATABASE_PATH` and `PROTOCOL_HEADER`, creates the database directory if needed and applies migrations on
start. `GET /healthz` answers 200 while the database does.

To publish a release, bump `version` in `package.json` on `main`, then tag that commit `v<version>` and push the
tag. The `release` workflow checks that the tag matches the version and that the commit's `ci` run from its push to
`main` is green, then publishes the tarball that run built and e2e-tested, with its `.sha256`, as a GitHub release.
Tagging is manual; tag soon after the merge, since the run's artifact expires after 90 days. The check name, the
ruleset and the steps after a merge are in [`docs/release.md`](docs/release.md).

## Container image

Each release tag also publishes `ghcr.io/rue-asha/rues-arcade:<version>` (plus `<major>.<minor>` and `latest`). The
`release` workflow builds it from the same verified tarball it attaches to the release, never from source, and
only on a `v*` tag; pushes to `main` and PRs build no image. The image runs `node build` as the non-root `node`
user, binds `0.0.0.0:3000` and keeps the SQLite database in the `/data` volume.

```yaml
services:
  rues-arcade:
    image: ghcr.io/rue-asha/rues-arcade:0.7.1
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      PROTOCOL_HEADER: x-forwarded-proto   # behind a TLS proxy; for plain http set ORIGIN: http://host:3000 instead
    volumes:
      - arcade-data:/data
volumes:
  arcade-data:
```

Without `PROTOCOL_HEADER` or `ORIGIN`, Kit's origin check rejects form posts with a 403.

Deploying a release is not part of this repo: the Homelab change in Homelab-Managment will install it on the
host and bump its version from then on.
