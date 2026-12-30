import { goWithRecommendationsTurn, type OpenAsk } from "@t3tools/client-runtime/asks/open-asks";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { MessageId } from "@t3tools/contracts/baseSchemas";
import { msg } from "gt-i18n";

import { m } from "../../i18n/messages.ts";
import { randomUUID } from "../../platform/native.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { threadEnvironment } from "../../state/threads.ts";
import { alert } from "../../ui/uikit.ts";

/** Sends a scheduled run's thread the agent's own recommendations; the ask stays listed on failure. */
export async function goWithRecommendations({ thread }: OpenAsk): Promise<void> {
  const result = await runAtomCommand(appAtomRegistry, threadEnvironment.startTurn, {
    environmentId: thread.environmentId,
    input: goWithRecommendationsTurn(
      thread,
      MessageId.make(randomUUID()),
      new Date().toISOString(),
    ),
  });
  if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
    alert(
      m(msg("Could not send the reply")),
      errorDisplayMessage(squashAtomCommandFailure(result), m) ??
        m(msg("The ask is still listed here. Try again in a moment.")),
    );
  }
}
