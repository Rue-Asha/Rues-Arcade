# Release

## Cutting a release

1. Bump `version` in `package.json` and in `package-lock.json` (root and `packages[""]`) in the change itself:
   feature → minor, fix or tweak → patch.
2. Merge to `main`. No `ci` run starts on the merge commit; the PR's `checks / build-and-test` was the gate.
3. Tag the merge commit and push only that tag:

       git fetch
       git tag -a v<version> <merge-sha> -m "v<version>"
       git push origin v<version>

4. `release.yml` runs, all on `ubuntu-24.04`: `check-tag` (`scripts/release/check-tag.sh`: the tag equals `v` +
   `package.json` version and the tagged commit is an ancestor of `origin/main`), `build` (`npm ci`, `npm run package`,
   checksum, uploads `release-tarball` in the same run), `smoke` (`scripts/release/smoke.sh` boots the unpacked tarball
   with a temp `DATABASE_PATH` and needs `/healthz` 200 within 60 s), `publish` (that tarball and its `.sha256` as a
   GitHub release with provenance attestation, plus the container image built from the verified tarball, no rebuild
   from source), `bump` (opens the pin PR in Homelab-Managment, see its `docs/release-bump.md`).

A failed `check-tag`, `build` or `smoke` publishes nothing. Fix the cause, then delete the tag and push it again
(only after Rue's go); a tag that already has a release fails at `gh release create --verify-tag`.

## The check name

`ci.yml` (workflow `ci`) calls the job `checks`, which runs the job `build-and-test` of `gate.yml`; GitHub shows it as
`checks / build-and-test`. The other checks of a PR are `security-baseline / workflow-lint`,
`security-baseline / secret-scan` and `security-baseline / dependency-review`. `ci` runs on pull requests only; its `pick` job chooses
`["self-hosted","homelab-check"]` when the homelab runner is idle and `ubuntu-24.04` when it is busy, offline or missing; nothing runs on a push to `main`. `release.yml` does not depend on `ci`.

## The `main` ruleset

Live: ruleset `24514889` (`gh api repos/Rue-Asha/Rues-Arcade/rulesets/24514889`) holds `deletion`, `non_fast_forward`
and `pull_request` (no required approvals). It has no required status checks, so nothing pins a check name and the
rename to `checks / build-and-test` needs no ruleset change.

Not applied by any change so far: if a later change adds required checks, this is the body for it (the same
`pull_request` parameters as today, plus the four required contexts, strict):

```json
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "allowed_merge_methods": ["merge", "squash", "rebase"],
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_extra_approval_for_unattributed_changes": true,
        "require_last_push_approval": false,
        "required_approving_review_count": 0,
        "required_review_thread_resolution": false,
        "required_reviewers": []
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          { "context": "checks / build-and-test", "integration_id": 15368 },
          { "context": "security-baseline / workflow-lint", "integration_id": 15368 },
          { "context": "security-baseline / secret-scan", "integration_id": 15368 },
          { "context": "security-baseline / dependency-review", "integration_id": 15368 }
        ]
      }
    }
  ]
}
```

It would be sent with `gh api -X PUT repos/Rue-Asha/Rues-Arcade/rulesets/24514889 --input ruleset.json` (a ⚠ step,
only on Rue's go).

## Ports

The homelab check runners (`["self-hosted","homelab-check"]`) share one network namespace, and each runner instance
gets `PORT=4173+index`. The e2e workers take `PORT`, `PORT+1`, and so on, so a job on the default range lands on
another repo's server. `gate.yml` and `nightly.yml` therefore pin `PORT=4700` for this repo (Creative-Archive 4400,
Life-Manager 4500, Notes-Archive 4600, Cooking-Hub 4800). Locally, build units use `PORT=5400+10·n` so parallel
Playwright runs of different repos stay apart too.

## Post-merge checklist

Run in order after the merge. Each ⚠ step leaves the machine and needs Rue's go; `git push` is Rue's.

1. Read-only: the merge started no `ci` run:

       gh run list --repo Rue-Asha/Rues-Arcade --workflow ci.yml --commit <merge-sha> --json databaseId

   It returns `[]`.

2. ⚠ Tag `v0.7.7`, then Rue pushes it:

       git -C /home/Rue/Repos/RA-Echosystem/Rues-Arcade fetch origin && git -C /home/Rue/Repos/RA-Echosystem/Rues-Arcade tag -a v0.7.7 <merge-sha> -m v0.7.7
       ! git -C /home/Rue/Repos/RA-Echosystem/Rues-Arcade push origin v0.7.7

   Watch the release run; `check-tag`, `build`, `smoke`, `publish` and `bump` must be green:

       gh run watch $(gh run list --repo Rue-Asha/Rues-Arcade --workflow release.yml --limit 1 --json databaseId --jq '.[0].databaseId') --repo Rue-Asha/Rues-Arcade --exit-status
       gh release view v0.7.7 --repo Rue-Asha/Rues-Arcade

   The release lists `rues-arcade-0.7.7.tgz` and its `.sha256`.

3. ⚠ Dispatch the nightly once and watch it; it must be green with the `@nightly` tests passed in the e2e step:

       gh workflow run nightly.yml --repo Rue-Asha/Rues-Arcade --ref main
       gh run watch $(gh run list --repo Rue-Asha/Rues-Arcade --workflow nightly.yml --limit 1 --json databaseId --jq '.[0].databaseId') --repo Rue-Asha/Rues-Arcade --exit-status

4. Read-only: the ruleset still needs no change:

       gh api repos/Rue-Asha/Rues-Arcade/rulesets/24514889 --jq '[.rules[].type]'

   It returns `["deletion","non_fast_forward","pull_request"]`.

5. Read-only, after 5 PR runs on the homelab runner that did not overlap the other repos' PR runs: per run

       gh run view <id> --repo Rue-Asha/Rues-Arcade --json jobs --jq '.jobs[] | select(.name|test("build-and-test")) | .steps[] | select(.name|test("e2e")) | [.startedAt,.completedAt]'

   The median of the e2e step must be at most 400 s, and the p90 of the whole run at most 20 min. Above that, the next
   lever is moving more behavioural e2e down to component tests, then `workers: 2` in CI.
