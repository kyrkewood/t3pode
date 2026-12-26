import { Link } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import { useId } from "react";

import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { Button } from "../ui/button";
import type { OpenAsk } from "./openAsks.logic";

export function ScheduledAskCard({
  ask,
  projectTitle,
  nowMs,
  sending,
  onGoWithRecommendations,
  onDone,
}: {
  readonly ask: OpenAsk;
  readonly projectTitle: string | undefined;
  readonly nowMs: number;
  readonly sending: boolean;
  readonly onGoWithRecommendations: (ask: OpenAsk) => void;
  readonly onDone: (ask: OpenAsk) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const { thread } = ask;
  const titleId = useId();
  const lines =
    ask.needsYouLines.length > 0 ? ask.needsYouLines : ask.context === null ? [] : [ask.context];
  const decidable = ask.kind === "marked" || ask.kind === "inferred";
  return (
    <li className="flex flex-col gap-2 rounded-lg border px-3 py-2.5" aria-labelledby={titleId}>
      <span className="flex items-baseline gap-2">
        <Link
          id={titleId}
          to="/$environmentId/$threadId"
          params={{ environmentId: thread.environmentId, threadId: thread.id }}
          className="min-w-0 flex-1 truncate text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {thread.title}
        </Link>
        <span className="shrink-0 text-xs text-muted-foreground">
          {projectTitle === undefined
            ? formatRelativeTimeLabel(ask.since, m, nowMs)
            : `${projectTitle} · ${formatRelativeTimeLabel(ask.since, m, nowMs)}`}
        </span>
      </span>
      {lines.length === 0 ? null : (
        <ul className="flex list-disc flex-col gap-1 ps-5 text-xs text-muted-foreground">
          {lines.map((line, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- lines can repeat and never reorder
            <li key={index}>{line}</li>
          ))}
        </ul>
      )}
      <span className="flex flex-wrap justify-end gap-1">
        <Button
          size="compact"
          variant="ghost"
          aria-describedby={titleId}
          onClick={() => onDone(ask)}
        >
          <T>Done</T>
        </Button>
        {decidable ? (
          <Button
            size="compact"
            aria-describedby={titleId}
            disabled={sending}
            onClick={() => onGoWithRecommendations(ask)}
          >
            {sending ? gt`Sending…` : gt`Go with recommendations`}
          </Button>
        ) : null}
      </span>
    </li>
  );
}
