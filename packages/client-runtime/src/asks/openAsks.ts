import type { MessageId, ScheduledTaskId } from "@t3tools/contracts/baseSchemas";
import {
  isListedThreadLineage,
  type OrchestrationV2LatestVisibleMessageSummary,
} from "@t3tools/contracts/orchestrationV2";
import {
  detectAsk,
  extractMarkerBlock,
  extractNeedsYouLines,
  type DetectedAsk,
} from "@t3tools/shared/askDetection";
import * as DateTime from "effect/DateTime";

import { scopedThreadKey, scopeThreadRef } from "../environment/scoped.ts";
import type { EnvironmentThreadShell } from "../state/models.ts";
import { resolveThreadListRowStatus, threadHasUnseenCompletion } from "../state/threadList.ts";
import { effectiveSnoozed } from "../state/threadSettled.ts";

export type OpenAskKind =
  | "input"
  | "approval"
  | "marked"
  | "plan"
  | "guest"
  | "failed"
  | "inferred"
  | "unread";

/** What a client's own status logic says about a thread: an ask, still working, or nothing. */
export type OpenAskStatus = OpenAskKind | "busy" | null;

// Answering unblocks the agent, so questions lead; unread output is the softest ask.
const KIND_RANK: Record<OpenAskKind, number> = {
  input: 0,
  approval: 1,
  marked: 2,
  plan: 3,
  guest: 4,
  failed: 5,
  inferred: 6,
  unread: 7,
};

// The ask sits at the end of an agent message, so keep the tail.
const CONTEXT_MAX_CHARS = 280;

/** Sent by "Go with recommendations"; the agent decides each ask the way it proposed. */
export const GO_WITH_RECOMMENDATIONS_MESSAGE =
  "Go with your recommendation on every open `Needs you:` item above. Where you named one, do that; " +
  "where you did not, pick the smallest option that changes the least behavior and say which you " +
  "picked. Re-check each item still applies before acting. Reply with one line per item saying what " +
  "you did. If one still needs a real decision, leave it as a `Needs you:` line.";

export type ReplySuggestion =
  | { readonly kind: "reply"; readonly text: string }
  | { readonly kind: "recommendations"; readonly text: string };

const MAX_AGENT_REPLIES = 3;

/**
 * One-tap replies for the composer: the agent's own `Reply:` lines, plus "Go with
 * recommendations" when it left `Needs you:` items. Empty unless the agent spoke last.
 */
export function replySuggestions(
  message: OrchestrationV2LatestVisibleMessageSummary | null,
): ReplySuggestion[] {
  if (message?.role !== "assistant") return [];
  const { needsYou, replies } = extractMarkerBlock(message.text);
  const suggestions: ReplySuggestion[] = replies
    .slice(0, MAX_AGENT_REPLIES)
    .map((text) => ({ kind: "reply", text }));
  if (needsYou.length > 0) {
    suggestions.push({ kind: "recommendations", text: GO_WITH_RECOMMENDATIONS_MESSAGE });
  }
  return suggestions;
}

export interface OpenAsk {
  readonly key: string;
  readonly thread: EnvironmentThreadShell;
  readonly kind: OpenAskKind;
  readonly since: string;
  readonly context: string | null;
  // The message an ask was read from, so "Not an ask" can dismiss it. Null when none applies.
  readonly messageId: string | null;
  // Each `Needs you:` line on its own, so a sweep's asks can be read as a list.
  readonly needsYouLines: readonly string[];
  // Set when a scheduled task sent the prompt this ask answers.
  readonly scheduledTaskId: ScheduledTaskId | null;
}

function askSince(thread: EnvironmentThreadShell, kind: OpenAskKind): string {
  const request = thread.source.pendingRuntimeRequest;
  if (kind === "input") {
    if (thread.pendingUserInputAt) return thread.pendingUserInputAt;
    if (request) return DateTime.formatIso(request.createdAt);
  }
  if (kind === "approval" && request) return DateTime.formatIso(request.createdAt);
  if (kind === "failed") return thread.runtime?.updatedAt ?? thread.updatedAt;
  return thread.latestRun?.completedAt ?? thread.updatedAt;
}

/** Unread output may turn out to hold an ask; structured kinds already say what is needed. */
function upgrade(kind: OpenAskKind, detected: DetectedAsk | null): OpenAskKind {
  return kind === "unread" && detected !== null ? detected.kind : kind;
}

function askContext(thread: EnvironmentThreadShell): string | null {
  const message = thread.source.latestVisibleMessage;
  if (message === null || message.role !== "assistant") return null;
  const text = message.text.replace(/\s+/g, " ").trim();
  if (text.length === 0) return null;
  return text.length > CONTEXT_MAX_CHARS ? `…${text.slice(-CONTEXT_MAX_CHARS).trimStart()}` : text;
}

function compareOpenAsks(a: OpenAsk, b: OpenAsk): number {
  return (
    KIND_RANK[a.kind] - KIND_RANK[b.kind] ||
    Date.parse(a.since) - Date.parse(b.since) ||
    a.key.localeCompare(b.key)
  );
}

/**
 * One ask per thread: the shell carries a single pending request, so a thread with an approval
 * and a question lists only the first the client's status would show. Callers pass only the
 * threads their list shows, and say through `statusOf` what their status logic makes of each.
 */
