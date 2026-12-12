import type { ModelRouteTier, ThreadModelRoute } from "@t3tools/contracts";
import { useGT } from "gt-react";

/** Says why Auto picked the thread's model, for the picker's tooltip. */
export function useModelRouteDetail(route: ThreadModelRoute | null | undefined): string | null {
  const gt = useGT();
  if (route == null) return null;
  const tierName = (tier: ModelRouteTier) =>
    tier === "quick"
      ? gt("Quick", { $context: "Auto model tier" })
      : tier === "deep"
        ? gt("Deep", { $context: "Auto model tier" })
        : gt("Standard", { $context: "Auto model tier" });
  if (route.requestedTier !== undefined) {
    return gt("Auto chose {requested}, but that model is at its usage limit, so it used {tier}", {
      requested: tierName(route.requestedTier),
      tier: tierName(route.tier),
    });
  }
  return route.reason === null
    ? gt("Auto used {tier}: it couldn't classify the first message", { tier: tierName(route.tier) })
    : gt("Auto chose {tier}: {reason}", { tier: tierName(route.tier), reason: route.reason });
}
