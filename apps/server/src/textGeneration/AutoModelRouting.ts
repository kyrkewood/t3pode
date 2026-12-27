import type { ChatAttachment } from "@t3tools/contracts/chatAttachment";
import type { TextGenerationError } from "@t3tools/contracts/git";
import type { ThreadModelRoute } from "@t3tools/contracts/modelRouting";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ServerProvider } from "@t3tools/contracts/server";
import type { ModelRouteGenerationResult } from "@t3tools/provider-core/server/textGeneration";
import { chooseRoutedTier, resolveModelRouteTiers } from "@t3tools/shared/modelRouting";
import { exhaustedUsageWindow } from "@t3tools/shared/usageLimits";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

// Routing holds up the thread's start, so a slow classifier costs less than waiting on it.
const CLASSIFY_TIMEOUT = "10 seconds";

export class AutoModelUnavailableError extends Schema.TaggedError<AutoModelUnavailableError>()(
  "AutoModelUnavailableError",
  { instanceId: Schema.String },
) {
  override get message(): string {
    return `Auto cannot pick a model for provider '${this.instanceId}'. Pick a model instead.`;
  }
}

export interface AutoModelRoute {
  readonly modelSelection: ModelSelection;
  readonly modelRoute: ThreadModelRoute;
}

/** Resolves an Auto pick to a model of the same provider, classifying the first message. */
export const routeAutoModel = Effect.fn("AutoModelRouting.routeAutoModel")(function* (input: {
  readonly selection: ModelSelection;
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly message:
    | { readonly text: string; readonly attachments: ReadonlyArray<ChatAttachment> }
    | undefined;
  readonly now: number;
  readonly classify: (message: {
    readonly text: string;
    readonly attachments: ReadonlyArray<ChatAttachment>;
  }) => Effect.Effect<ModelRouteGenerationResult, TextGenerationError>;
}) {
  const provider = input.providers.find(
    (candidate) => candidate.instanceId === input.selection.instanceId,
  );
  const tiers = provider === undefined ? null : resolveModelRouteTiers(provider);
  if (provider === undefined || tiers === null) {
    return yield* new AutoModelUnavailableError({ instanceId: input.selection.instanceId });
  }
  const classified =
    input.message === undefined || input.message.text.trim().length === 0
      ? null
      : yield* input.classify(input.message).pipe(
          Effect.timeout(CLASSIFY_TIMEOUT),
          Effect.tapError((cause) =>
            Effect.logWarning("Auto model routing fell back to standard", { cause }),
          ),
          Effect.orElseSucceed(() => null),
        );
  const requested = classified?.tier ?? "standard";
  const tier = chooseRoutedTier(requested, (candidate) =>
    Boolean(exhaustedUsageWindow(provider, input.now, tiers[candidate].model)),
  );
  return {
    modelSelection: tiers[tier],
    modelRoute: {
      tier,
      reason: classified?.reason.trim() || null,
      ...(tier === requested ? {} : { requestedTier: requested }),
    },
  } satisfies AutoModelRoute;
});
