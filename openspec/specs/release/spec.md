# release Specification

## Purpose
TBD - created by archiving change party-games-rebuild. Update Purpose after archive.
## Requirements
### Requirement: CI workflow
`.github/workflows/ci.yml` (workflow `ci`) SHALL run on pull requests and pushes to `main` with `contents: read` and
call `.github/workflows/gate.yml` from its job `checks`; the gate's job `build-and-test` SHALL be the check
`checks / build-and-test`. It SHALL run on `["self-hosted","homelab-check"]` for pull requests and on `ubuntu-24.04`
for pushes to `main`. A newer run for the same pull request SHALL cancel the one still running (concurrency group
`ci-…`); push runs SHALL NOT be cancelled. The gate SHALL pin `PORT=4700` for the e2e workers, run `npm run check`,
`npm run package`, `npm run test:unit`, verify the tarball's sha256, run every e2e test except `@nightly` against the
unpacked tarball (`E2E_APP_DIR`) with the `list` and `html` reporters, upload `playwright-report/` and `test-results/`
only when a step fails, and upload the tarball and checksum as the `release-tarball` artifact; the app SHALL be built
exactly once per gate run. The file names `ci.yml`, `gate.yml`, `release.yml`, the artifact name `release-tarball` and
the `security-baseline` job SHALL stay, so `release.yml` finds the push run by `--workflow ci.yml` unchanged. `ci.yml`
SHALL call the `Rue-Asha/ci` security-baseline workflow pinned by commit SHA. Every `uses:` SHALL be pinned to a full
commit SHA with the version in a comment, every `actions/checkout` SHALL set `persist-credentials: false`, and no
dependency cache SHALL be used.

#### Scenario: Workflow actions are pinned to commit SHAs
- **WHEN** every workflow file under `.github/workflows/` is read
- **THEN** the files are `ci.yml`, `gate.yml`, `nightly.yml` and `release.yml`, each `uses:` of a remote action or workflow ends in `@<40 hex chars> # v…`, each `actions/checkout` step sets `persist-credentials: false`, and no step uses a `cache:` input
- **proof:** unit

#### Scenario: The check is named checks / build-and-test
- **WHEN** `ci.yml` and `gate.yml` are read
- **THEN** `ci.yml` is named `ci` and its job `checks` calls `./.github/workflows/gate.yml`, its `security-baseline` job is unchanged, and the gate's only job has id and name `build-and-test`; no job is named `ci` any more
- **proof:** unit

#### Scenario: Release still finds the push run
- **WHEN** `ci.yml`, `gate.yml` and `release.yml` are read
- **THEN** the concurrency group still starts with `ci-`, the gate's `release-tarball` upload step has no `if:` condition, and `release.yml` still looks the run up with `--workflow ci.yml --event push` and downloads `release-tarball`
- **proof:** unit

#### Scenario: A failed run uploads the report and traces
- **WHEN** `gate.yml` is read
- **THEN** the e2e step asks Playwright for the `list` and `html` reporters, and after it a pinned `actions/upload-artifact` step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A green run uploads no report
- **WHEN** `gate.yml` is read
- **THEN** the report upload step's only condition is `failure()`, so a green run skips it, and no other step uploads `playwright-report/` or `test-results/`
- **proof:** unit

#### Scenario: PR and push runs skip nightly tests
- **WHEN** `gate.yml` is read
- **THEN** its e2e step runs the suite with `--grep-invert @nightly` and no other filter
- **proof:** unit

#### Scenario: CI pins the e2e port
- **WHEN** `gate.yml` and `nightly.yml` are read
- **THEN** both set `PORT` to `4700` for the job that runs e2e
- **proof:** unit

