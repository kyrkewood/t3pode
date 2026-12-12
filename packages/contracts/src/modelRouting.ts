import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";

/** Asks T3 to pick the model when a thread launches. Never reaches a provider. */
export const AUTO_MODEL_SLUG = "t3-auto";

export const isAutoModelSelection = (
  selection: { readonly model: string } | null | undefined,
): boolean => selection?.model === AUTO_MODEL_SLUG;

export const ModelRouteTier = Schema.Literals(["quick", "standard", "deep"]);
export type ModelRouteTier = typeof ModelRouteTier.Type;

/** Why Auto picked this thread's model. A null reason means the classifier gave none, so Auto used standard. */
export const ThreadModelRoute = Schema.Struct({
  tier: ModelRouteTier,
  reason: Schema.NullOr(TrimmedNonEmptyString),
  /** The tier the classifier chose when its model had no usage left, so Auto ran `tier` instead. */
  requestedTier: Schema.optional(ModelRouteTier),
});
export type ThreadModelRoute = typeof ThreadModelRoute.Type;
