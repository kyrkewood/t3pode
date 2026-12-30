import type { ModelRouteTier, ThreadModelRoute } from "@t3tools/contracts/modelRouting";
import { AUTO_MODEL_SLUG, isAutoModelSelection } from "@t3tools/contracts/modelRouting";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ServerConfig } from "@t3tools/contracts/server";
import { resolveModelRouteTiers } from "@t3tools/shared/modelRouting";
import { msg, type M } from "gt-i18n";

/**
 * Leads each provider whose catalog can tell its tiers apart with an Auto row, built by `autoRow`
 * from that provider's first row. Only a launch resolves Auto, so offer it for new tasks.
 */
export function withAutoModelOptions<
  Option extends { readonly providerKey: string; readonly selection: ModelSelection },
>(
  config: ServerConfig | null | undefined,
  options: ReadonlyArray<Option>,
  autoRow: (lead: Option, selection: ModelSelection) => Option,
): ReadonlyArray<Option> {
  const result: Option[] = [];
  const seen = new Set<string>();
  for (const option of options) {
    if (isAutoModelSelection(option.selection)) continue;
    if (!seen.has(option.providerKey)) {
      seen.add(option.providerKey);
      const provider = config?.providers.find(
        (candidate) => candidate.instanceId === option.providerKey,
      );
      if (provider && resolveModelRouteTiers(provider) !== null) {
        result.push(autoRow(option, { instanceId: provider.instanceId, model: AUTO_MODEL_SLUG }));
      }
    }
    result.push(option);
  }
  return result;
}

const tierName = (tier: ModelRouteTier, resolve: M) =>
  tier === "quick"
    ? resolve(msg({ context: "Auto model tier" })`Quick`)
    : tier === "deep"
      ? resolve(msg({ context: "Auto model tier" })`Deep`)
      : resolve(msg({ context: "Auto model tier" })`Standard`);

/** Says why Auto picked the thread's model. Null when the thread was not routed. */
export function modelRouteNote(
  route: ThreadModelRoute | null | undefined,
  resolve: M,
): string | null {
  if (route == null) return null;
  const tier = tierName(route.tier, resolve);
  if (route.requestedTier !== undefined) {
    const requested = tierName(route.requestedTier, resolve);
    return resolve(
      msg`Auto chose ${{ requested }}, but that model is at its usage limit, so it used ${{ tier }}`,
    );
  }
  return route.reason === null
    ? resolve(msg`Auto used ${{ tier }}: it couldn't classify the first message`)
    : resolve(msg`Auto chose ${{ tier }}: ${{ reason: route.reason }}`);
}
