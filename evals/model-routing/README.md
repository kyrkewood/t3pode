# Model routing

Checks how Auto's classifier sorts a thread's first message into the quick, standard and deep tiers. It runs the shipped routing prompt through the server's Codex text generation path, the same call a launch makes when the user picks Auto.

## Run

```sh
cd evals
pnpm model-routing --model <codex model> --out runs/routing
pnpm model-routing --model <codex model> --out runs/routing-new --baseline runs/routing/results.json
```

- It uses your local Codex login, like the server does.
- `--case <id>` limits the run. Repeat it for several cases. `--samples <n>` sets samples per case (default 3).
- A run writes `results.json` (each sample's tier and reason) and `summary.json` (pass or fail per case, with the baseline's tiers when given).
- The grader is automatic: a case fails when half or more of its samples land outside its `allowed` tiers. `run.test.ts` tests it.

Use the model you run text generation with, since that model classifies in the app. Fifteen cases at three samples is 45 short calls.

## Add a case

Add an entry to `cases.ts` with an `id`, a `source`, the first `message`, an optional `attachments` count, and `allowed`: every tier a careful engineer would accept. Keep `allowed` narrow for clear cases and wide for borderline ones, and add a control whenever you add a case that pushes the prompt one way.
