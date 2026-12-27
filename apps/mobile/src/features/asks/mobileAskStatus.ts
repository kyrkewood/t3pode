import type { OpenAskStatus } from "@t3tools/client-runtime/asks/open-asks";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";

import {
  resolveThreadListRowStatus,
  threadHasUnseenCompletion,
} from "@t3tools/client-runtime/state/thread-list";

/** Reads the Chats list's own row status as an ask, so both agree on what needs the user. */
export function mobileAskStatus(thread: EnvironmentThreadShell): OpenAskStatus {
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
