import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { isAtomCommandInterrupted } from "@t3tools/client-runtime/state/runtime";
import { useGT } from "gt-react";
import { useState } from "react";

import { newMessageId } from "~/lib/utils";
import { useThreadActions } from "../../hooks/useThreadActions";
import { threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { GO_WITH_RECOMMENDATIONS_MESSAGE, type OpenAsk } from "./openAsks.logic";

export function useScheduledAskActions() {
  const gt = useGT();
  const { settleThread } = useThreadActions();
  const startThreadTurn = useOrchestrationCommand(threadEnvironment.startTurn, {
    reportFailure: false,
  });
  const [sendingKeys, setSendingKeys] = useState<ReadonlySet<string>>(() => new Set());

  const goWithRecommendations = async ({ key, thread }: OpenAsk) => {
    setSendingKeys((current) => new Set(current).add(key));
    const result = await startThreadTurn({
      environmentId: thread.environmentId,
      input: {
        threadId: thread.id,
        message: {
          messageId: newMessageId(),
          role: "user",
          text: GO_WITH_RECOMMENDATIONS_MESSAGE,
          attachments: [],
        },
        runtimeMode: thread.runtimeMode,
        interactionMode: thread.interactionMode,
        dispatchMode: "start",
      },
    });
    setSendingKeys((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
    if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt("Could not send the reply"),
          description: gt("The ask is still listed here. Try again in a moment."),
        }),
      );
    }
  };

  const markDone = ({ thread }: OpenAsk) =>
    void settleThread(scopeThreadRef(thread.environmentId, thread.id));

  return { sendingKeys, goWithRecommendations, markDone };
}
