import type { ReplySuggestion } from "@t3tools/client-runtime/asks/open-asks";
import { useGT } from "gt-react-native";
import { View } from "react-native";

import { Button } from "../../components/ui/Button";

/** Tapping fills the composer rather than sending, so a near-miss costs one edit, not a turn. */
export function ComposerReplySuggestions(props: {
  readonly suggestions: readonly ReplySuggestion[];
  readonly onPick: (text: string) => void;
}) {
  const gt = useGT();
  return (
    <View
      accessibilityLabel={gt("Suggested replies")}
      className="flex-row flex-wrap justify-end gap-2 pb-2"
    >
      {props.suggestions.map((suggestion) => (
        <Button
          key={`${suggestion.kind}:${suggestion.text}`}
          size="compact"
          label={suggestion.kind === "reply" ? suggestion.text : gt("Go with recommendations")}
          onPress={() => props.onPick(suggestion.text)}
        />
      ))}
    </View>
  );
}
