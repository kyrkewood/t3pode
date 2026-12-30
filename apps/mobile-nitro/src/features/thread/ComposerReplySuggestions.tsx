import { useAtomValue } from "@effect/atom-react";
import { type ReplySuggestion, replySuggestions } from "@t3tools/client-runtime/asks/open-asks";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { msg } from "gt-i18n";
import { View } from "nitro-ui-renderer";
import { useMemo } from "react";

import { useMessages } from "../../i18n/messages.ts";
import { environmentThreadShells } from "../../state/threads.ts";
import { Button } from "../../ui/Button.tsx";

/** The agent's last message while it waits on the user, which the suggestions are read from. */
export function useReplySuggestions(threadRef: ScopedThreadRef): ReadonlyArray<ReplySuggestion> {
  const message = useAtomValue(environmentThreadShells.threadShellAtom(threadRef), (shell) =>
    shell === null || shell.source.pendingRuntimeRequest !== null
      ? null
      : shell.source.latestVisibleMessage,
  );
  return useMemo(() => replySuggestions(message), [message]);
}

/** Tapping fills the composer rather than sending, so a near-miss costs one edit, not a turn. */
export function ComposerReplySuggestions(props: {
  readonly suggestions: ReadonlyArray<ReplySuggestion>;
  readonly onPick: (text: string) => void;
}) {
  const m = useMessages();
  return (
    <View
      layout={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "flex-end",
        columnGap: 8,
        paddingLeft: 16,
        paddingRight: 16,
        paddingBottom: 8,
      }}
    >
      {props.suggestions.map((suggestion) => (
        <Button
          key={`${suggestion.kind}:${suggestion.text}`}
          compact
          label={suggestion.kind === "reply" ? suggestion.text : m(msg("Go with recommendations"))}
          onPress={() => props.onPick(suggestion.text)}
        />
      ))}
    </View>
  );
}
