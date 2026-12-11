import type { OpenAskStatus } from "@t3tools/client-runtime/asks/open-asks";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";

import { resolveThreadListV2RowStatus, threadHasUnseenCompletion } from "../threads/threadListV2";

/** Reads the Chats list's own row status as an ask, so both agree on what needs the user. */
export function mobileAskStatus(thread: EnvironmentThreadShell): OpenAskStatus {
  switch (resolveThreadListV2RowStatus(thread)) {
    case "approval":
      return "approval";
    case "input":
      return "input";
    case "request":
      return "guest";
    case "failed":
      return "failed";
    // A usage-limited thread resumes on its own once the limit resets.
    case "limited":
    case "working":
    case "waiting":
      return "busy";
    case "ready":
      if (thread.interactionMode === "plan" && thread.hasActionableProposedPlan) return "plan";
      return threadHasUnseenCompletion(thread) ? "unread" : null;
  }
}
