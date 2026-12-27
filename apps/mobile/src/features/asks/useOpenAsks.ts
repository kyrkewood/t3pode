import { deriveOpenAsks, splitScheduledAsks } from "@t3tools/client-runtime/asks/open-asks";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { isListedThreadLineage } from "@t3tools/contracts/orchestrationV2";
import { useMemo } from "react";

import { mobileAskStatus } from "./mobileAskStatus";

const NONE: ReadonlySet<string> = new Set();

export function useOpenAsks(threads: ReadonlyArray<EnvironmentThreadShell>, now: string) {
  return useMemo(() => {
    const asks = deriveOpenAsks({
      threads: threads.filter(
        (thread) => thread.archivedAt === null && isListedThreadLineage(thread.lineage),
      ),
      statusOf: mobileAskStatus,
      hiddenThreadKeys: NONE,
      dismissedMessageIds: NONE,
      now,
    });
    return { count: asks.length, ...splitScheduledAsks(asks) };
  }, [threads, now]);
}
