import { useGT, useMessages } from "gt-react";

import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../ui/alert";
import { Button } from "../ui/button";
import type { Incident } from "./incidents.logic";

const TITLES_SHOWN = 4;

export function IncidentCard({
  incident,
  nowMs,
  resuming,
  onResume,
  onDismiss,
}: {
  readonly incident: Incident;
  readonly nowMs: number;
  readonly resuming: boolean;
  readonly onResume: (incident: Incident) => void;
  readonly onDismiss: (key: string) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const count = incident.threads.length;
  const titles = incident.threads.slice(0, TITLES_SHOWN).map(({ thread }) => thread.title);
  const more = count - titles.length;
  return (
    <Alert variant="warning" controlAlignment="first-line">
      <AlertTitle>
        {gt`${{ count }} threads stopped on the same error`}
        <span className="ms-2 text-xs font-normal text-muted-foreground">
          {formatRelativeTimeLabel(incident.since, m, nowMs)}
        </span>
      </AlertTitle>
      <AlertDescription>
        <span className="line-clamp-2">
          {incident.providerName === null
            ? incident.message
            : `${incident.providerName}: ${incident.message}`}
        </span>
        <span className="line-clamp-2 text-xs">
          {more > 0
            ? gt`${{ titles: titles.join(" · ") }} and ${{ more }} more`
            : titles.join(" · ")}
        </span>
      </AlertDescription>
      <AlertAction>
        <Button size="compact" variant="ghost" onClick={() => onDismiss(incident.key)}>
          {gt`Dismiss`}
        </Button>
        <Button size="compact" disabled={resuming} onClick={() => onResume(incident)}>
          {resuming ? gt`Resuming…` : gt`Resume all`}
        </Button>
      </AlertAction>
    </Alert>
  );
}
