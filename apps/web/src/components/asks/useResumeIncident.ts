import { isAtomCommandInterrupted } from "@t3tools/client-runtime/state/runtime";
import { useGT } from "gt-react";
import { useState } from "react";

import { newMessageId } from "~/lib/utils";
import { threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { stackedThreadToast, toastManager } from "../ui/toast";
import type { Incident } from "./incidents.logic";

// A plain message, not a continuation: the server only continues interrupted or usage-limited
// runs, and a message also takes a settled thread back out of the shelf.
const RESUME_MESSAGE = "Continue where you left off.";
// Every thread restarting at once is what a recovering provider is least ready for.
const RESUME_BATCH_SIZE = 4;

export function useResumeIncident() {
  const gt = useGT();
  const startThreadTurn = useOrchestrationCommand(threadEnvironment.startTurn, {
    reportFailure: false,
  });
  const [resumingKeys, setResumingKeys] = useState<ReadonlySet<string>>(() => new Set());

  const resume = async (incident: Incident) => {
    setResumingKeys((current) => new Set(current).add(incident.key));
    let failed = 0;
    for (let start = 0; start < incident.threads.length; start += RESUME_BATCH_SIZE) {
      const batch = incident.threads.slice(start, start + RESUME_BATCH_SIZE);
      const results = await Promise.all(
        batch.map(({ thread }) =>
          startThreadTurn({
            environmentId: thread.environmentId,
            input: {
              threadId: thread.id,
              message: {
                messageId: newMessageId(),
                role: "user",
                text: RESUME_MESSAGE,
                attachments: [],
              },
              runtimeMode: thread.runtimeMode,
              interactionMode: thread.interactionMode,
              dispatchMode: "start",
            },
          }),
        ),
      );
      failed += results.filter(
        (result) => result._tag === "Failure" && !isAtomCommandInterrupted(result),
      ).length;
    }
    setResumingKeys((current) => {
      const next = new Set(current);
      next.delete(incident.key);
      return next;
    });
    if (failed > 0) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt("Some threads could not be resumed"),
          description: gt("They are still listed here. Try again in a moment."),
        }),
      );
    }
  };

  return { resumingKeys, resume };
}
