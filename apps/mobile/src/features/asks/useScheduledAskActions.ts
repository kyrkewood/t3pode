import {
  GO_WITH_RECOMMENDATIONS_MESSAGE,
  type OpenAsk,
} from "@t3tools/client-runtime/asks/open-asks";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { MessageId } from "@t3tools/contracts/baseSchemas";
import { useGT, useMessages } from "gt-react-native";
import { useState } from "react";

import * as Dialog from "../../components/ui/Dialog";
import { uuidv4 } from "../../lib/uuid";
import { threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";

export function useScheduledAskActions() {
  const gt = useGT();
  const m = useMessages();
  const startTurn = useAtomCommand(threadEnvironment.startTurn, { reportFailure: false });
  const [sendingKeys, setSendingKeys] = useState<ReadonlySet<string>>(() => new Set());

  const goWithRecommendations = async ({ key, thread }: OpenAsk) => {
    setSendingKeys((current) => new Set(current).add(key));
    const result = await startTurn({
      environmentId: thread.environmentId,
      input: {
        threadId: thread.id,
        message: {
          messageId: MessageId.make(uuidv4()),
          role: "user",
          text: GO_WITH_RECOMMENDATIONS_MESSAGE,
          attachments: [],
        },
        runtimeMode: thread.runtimeMode,
        interactionMode: thread.interactionMode,
        dispatchMode: "start",
        createdAt: new Date().toISOString(),
      },
    });
    setSendingKeys((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
    if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
      Dialog.alert(
        gt`Could not send the reply`,
        errorDisplayMessage(squashAtomCommandFailure(result), m) ??
          gt`The ask is still listed here. Try again in a moment.`,
      );
    }
  };

  return { sendingKeys, goWithRecommendations };
}