#### Scenario: CI is green on the change's PR
- **WHEN** the change's pull request is opened on GitHub
- **THEN** the `checks / build-and-test` check and the `security-baseline` jobs pass and a `release-tarball` artifact is uploaded
- **proof:** manual (runs on GitHub; the change's own PR shows the checks green)

#### Scenario: A red CI run has a downloadable trace
- **WHEN** a CI run of this repo goes red in the e2e step
- **THEN** its run page offers the `playwright-report` artifact, and the trace of the failed test opens in the Playwright trace viewer
- **proof:** manual (runs on GitHub; read from the first red run after the change, otherwise from the workflow at Gate 2)

#### Scenario: Push to main runs on a GitHub-hosted runner
- **WHEN** a commit is pushed to `main`
- **THEN** the `build-and-test` job of its run reports the `ubuntu-24.04` runner and uploads `release-tarball`
- **proof:** manual (runs on GitHub after merge; the run's job page shows the runner)

#### Scenario: Superseded PR run is cancelled
- **WHEN** a second commit is pushed to a pull request branch while its `ci` run is still running
- **THEN** the earlier run ends as cancelled and the new run starts
- **proof:** manual (runs on GitHub; seen when a fixer pushes to the change's PR, otherwise read from the concurrency block)

#### Scenario: Gate builds once
- **WHEN** the gate job runs
- **THEN** its log shows exactly one `vite build` before the e2e step
- **proof:** manual (CI log; read on the change's PR run)

#### Scenario: PR e2e step is under 400 seconds
- **WHEN** the e2e step durations of the first 5 PR runs on the homelab runner after the merge are read, none of them taken while the other three repos' PRs run at once
- **THEN** their median is at most 400 s and the p90 of the whole run is at most 20 min
- **proof:** manual (post-merge measurement over 5 PRs; read-only `gh run view` timings)

#### Scenario: No ruleset needs changing
- **WHEN** `gh api repos/Rue-Asha/Rues-Arcade/rulesets/24514889` is read
- **THEN** its rules are `deletion`, `non_fast_forward` and `pull_request` with no `required_status_checks`, so no required check refers to `ci / ci`
- **proof:** manual (read-only API call at Gate 2; S16 does not apply to this repo)

### Requirement: Release workflow
`.github/workflows/release.yml` SHALL run on `v*` tags, check that the tag equals `v` + `package.json`
version, wait for the `ci` run that the push of the tagged commit to `main` started and require it to succeed, and
publish a GitHub release with the tarball and its sha256 that this run uploaded, with build provenance attested. It
SHALL NOT build or test the app again.

#### Scenario: Tag does not match the version
- **WHEN** a tag `v9.9.9` is pushed while `package.json` says `0.1.0`
- **THEN** the `check-tag` job fails and no release is published
- **proof:** manual (runs on GitHub on a tag push; tagging is manual and outside this change)

#### Scenario: Tagged commit has no green push run
- **WHEN** a tag is pushed on a commit that has no `ci` push run on `main`, or whose run failed
- **THEN** the `check-tag` job fails with an error naming the commit and no release is published
- **proof:** manual (runs on GitHub on a tag push; tagging is manual and outside this change)

#### Scenario: Release publishes the tested tarball
- **WHEN** the version tag is pushed on a merged `main` commit whose `ci` push run is green
- **THEN** the release holds the tarball and `.sha256` from that run's `release-tarball` artifact, and the release
  run contains no gate job
- **proof:** manual (runs on GitHub at the next release; the checksum on the release equals the artifact's)

### Requirement: Package script
`npm run package` SHALL build the app and write `dist/rues-arcade-<version>.tgz` plus
`dist/rues-arcade-<version>.tgz.sha256`, the tarball containing a runnable server (build output, migrations,
production `package.json`, lockfile).

#### Scenario: Package produces a verifiable tarball
- **WHEN** `npm run package` runs
- **THEN** `dist/` holds the tgz and a `.sha256` file that `sha256sum -c` accepts
- **proof:** unit

### Requirement: Server runtime configuration
The production server SHALL read `PORT`, `HOST`, `DATABASE_PATH` and `PROTOCOL_HEADER`, create the
database's directory if it is missing, and apply the package's `migrations/` on start whatever its working
directory. `package.json` SHALL declare
`engines.node >=22.18`.

#### Scenario: Missing database directory is created
- **WHEN** the server starts with `DATABASE_PATH` pointing into a directory that does not exist
- **THEN** the directory and database file are created and migrations are applied
- **proof:** unit

#### Scenario: Server starts from any working directory
- **WHEN** the built server is started with a working directory other than the package root
- **THEN** it applies the migrations and `GET /healthz` returns 200
- **proof:** e2e

### Requirement: Health check
`GET /healthz` SHALL return 200 when the database answers a query, and a non-200 status otherwise.

#### Scenario: Healthy server
- **WHEN** `GET /healthz` is requested on a running server with a working database
- **THEN** the response status is 200
- **proof:** e2e

#### Scenario: Unhealthy database
- **WHEN** the database cannot be queried
- **THEN** `GET /healthz` returns a non-200 status
- **proof:** unit

### Requirement: Harness declaration
`AGENTS.md` SHALL contain `## Harness` declaring proof, proof-full, run, package, `ship: merge` and `release: tag`,
followed by the e2e paragraph: the projects and their `@phone`/`@both` tags, the per-worker server fixture with
`.e2e/<port>.db` and the worker counts, CI retries and traces, the proxy header, the `data-hydrated` wait, no fixed
waits (`stays`, `calm`, fake clock then poll), the `@smoke`/`@nightly` tiers and `nightly.yml`, the `component` test
project and the coverage commands. The README SHALL describe the same e2e setup and the coverage commands.

#### Scenario: Harness declared with merge and tag policy
- **WHEN** `AGENTS.md` is read
- **THEN** its `## Harness` section lists `proof`, `proof-full`, `run`, `package`, `ship: merge` and `release: tag`, and the e2e paragraph names the tags, the per-worker fixture, the worker counts, CI retries and traces, the waits, the tiers, the component project and the coverage commands
- **proof:** manual (documentation; checked by reading the file at Gate 2)

### Requirement: Version 0.7.5
`package.json` and `package-lock.json` SHALL carry version 0.7.5. After the change is merged, tag `v0.7.5` SHALL be
pushed so the release workflow publishes `rues-arcade-0.7.5.tgz` with its sha256 and the bump job opens the pin PR in
Homelab-Managment.

#### Scenario: Package and lockfile carry 0.7.5
- **WHEN** `package.json` and `package-lock.json` (root and `packages[""]`) are read
- **THEN** all three versions are "0.7.5"
- **proof:** unit

#### Scenario: Release v0.7.5 published
- **WHEN** tag `v0.7.5` is pushed on the merged `main`
- **THEN** the release workflow passes `check-tag`, `publish` and `bump`, and a GitHub release v0.7.5 holds `rues-arcade-0.7.5.tgz` and its `.sha256`
- **proof:** manual (runs on GitHub after the ship-time tag push; post-merge checklist)

### Requirement: Nightly e2e workflow
`.github/workflows/nightly.yml` SHALL run on the cron `47 3 * * *` and on `workflow_dispatch` with
`permissions: contents: read`, on `["self-hosted","homelab-check"]` with `PORT=4700`, in one job `nightly-e2e` that
builds the app and runs every e2e test including `@nightly` with the `list` and `html` reporters, uploading
`playwright-report/` and `test-results/` only when it fails. Its actions SHALL be pinned like the other workflows,
with `persist-credentials: false` and no cache. A red nightly SHALL only show in the Actions tab: it opens no pull
request or issue and blocks no PR. `.github/actionlint.yaml` SHALL declare the `homelab-check` runner label.

#### Scenario: Nightly runs every e2e test
- **WHEN** `nightly.yml` is read
- **THEN** it triggers on `schedule` with `47 3 * * *` and on `workflow_dispatch`, its one job `nightly-e2e` runs on `self-hosted` and `homelab-check`, its e2e step has no `--grep` or `--grep-invert`, and a pinned upload step with `if: failure()` uploads `playwright-report/` and `test-results/`
- **proof:** unit

#### Scenario: A red nightly opens nothing
- **WHEN** `nightly.yml` is read
- **THEN** its only permission is `contents: read`, no step calls `gh` or an action that opens a pull request or issue, and `ci.yml` does not depend on it
- **proof:** unit

#### Scenario: Nightly ran green once
- **WHEN** `nightly.yml` is dispatched on `main` after the merge
- **THEN** the run finishes green and its e2e step lists the `@nightly` tests as passed
- **proof:** manual (runs on GitHub; `gh workflow run nightly.yml` after the merge, post-merge checklist)

### Requirement: Release runbook
`docs/release.md` SHALL describe how a release is cut (bump the version in the change, merge, tag `v<version>` on the
merge commit, `release.yml` check-tag → publish → bump, artifact expiry after 90 days), name the check
`checks / build-and-test`, show the live `main` ruleset (id 24514889, no required checks) and the JSON a later
ruleset change would apply (required `checks / build-and-test` and `security-baseline / {workflow-lint,secret-scan,dependency-review}`,
`integration_id` 15368; not applied by this change), explain the CI `PORT=4700` pin against the homelab runners'
`4173+index` ports and the local `5400+10·n` unit ports, and hold the post-merge checklist with each outward step
marked ⚠ and its exact command. The README SHALL link to it.

#### Scenario: Runbook names the new check
- **WHEN** `docs/release.md` is read
- **THEN** its ruleset JSON requires the context `checks / build-and-test` with `integration_id` 15368, its text names `checks / build-and-test` and `PORT=4700`, and `ci / ci` appears nowhere
- **proof:** unit

#### Scenario: Runbook lists the post-merge steps
- **WHEN** `docs/release.md` is read
- **THEN** it lists the tag push and release watch, the nightly dispatch, the read-only ruleset check and the 5-PR timing measurement in order, each outward step with ⚠ and its exact command
- **proof:** manual (documentation; checked by reading the file at Gate 2)