export function deriveOpenAsks(input: {
  readonly threads: readonly EnvironmentThreadShell[];
  readonly statusOf: (thread: EnvironmentThreadShell) => OpenAskStatus;
  readonly hiddenThreadKeys: ReadonlySet<string>;
  // Messages the user marked "Not an ask"; they stop counting as marked or inferred asks.
  readonly dismissedMessageIds: ReadonlySet<string>;
  readonly now: string;
}): OpenAsk[] {
  const asks: OpenAsk[] = [];
  for (const thread of input.threads) {
    const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    if (
      thread.deletedAt !== null ||
      thread.settledOverride === "settled" ||
      input.hiddenThreadKeys.has(key) ||
      effectiveSnoozed(thread, { now: input.now })
    ) {
      continue;
    }
    const status = input.statusOf(thread);
    // A thread that is working, connecting or waiting on a subthread is not at a stopping point.
    if (status === "busy") continue;
    const message = thread.source.latestVisibleMessage;
    const readable =
      message?.role === "assistant" && !input.dismissedMessageIds.has(message.id) ? message : null;
    const detected = readable === null ? null : detectAsk(readable.text);
    // The thread's own status says it needs nothing, so only an explicit line can add an ask.
    const kind =
      status === null
        ? detected?.kind === "marked"
          ? "marked"
          : undefined
        : upgrade(status, detected);
    if (kind === undefined) continue;
    const scheduledTaskId = thread.source.latestUserMessageScheduledTaskId ?? null;
    // A scheduled run that finished without asking anything has nothing for the user to do.
    if (scheduledTaskId !== null && kind === "unread") continue;
    const fromMessage = kind === "marked" || kind === "inferred";
    asks.push({
      key,
      thread,
      kind,
      since:
        fromMessage && message ? DateTime.formatIso(message.updatedAt) : askSince(thread, kind),
      // A marked line is the exact ask; otherwise show the end of the message it came from.
      context: detected?.kind === "marked" ? detected.summary : askContext(thread),
      messageId: fromMessage && message ? message.id : null,
      needsYouLines:
        detected?.kind === "marked" && readable !== null ? extractNeedsYouLines(readable.text) : [],
      scheduledTaskId,
    });
  }
  return asks.sort(compareOpenAsks);
}

export interface OpenAskGroup {
  readonly groupKey: string;
  readonly asks: readonly OpenAsk[];
}

/** Groups keep ask order inside; groups lead with their most pressing ask. */
export function groupOpenAsks(
  asks: readonly OpenAsk[],
  groupKeyOf: (ask: OpenAsk) => string,
): OpenAskGroup[] {
  const groups = new Map<string, OpenAsk[]>();
  for (const ask of asks) {
    const groupKey = groupKeyOf(ask);
    const members = groups.get(groupKey);
    if (members === undefined) groups.set(groupKey, [ask]);
    else members.push(ask);
  }
  return [...groups.entries()]
    .map(([groupKey, members]) => ({ groupKey, asks: members }))
    .sort((a, b) => compareOpenAsks(a.asks[0]!, b.asks[0]!));
}

/** Scheduled runs get their own section, so a sweep's asks are dealt with in one place. */
export function splitScheduledAsks(asks: readonly OpenAsk[]): {
  readonly scheduled: readonly OpenAsk[];
  readonly other: readonly OpenAsk[];
} {
  return {
    scheduled: asks.filter((ask) => ask.scheduledTaskId !== null),
    other: asks.filter((ask) => ask.scheduledTaskId === null),
  };
}

/** Reads the mobile Chats list's own row status as an ask, so both agree on what needs the user. */
export function threadListAskStatus(thread: EnvironmentThreadShell): OpenAskStatus {
  switch (resolveThreadListRowStatus(thread)) {
    case "approval":
      return "approval";
    case "input":
    case "action":
      return "input";
    case "request":
      return "guest";
    case "failed":
      return "failed";
    // A usage-limited thread resumes on its own once the limit resets. A thread that is not
    // connected or still preparing has nothing to ask yet.
    case "limited":
    case "working":
    case "waiting":
    case "preparing":
    case "connecting":
    case "reconnecting":
    case "offline":
      return "busy";
    case "ready":
      if (thread.interactionMode === "plan" && thread.hasActionableProposedPlan) return "plan";
      return threadHasUnseenCompletion(thread) ? "unread" : null;
  }
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** The asks a mobile Chats list shows, split into scheduled runs and the rest. */
export function deriveThreadListAsks(threads: readonly EnvironmentThreadShell[], now: string) {
  const asks = deriveOpenAsks({
    threads: threads.filter(
      (thread) => thread.archivedAt === null && isListedThreadLineage(thread.lineage),
    ),
    statusOf: threadListAskStatus,
    hiddenThreadKeys: NO_KEYS,
    dismissedMessageIds: NO_KEYS,
    now,
  });
  return { count: asks.length, ...splitScheduledAsks(asks) };
}

/** The turn "Go with recommendations" starts on an ask's thread, in the thread's own modes. */
export function goWithRecommendationsTurn(
  thread: EnvironmentThreadShell,
  messageId: MessageId,
  createdAt: string,
) {
  return {
    threadId: thread.id,
    message: {
      messageId,
      role: "user" as const,
      text: GO_WITH_RECOMMENDATIONS_MESSAGE,
      attachments: [],
    },
    runtimeMode: thread.runtimeMode,
    interactionMode: thread.interactionMode,
    dispatchMode: "start" as const,
    createdAt,
  };
}
