import type { ReplySuggestion } from "@t3tools/client-runtime/asks/open-asks";
import { useGT } from "gt-react";

import { Button } from "../ui/button";

/** Tapping fills the composer rather than sending, so a near-miss costs one edit, not a turn. */
export function ComposerReplySuggestions(props: {
  suggestions: readonly ReplySuggestion[];
  onPick: (text: string) => void;
}) {
  const gt = useGT();
  return (
    <div
      role="group"
      aria-label={gt("Suggested replies")}
      className="flex flex-wrap justify-end gap-1.5 px-1 pb-1.5"
    >
      {props.suggestions.map((suggestion) => (
        <Button
          key={`${suggestion.kind}:${suggestion.text}`}
          type="button"
          variant="outline"
          size="sm-pill"
          className="max-w-full"
          title={suggestion.kind === "reply" ? suggestion.text : undefined}
          onClick={() => props.onPick(suggestion.text)}
        >
          <span className="truncate">
            {suggestion.kind === "reply" ? suggestion.text : gt("Go with recommendations")}
          </span>
        </Button>
      ))}
    </div>
  );
}
