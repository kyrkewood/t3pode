import type { OpenAsk, OpenAskKind } from "@t3tools/client-runtime/asks/open-asks";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { msg, part, plural, useGT, useMessages } from "gt-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "../../components/ui/AppText";
import { SymbolView } from "../../components/ui/AppSymbol";
import { Button } from "../../components/ui/Button";
import { useScheduledAskActions } from "./useScheduledAskActions";

const KIND_LABEL = {
  input: msg("Answer"),
  approval: msg("Approve"),
  marked: msg("Needs you"),
  plan: msg("Review plan"),
  guest: msg("Guest message"),
  failed: msg("Failed"),
  inferred: msg("Might need you"),
  unread: msg("Finished, unread"),
} satisfies Record<OpenAskKind, string>;

/** Everything waiting on the user, folded at the top of Chats; sweeps first, one card each. */
export function OpenAsksCard(props: {
  readonly count: number;
  readonly scheduled: readonly OpenAsk[];
  readonly other: readonly OpenAsk[];
  readonly onOpenThread: (thread: EnvironmentThreadShell) => void;
  readonly onDone: (thread: EnvironmentThreadShell) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const [expanded, setExpanded] = useState(false);
  const { sendingKeys, goWithRecommendations } = useScheduledAskActions();
  if (props.count === 0) return null;
  return (
    <View className="mx-4 mb-2 rounded-2xl border border-border bg-card">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((current) => !current)}
        className="min-h-12 flex-row items-center gap-2 px-4 active:opacity-70"
      >
        <AppText textRole="footnote" className="flex-1 font-t3-medium text-foreground">
          {gt`${plural(
            { count: props.count },
            {
              one: part`${{ count: props.count }} needs you`,
              other: part`${{ count: props.count }} need you`,
            },
          )}`}
        </AppText>
        <SymbolView
          name={expanded ? "chevron.up" : "chevron.down"}
          size={12}
          tintColorClassName="accent-icon-subtle"
        />
      </Pressable>
      {expanded ? (
        <View className="gap-3 px-4 pb-4">
          {props.scheduled.length === 0 ? null : (
            <View className="gap-2">
              <AppText textRole="label" className="font-t3-medium text-foreground-muted">
                {gt`From scheduled tasks`}
              </AppText>
              {props.scheduled.map((ask) => {
                const lines =
                  ask.needsYouLines.length > 0
                    ? ask.needsYouLines
                    : ask.context === null
                      ? []
                      : [ask.context];
                return (
                  <View key={ask.key} className="gap-2 rounded-xl border border-border px-3 py-2.5">
                    <Pressable
                      accessibilityRole="link"
                      onPress={() => props.onOpenThread(ask.thread)}
                      className="active:opacity-70"
                    >
                      <AppText
                        textRole="footnote"
                        numberOfLines={1}
                        className="font-t3-medium text-foreground"
                      >
                        {ask.thread.title}
                      </AppText>
                    </Pressable>
                    {lines.map((line, index) => (
                      // oxlint-disable-next-line react/no-array-index-key -- lines can repeat and never reorder
                      <AppText key={index} textRole="label" className="text-foreground-muted">
                        {`• ${line}`}
                      </AppText>
                    ))}
                    <View className="flex-row flex-wrap justify-end gap-2">
                      <Button
                        size="compact"
                        tone="text"
                        label={gt`Done`}
                        accessibilityLabel={gt`Done: ${{ title: ask.thread.title }}`}
                        onPress={() => props.onDone(ask.thread)}
                      />
                      {ask.kind === "marked" || ask.kind === "inferred" ? (
                        <Button
                          size="compact"
                          tone="primary"
                          label={gt`Go with recommendations`}
                          loading={sendingKeys.has(ask.key)}
                          onPress={() => void goWithRecommendations(ask)}
                        />
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          {props.other.map((ask) => (
            <Pressable
              key={ask.key}
              accessibilityRole="link"
              onPress={() => props.onOpenThread(ask.thread)}
              className="gap-0.5 active:opacity-70"
            >
              <AppText textRole="footnote" numberOfLines={1} className="text-foreground">
                <AppText className="font-t3-medium">{m(KIND_LABEL[ask.kind])}</AppText>
                {` · ${ask.thread.title}`}
              </AppText>
              {ask.context === null ? null : (
                <AppText textRole="label" numberOfLines={2} className="text-foreground-muted">
                  {ask.context}
                </AppText>
              )}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
