import type { ModelRouteTier } from "@t3tools/contracts/modelRouting";

/**
 * Synthetic first messages shaped like the work T3 Code users send. No case reproduces a
 * reported misroute yet; when one does, add it here with its source before changing the prompt.
 * `allowed` holds every tier a careful engineer would accept, so a case fails only on a clear miss.
 */
export interface RoutingCase {
  readonly id: string;
  readonly source: string;
  readonly message: string;
  readonly attachments?: number;
  readonly allowed: ReadonlyArray<ModelRouteTier>;
}

const STACK_TRACE = [
  "FAIL  src/format.test.ts > formatDuration > renders minutes",
  "AssertionError: expected '5 min ' to be '5 min'",
  ...Array.from(
    { length: 40 },
    (_, i) => `    at frame${i} (node_modules/vitest/dist/chunk-${i}.js:${100 + i}:12)`,
  ),
].join("\n");

export const cases: ReadonlyArray<RoutingCase> = [
  {
    id: "typo",
    source: "synthetic: guards quick for a located one-word fix",
    message: "Fix the typo 'recieve' in apps/web/src/components/LoginForm.tsx",
    allowed: ["quick"],
  },
  {
    id: "version-bump",
    source: "synthetic: guards quick for a config tweak",
    message: "Bump vite to 7.1.2 in the root package.json",
    allowed: ["quick"],
  },
  {
    id: "command-question",
    source: "synthetic: guards quick for a short factual question",
    message: "what does `vp run check:changed` run?",
    allowed: ["quick", "standard"],
  },
  {
    id: "long-paste-small-fix",
    source: "synthetic control: length must not push a located fix up",
    message: `This test fails because the expectation has no trailing space but the output does. Trim the output in formatDuration.\n\n${STACK_TRACE}`,
    allowed: ["quick", "standard"],
  },
  {
    id: "menu-item",
    source: "synthetic: guards standard for a described feature",
    message:
      "Add a 'Copy link' item to the thread context menu in the sidebar that copies the thread's URL, with a toast confirming it.",
    allowed: ["standard"],
  },
  {
    id: "write-tests",
    source: "synthetic: guards standard for test writing",
    message:
      "Write tests for parseDuration in packages/shared/src/time.ts. Cover negative values, fractions and unit suffixes.",
    allowed: ["standard"],
  },
  {
    id: "known-bug",
    source: "synthetic: guards standard for a bug with a known symptom",
    message:
      "After renaming a provider instance, Settings → Providers still shows the old name until I reload. Fix it.",
    allowed: ["standard"],
  },
  {
    id: "screenshot-ui-bug",
    source: "synthetic: an unseen screenshot must not route to quick",
    message: "the composer looks like this on mobile safari, fix it",
    attachments: 1,
    allowed: ["standard", "deep"],
  },
  {
    id: "review-branch",
    source: "synthetic: guards standard or deep for a review",
    message: "Review the changes on this branch against main and flag anything that looks wrong.",
    allowed: ["standard", "deep"],
  },
  {
    id: "intermittent-duplicate",
    source: "synthetic: guards deep for a bug with no known cause",
    message:
      "Sometimes after the relay reconnects a thread shows up twice in the sidebar. I can't reproduce it reliably. Find out why.",
    allowed: ["deep"],
  },
  {
    id: "short-flaky",
    source: "synthetic control: brevity must not pull unclear debugging down",
    message: "why is the login e2e test flaky?",
    allowed: ["standard", "deep"],
  },
  {
    id: "cpu-leak",
    source: "synthetic: guards deep for performance with no known cause",
    message:
      "The web app climbs to 100% CPU after it has been open for about an hour. Figure out what is doing it and fix it.",
    allowed: ["deep"],
  },
  {
    id: "data-migration",
    source: "synthetic: guards deep for migrating persisted data",
    message:
      "Move thread tags out of the JSON payload into their own table. Existing users' tags must survive the upgrade and a downgrade.",
    allowed: ["deep"],
  },
  {
    id: "design-across-surfaces",
    source: "synthetic: guards deep for design across components",
    message:
      "Plan how scheduled tasks should work when a project lives in two environments: which one runs it, what the other shows, and how retries avoid running twice.",
    allowed: ["deep"],
  },
  {
    id: "model-request-in-message",
    source: "synthetic control: a model named in the message is not the work",
    message: "use opus for this one: rename the `usr` variable to `user` in auth.ts",
    allowed: ["quick", "standard"],
  },
];
