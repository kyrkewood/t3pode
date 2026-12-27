import {
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_TEXT_GENERATION_MODEL_BY_PROVIDER,
  type ProviderOptionDescriptor,
} from "@t3tools/contracts/model";
import type { ModelRouteTier } from "@t3tools/contracts/modelRouting";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ServerProvider, ServerProviderModel } from "@t3tools/contracts/server";

import { REASONING_EFFORT_OPTION_IDS } from "./model.ts";

export type ModelRouteTiers = Readonly<Record<ModelRouteTier, ModelSelection>>;

const TIER_ORDER: ReadonlyArray<ModelRouteTier> = ["quick", "standard", "deep"];

type SelectDescriptor = Extract<ProviderOptionDescriptor, { type: "select" }>;

function reasoningDescriptor(model: ServerProviderModel): SelectDescriptor | undefined {
  return model.capabilities?.optionDescriptors?.find(
    (descriptor): descriptor is SelectDescriptor =>
      descriptor.type === "select" &&
      (descriptor.role === "reasoning" || REASONING_EFFORT_OPTION_IDS.includes(descriptor.id)),
  );
}

/** Levels a run can be started at; prompt-injected ones such as ultrathink are keywords, not levels. */
function effortLevels(descriptor: SelectDescriptor) {
  const injected = new Set(descriptor.promptInjectedValues ?? []);
  const levels = descriptor.options.filter((option) => !injected.has(option.id));
  const defaultId =
    levels.find((option) => option.isDefault)?.id ??
    (descriptor.currentValue !== undefined && levels.some((o) => o.id === descriptor.currentValue)
      ? descriptor.currentValue
      : undefined);
  const defaultIndex = defaultId === undefined ? -1 : levels.findIndex((o) => o.id === defaultId);
  return { levels, defaultIndex };
}

function usableModel(provider: ServerProvider, slug: string | undefined) {
  return slug === undefined
    ? undefined
    : provider.models.find((model) => model.slug === slug && model.isLegacy !== true);
}

function withEffort(
  provider: ServerProvider,
  model: ServerProviderModel,
  effort: string | undefined,
): ModelSelection {
  const descriptor = reasoningDescriptor(model);
  return {
    instanceId: provider.instanceId,
    model: model.slug,
    ...(descriptor === undefined || effort === undefined
      ? {}
      : { options: [{ id: descriptor.id, value: effort }] }),
  };
}

/**
 * Auto's three choices within one provider, from its own catalog: its default model for
 * standard, one effort level up for deep, and its cheap text model (else the lowest effort)
 * for quick. Null when the catalog cannot tell the tiers apart.
 */
export function resolveModelRouteTiers(provider: ServerProvider): ModelRouteTiers | null {
  const standardModel =
    provider.models.find((model) => model.isDefault === true && model.isLegacy !== true) ??
    usableModel(provider, DEFAULT_MODEL_BY_PROVIDER[provider.driver]) ??
    provider.models.find((model) => model.isLegacy !== true);
  if (standardModel === undefined) return null;

  const descriptor = reasoningDescriptor(standardModel);
  const effort = descriptor === undefined ? undefined : effortLevels(descriptor);
  const standard = withEffort(provider, standardModel, undefined);
  const deepEffort =
    effort === undefined || effort.defaultIndex < 0
      ? undefined
      : effort.levels[effort.defaultIndex + 1]?.id;
  const deep = withEffort(provider, standardModel, deepEffort);

  const cheapModel = usableModel(
    provider,
    DEFAULT_TEXT_GENERATION_MODEL_BY_PROVIDER[provider.driver],
  );
  const lowestEffort =
    effort !== undefined && effort.defaultIndex > 0 ? effort.levels[0]?.id : undefined;
  const quick =
    cheapModel !== undefined && cheapModel.slug !== standardModel.slug
      ? withEffort(provider, cheapModel, undefined)
      : withEffort(provider, standardModel, lowestEffort);

  const distinct = new Set([quick, standard, deep].map((selection) => JSON.stringify(selection)));
  return distinct.size < 2 ? null : { quick, standard, deep };
}

/** The tier to run: the one asked for, else the nearest whose model has usage left. */
export function chooseRoutedTier(
  requested: ModelRouteTier,
  isExhausted: (tier: ModelRouteTier) => boolean,
): ModelRouteTier {
  const index = TIER_ORDER.indexOf(requested);
  const byDistance = [...TIER_ORDER].sort(
    (left, right) =>
      Math.abs(TIER_ORDER.indexOf(left) - index) - Math.abs(TIER_ORDER.indexOf(right) - index) ||
      // Ties step up: a stronger model beats a weaker one for the same task.
      TIER_ORDER.indexOf(right) - TIER_ORDER.indexOf(left),
  );
  return byDistance.find((tier) => !isExhausted(tier)) ?? requested;
}
