import type { ModelRouteTier, ThreadModelRoute } from "@t3tools/contracts/modelRouting";
import { useGT } from "gt-react";

/** Says why Auto picked the thread's model, for the picker's tooltip. */
export function useModelRouteDetail(route: ThreadModelRoute | null | undefined): string | null {
  const gt = useGT();
  if (route == null) return null;
  const tierName = (tier: ModelRouteTier) =>
    tier === "quick"
      ? gt({ context: "Auto model tier" })`Quick`
      : tier === "deep"
        ? gt({ context: "Auto model tier" })`Deep`
        : gt({ context: "Auto model tier" })`Standard`;
  if (route.requestedTier !== undefined) {
    return gt`Auto chose ${{ requested: tierName(route.requestedTier) }}, but that model is at its usage limit, so it used ${{ tier: tierName(route.tier) }}`;
  }
  return route.reason === null
    ? gt`Auto used ${{ tier: tierName(route.tier) }}: it couldn't classify the first message`
    : gt`Auto chose ${{ tier: tierName(route.tier) }}: ${{ reason: route.reason }}`;
}
