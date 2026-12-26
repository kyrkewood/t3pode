import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";

import { filterVisibleThreadListThreads } from "@t3tools/client-runtime/state/thread-list";

// Three threads failing alike is rarely a coincidence; two could be.
const MIN_INCIDENT_THREADS = 3;
// A provider outage or a bad credential keeps failing runs for a while, so failures this close
// belong together. A longer quiet gap starts a new incident.
const MAX_FAILURE_GAP_MS = 30 * 60 * 1000;

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g;
const LONG_HEX = /\b[0-9a-f]{12,}\b/g;

export interface FailedThread {
  readonly thread: EnvironmentThreadShell;
  readonly threadKey: string;
  readonly failedAtMs: number;
}

export interface Incident {
  // Stable while the incident's earliest failure stands, so a dismissal sticks.
  readonly key: string;
  readonly providerName: string | null;
  readonly message: string;
  readonly threads: readonly FailedThread[];
  readonly since: string;
}

/** Failures that differ only in numbers or ids ("waited 3m", a session id) share a signature. */
function failureSignature(thread: EnvironmentThreadShell): string | null {
  const runtime = thread.runtime;
  const message = runtime?.lastError?.trim();
  if (!runtime || !message) return null;
  const shape = message
    .toLowerCase()
    .replace(UUID, "#")
    .replace(LONG_HEX, "#")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .slice(0, 160);
  return [
    runtime.providerInstanceId,
    runtime.lastErrorClass ?? "",
    runtime.lastErrorCode ?? "",
    shape,
  ].join("|");
}

/**
 * Threads that stopped on the same failure around the same time, one incident per failure. A
 * usage limit that has not reset yet is left to limit recovery, which resumes it at the reset.
 */
export function deriveIncidents(input: {
  readonly threads: readonly EnvironmentThreadShell[];
  readonly delegatedUnderParent: ReadonlySet<string>;
  readonly hiddenThreadKeys: ReadonlySet<string>;
  readonly dismissedIncidentKeys: ReadonlySet<string>;
  readonly now: string;
}): Incident[] {
  const nowMs = Date.parse(input.now);
  const bySignature = new Map<string, FailedThread[]>();
  for (const thread of filterVisibleThreadListThreads(input.threads, {
    delegatedUnderParent: input.delegatedUnderParent,
  })) {
    const threadKey = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    const failedAtMs = Date.parse(thread.latestRun?.completedAt ?? "");
    const signature = failureSignature(thread);
    if (
      thread.runtime?.status !== "failed" ||
      thread.latestRun?.status !== "failed" ||
      signature === null ||
      Number.isNaN(failedAtMs) ||
      thread.deletedAt !== null ||
      thread.settledOverride === "settled" ||
      input.hiddenThreadKeys.has(threadKey) ||
      effectiveSnoozed(thread, { now: input.now })
    ) {
      continue;
    }
    const resetMs = Date.parse(thread.runtime.usageLimitResetAt ?? "");
    if (thread.runtime.lastErrorClass === "usage_limit" && resetMs > nowMs) continue;
    const members = bySignature.get(signature);
    if (members === undefined) bySignature.set(signature, [{ thread, threadKey, failedAtMs }]);
    else members.push({ thread, threadKey, failedAtMs });
  }

  const incidents: Incident[] = [];
  for (const [signature, members] of bySignature) {
    members.sort((a, b) => a.failedAtMs - b.failedAtMs);
    let run: FailedThread[] = [];
    const flush = () => {
      if (run.length < MIN_INCIDENT_THREADS) return;
      const first = run[0]!;
      const last = run[run.length - 1]!;
      const since = new Date(first.failedAtMs).toISOString();
      const key = `${signature}@${since}`;
      if (input.dismissedIncidentKeys.has(key)) return;
      incidents.push({
        key,
        providerName: last.thread.runtime?.providerName ?? null,
        message: last.thread.runtime?.lastError ?? "",
        threads: run,
        since,
      });
    };
    for (const member of members) {
      const previous = run[run.length - 1];
      if (previous !== undefined && member.failedAtMs - previous.failedAtMs > MAX_FAILURE_GAP_MS) {
        flush();
        run = [];
      }
      run.push(member);
    }
    flush();
  }
  // The incident touching the most threads leads; ties go to the newer failure.
  return incidents.sort(
    (a, b) =>
      b.threads.length - a.threads.length ||
      Date.parse(b.since) - Date.parse(a.since) ||
      a.key.localeCompare(b.key),
  );
}
