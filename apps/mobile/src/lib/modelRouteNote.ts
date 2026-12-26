import type { ModelRouteTier, ThreadModelRoute } from "@t3tools/contracts/modelRouting";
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
      ? m(msg({ context: "Auto model tier" })`Quick`)
      : tier === "deep"
        ? m(msg({ context: "Auto model tier" })`Deep`)
        : m(msg({ context: "Auto model tier" })`Standard`);
  if (route.requestedTier !== undefined) {
    return m(
      msg`Auto chose ${{ requested: tierName(route.requestedTier) }}, but that model is at its usage limit, so it used ${{ tier: tierName(route.tier) }}`,
    );
  }
  return route.reason === null
    ? m(msg`Auto used ${{ tier: tierName(route.tier) }}: it couldn't classify the first message`)
    : m(msg`Auto chose ${{ tier: tierName(route.tier) }}: ${{ reason: route.reason }}`);
}
