import { deriveThreadListAsks } from "@t3tools/client-runtime/asks/open-asks";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useMemo } from "react";

export function useOpenAsks(threads: ReadonlyArray<EnvironmentThreadShell>, now: string) {
  return useMemo(() => deriveThreadListAsks(threads, now), [threads, now]);
}
