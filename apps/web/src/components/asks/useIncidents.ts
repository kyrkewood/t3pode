import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useNowMinute } from "../../hooks/useNowMinute";
import {
  useDelegatedUnderParent,
  useHiddenThreadKeys,
  useQuietThreadShells,
} from "../../state/entities";
import { deriveIncidents } from "./incidents.logic";

// Incident keys the user dismissed. Kept on this device only, newest last, and capped.
const DISMISSED_STORAGE_KEY = "t3code:open-asks:dismissed-incidents";
const DISMISSED_LIMIT = 100;
const DismissedIncidents = Schema.Array(Schema.String);

/** Shared by the Open asks page and the sidebar notice, so both show the same incidents. */
export function useIncidents() {
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const hiddenThreadKeys = useHiddenThreadKeys();
  const now = useNowMinute();
  const [dismissed, setDismissed] = useLocalStorage<readonly string[], readonly string[]>(
    DISMISSED_STORAGE_KEY,
    [],
    DismissedIncidents,
  );
  const incidents = deriveIncidents({
    threads,
    delegatedUnderParent,
    hiddenThreadKeys,
    dismissedIncidentKeys: new Set(dismissed),
    now,
  });
  const dismiss = (key: string) =>
    setDismissed((current) => [...current, key].slice(-DISMISSED_LIMIT));
  return { incidents, dismiss };
}
