import type { ModelRouteTier, ThreadModelRoute } from "@t3tools/contracts";
import { msg } from "gt-react-native";

import type { MessageResolver } from "../i18n/messages";

/** Says why Auto picked the thread's model. */
export function modelRouteNote(
  route: ThreadModelRoute | null | undefined,
  m: MessageResolver,
): string | null {
  if (route == null) return null;
  const tierName = (tier: ModelRouteTier) =>
    tier === "quick"
      ? m(msg("Quick", { $context: "Auto model tier" }))
      : tier === "deep"
        ? m(msg("Deep", { $context: "Auto model tier" }))
        : m(msg("Standard", { $context: "Auto model tier" }));
  if (route.requestedTier !== undefined) {
    return m(
      msg("Auto chose {requested}, but that model is at its usage limit, so it used {tier}", {
        requested: tierName(route.requestedTier),
        tier: tierName(route.tier),
      }),
    );
  }
  return route.reason === null
    ? m(
        msg("Auto used {tier}: it couldn't classify the first message", {
          tier: tierName(route.tier),
        }),
      )
    : m(msg("Auto chose {tier}: {reason}", { tier: tierName(route.tier), reason: route.reason }));
}
