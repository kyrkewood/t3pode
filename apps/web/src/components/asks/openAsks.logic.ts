import {
  deriveOpenAsks as deriveSharedOpenAsks,
  type OpenAsk,
  type OpenAskKind,
  type OpenAskStatus,
} from "@t3tools/client-runtime/asks/open-asks";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { filterVisibleThreadListThreads } from "@t3tools/client-runtime/state/thread-list";
import { msg } from "gt-react";

import { resolveThreadStatusPill, type ThreadStatusPill } from "../Sidebar.logic";

export {
  GO_WITH_RECOMMENDATIONS_MESSAGE,
  groupOpenAsks,
  splitScheduledAsks,
  type OpenAsk,
  type OpenAskKind,
} from "@t3tools/client-runtime/asks/open-asks";

const KIND_BY_PILL: Partial<Record<ThreadStatusPill["label"], OpenAskKind>> = {
  "Awaiting Input": "input",
  "Needs you": "input",
  "Pending Approval": "approval",
  "Plan Ready": "plan",
  "Guest Request": "guest",
  Failed: "failed",
  Completed: "unread",
};

export const OPEN_ASK_KIND_LABEL = {
  input: msg("Answer"),
  approval: msg("Approve"),
  marked: msg("Needs you"),
  plan: msg("Review plan"),
  guest: msg("Guest message"),
  failed: msg("Failed"),
  inferred: msg("Might need you"),
  unread: msg("Finished, unread"),
} satisfies Record<OpenAskKind, string>;

function sidebarAskStatus(thread: EnvironmentThreadShell): OpenAskStatus {
  const pill = resolveThreadStatusPill({ thread });
  if (pill === null) return null;
  return KIND_BY_PILL[pill.label] ?? "busy";
}

/** Open asks over the threads the sidebar lists, read through the sidebar's status pill. */
export function deriveOpenAsks(input: {
  readonly threads: readonly EnvironmentThreadShell[];
  readonly delegatedUnderParent: ReadonlySet<string>;
  readonly hiddenThreadKeys: ReadonlySet<string>;
  readonly dismissedMessageIds: ReadonlySet<string>;
  readonly now: string;
}): OpenAsk[] {
  return deriveSharedOpenAsks({
    threads: filterVisibleThreadListThreads(input.threads, {
      delegatedUnderParent: input.delegatedUnderParent,
    }),
    statusOf: sidebarAskStatus,
    hiddenThreadKeys: input.hiddenThreadKeys,
    dismissedMessageIds: input.dismissedMessageIds,
    now: input.now,
  });
}
