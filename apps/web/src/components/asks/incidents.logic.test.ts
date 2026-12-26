import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { describe, expect, it } from "vite-plus/test";

import { makeThreadFixture, type ThreadFixtureOverrides } from "../../test-fixtures";
import { deriveIncidents } from "./incidents.logic";

const NOW = "2026-03-09T12:00:00.000Z";
const environmentId = EnvironmentId.make("environment-test");
const NO_RESPONSE = (wait: number) =>
  `API Error: No response from API (waited ${wait}m, then 10m on the retry).`;

const minutesAgo = (minutes: number) => new Date(Date.parse(NOW) - minutes * 60_000).toISOString();

interface FailureOptions {
  readonly message?: string;
  readonly provider?: string;
  readonly errorClass?: "provider_error" | "usage_limit";
  readonly resetAt?: string | null;
  readonly code?: string;
}

function failed(
  id: string,
  completedMinutesAgo: number,
  options: FailureOptions = {},
  overrides: ThreadFixtureOverrides = {},
) {
  const provider = ProviderInstanceId.make(options.provider ?? "claudeAgent");
  return makeThreadFixture({
    id: ThreadId.make(id),
    environmentId,
    providerInstanceId: provider,
    runtime: {
      status: "failed",
      activeRunId: null,
      providerInstanceId: provider,
      providerName: "Claude",
      lastError: options.message ?? NO_RESPONSE(3),
      lastErrorClass: options.errorClass ?? "provider_error",
      lastErrorCode: options.code ?? "api_error",
      usageLimitResetAt: options.resetAt ?? null,
      updatedAt: minutesAgo(completedMinutesAgo),
    },
    latestRun: {
      runId: `run-${id}` as never,
      status: "failed",
      assistantMessageId: null,
      requestedAt: null,
      startedAt: null,
      completedAt: minutesAgo(completedMinutesAgo),
    },
    ...overrides,
  });
}

function derive(
  threads: ReturnType<typeof failed>[],
  hidden: string[] = [],
  dismissed: string[] = [],
) {
  return deriveIncidents({
    threads,
    delegatedUnderParent: new Set(),
    hiddenThreadKeys: new Set(hidden),
    dismissedIncidentKeys: new Set(dismissed),
    now: NOW,
  });
}

describe("deriveIncidents", () => {
  it("groups threads that stopped on the same failure, ignoring numbers in the message", () => {
    const incidents = derive([
      failed("a", 50, { message: NO_RESPONSE(3) }),
      failed("b", 45, { message: NO_RESPONSE(5) }),
      failed("c", 40, { message: NO_RESPONSE(12) }),
    ]);
    expect(incidents).toHaveLength(1);
    expect(incidents[0]!.threads.map(({ thread }) => thread.id)).toEqual(["a", "b", "c"]);
    expect(incidents[0]!.providerName).toBe("Claude");
  });

  it("needs three threads", () => {
    expect(derive([failed("a", 50), failed("b", 45)])).toEqual([]);
  });

  it.each<[string, FailureOptions]>([
    ["another provider", { provider: "codex" }],
    ["another failure class", { errorClass: "usage_limit" }],
    ["another message", { message: "Claude could not authenticate." }],
  ])("keeps a failure from %s out of the group", (_label, options) => {
    expect(derive([failed("a", 50), failed("b", 45), failed("c", 40, options)])).toEqual([]);
  });

  it("starts a new incident after a long quiet gap", () => {
    const incidents = derive([
      failed("a", 300),
      failed("b", 299),
      failed("c", 298),
      failed("d", 50),
      failed("e", 49),
    ]);
    expect(incidents.map(({ threads }) => threads.length)).toEqual([3]);
  });

  it.each<[string, ThreadFixtureOverrides]>([
    ["is settled", { settledOverride: "settled" }],
    ["is archived", { archivedAt: "2026-03-09T11:00:00.000Z" }],
    // A snooze set before the failure would be woken by it, so this one follows the failure.
    [
      "was snoozed after failing",
      { snoozedUntil: "2099-01-01T00:00:00.000Z", snoozedAt: minutesAgo(1) },
    ],
  ])("leaves out a thread that %s", (_label, overrides) => {
    expect(derive([failed("a", 50), failed("b", 45), failed("c", 40, {}, overrides)])).toEqual([]);
  });

  it("leaves a usage limit to limit recovery until its reset has passed", () => {
    const limited = (id: string, minutes: number, resetAt: string | null) =>
      failed(id, minutes, { errorClass: "usage_limit", message: "Rate limit reached.", resetAt });
    const future = new Date(Date.parse(NOW) + 3_600_000).toISOString();
    expect(
      derive([limited("a", 50, future), limited("b", 45, future), limited("c", 40, future)]),
    ).toEqual([]);
    expect(
      derive([
        limited("a", 50, minutesAgo(10)),
        limited("b", 45, minutesAgo(10)),
        limited("c", 40, null),
      ]),
    ).toHaveLength(1);
  });

  it("skips threads the tag filter hides and incidents the user dismissed", () => {
    const threads = [failed("a", 50), failed("b", 45), failed("c", 40)];
    const [incident] = derive(threads);
    expect(derive(threads, [incident!.threads[0]!.threadKey])).toEqual([]);
    expect(derive(threads, [], [incident!.key])).toEqual([]);
  });

  it("leads with the incident touching the most threads", () => {
    const incidents = derive([
      failed("a", 50, { message: "One." }),
      failed("b", 49, { message: "One." }),
      failed("c", 48, { message: "One." }),
      failed("d", 40, { message: "Two." }),
      failed("e", 39, { message: "Two." }),
      failed("f", 38, { message: "Two." }),
      failed("g", 37, { message: "Two." }),
    ]);
    expect(incidents.map(({ threads }) => threads.length)).toEqual([4, 3]);
  });
});
