# Syncing the fork with upstream

This fork tracks `pingdotgg/t3code`. Upstream moves by hundreds of commits a day, so a sync is a merge of `upstream/main` into a branch cut from `origin/main`, done often enough that it stays small. A scheduled task runs it weekly; this page is what that task, or you, follows.

## Run a sync

1. `git fetch upstream origin`. Work in a new worktree next to the checkout, never in a checkout someone is using: `git worktree add -b upstream-sync/<yyyymmdd> ../t3code-upstream-sync-<yyyymmdd> origin/main`, then `vp i`.
2. `git merge --no-commit --no-ff upstream/main`. Merge, do not rebase: the fork's history is already public and a rebase would rewrite it.
3. Resolve conflicts (below), then commit the merge. The pre-commit hook typechecks the staged files, so its failures are a to-do list.
4. Run `vp run check:changed upstream/main`. Once the merge is committed, upstream's tip is the base, so it checks only the fork's own footprint: format, lint, knip, typecheck of affected packages and dependents, the tests beside changed files, and the i18n catalogs. `git diff --name-only upstream/main...HEAD` lists that footprint.
5. Push the branch and open a **draft** PR against `origin/main`. Do not merge it. A human merges.

If nothing conflicts and the gate passes, say so in one line. If a decision is the maintainer's, end the PR description with a `Needs you:` line.

## Resolving conflicts

Take upstream's structure and re-apply the fork's behavior on top. Do not keep the fork's older shape of code upstream has since reshaped.

- **A fork edit sits in code upstream deleted or rewrote.** Read what upstream did, then port the fork's intent. A dropped test is usually upstream's deliberate cleanup; re-add only the fork's own assertions.
- **Generated files** (`pnpm-lock.yaml`, `routeTree.gen.ts`, i18n catalogs) are never hand-merged. Start from upstream's copy, run `vp i`, regenerate the route tree, and merge each catalog by key (`vp run i18n:generate` in `apps/web` and `apps/mobile`, then `vp run i18n:check`).
- **Catalog keys are hashes of the English message and the hash scheme changes between GT versions.** When fork keys come back as English seeds, carry their translations over by matching the old English text, and translate any new locale. Do not leave English seeds.
- **The compile errors are the compatibility test.** Upstream renames and removes APIs the fork's files use. Fix the fork's call sites; do not add shims for upstream.

## What the fork must keep working

The README's `## In this fork` list is the contract. After a sync, every bullet should still be true, and a bullet whose behavior upstream now ships is removed. Each bullet has tests beside its code, which `check:changed` runs. When upstream adds a locale, add its ask-phrase table (`packages/shared/src/asks/askPhrases`).
