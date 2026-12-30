import type { OpenAsk, OpenAskKind } from "@t3tools/client-runtime/asks/open-asks";
import { msg, part, plural } from "gt-i18n";
import { useNavigation } from "nitro-ui-navigation";
import type { StackNavigationProp } from "nitro-ui-navigation";
import { Text, View } from "nitro-ui-renderer";
import { useState } from "react";

import { useMessages } from "../../i18n/messages.ts";
import type { DetailRoutes } from "../../routes.ts";
import { selectSplitDetail, useSplitRole } from "../../navigation/splitView.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useTheme } from "../../ui/theme.ts";
import { goWithRecommendations } from "./openAskActions.ts";
import { settleThread } from "./threadListActions.ts";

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

// The same gutters as the shelf headers and thread rows around them.
const EDGE = 20;

/** apps/mobile's OpenAsksCard, as list rows: a disclosure header, then one row per ask. */
export function OpenAsksHeader(props: {
  readonly count: number;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  const theme = useTheme();
  const m = useMessages();
  const { count } = props;
  return (
    <Pressable
      onPress={props.onToggle}
      accessibilityTitle={m(
        msg`${plural({ count }, { one: part`${{ count }} needs you`, other: part`${{ count }} need you` })}`,
      )}
      layout={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 44,
        paddingLeft: EDGE,
        paddingRight: EDGE,
      }}
    >
      <Text
        fontSize={14}
        fontWeight="medium"
        color={theme.foreground}
        numberOfLines={1}
        layout={{ flex: 1 }}
      >
        {m(
          msg`${plural({ count }, { one: part`${{ count }} needs you`, other: part`${{ count }} need you` })}`,
        )}
      </Text>
      <Icon
        name={props.expanded ? "chevron.down" : "chevron.right"}
        size={12}
        color={theme.muted}
      />
    </Pressable>
  );
}

export function OpenAskRow(props: { readonly ask: OpenAsk }) {
  const { ask } = props;
  const theme = useTheme();
  const m = useMessages();
  const navigation = useNavigation<StackNavigationProp<DetailRoutes>>();
  const splitRole = useSplitRole();
  const [sending, setSending] = useState(false);
  const openThread = () =>
    selectSplitDetail<DetailRoutes, "Thread">(navigation, splitRole, "Thread", {
      environmentId: ask.thread.environmentId,
      threadId: ask.thread.id,
      title: ask.thread.title,
      subtitle: "",
    });
  const scheduled = ask.scheduledTaskId !== null;
  const lines =
    ask.needsYouLines.length > 0 ? ask.needsYouLines : ask.context === null ? [] : [ask.context];
  const sendRecommendations = () => {
    setSending(true);
    void goWithRecommendations(ask).finally(() => setSending(false));
  };
  return (
    <View layout={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 8 }}>
      {scheduled ? (
        <View
          layout={{ padding: 12, gap: 6, borderWidth: 1 }}
          style={{ background: theme.card, borderColor: theme.border, cornerRadius: 16 }}
        >
          <Pressable onPress={openThread} layout={{ minHeight: 24, justifyContent: "center" }}>
            <Text
              fontSize={14}
              fontWeight="medium"
              color={theme.foreground}
              numberOfLines={1}
              iosRenderer="label"
            >
              {ask.thread.title}
            </Text>
          </Pressable>
          {lines.map((line, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- lines can repeat and never reorder
            <Text key={index} fontSize={13} color={theme.muted} numberOfLines={0}>
              {`• ${line}`}
            </Text>
          ))}
          <View layout={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end" }}>
            <Button
              label={m(msg("Done"))}
              tone="text"
              compact
              onPress={() => void settleThread(ask.thread)}
            />
            {ask.kind === "marked" || ask.kind === "inferred" ? (
              <Button
                label={m(msg("Go with recommendations"))}
                tone="primary"
                compact
                disabled={sending}
                onPress={sendRecommendations}
              />
            ) : null}
          </View>
        </View>
      ) : (
        <Pressable
          onPress={openThread}
          layout={{ paddingLeft: 4, paddingRight: 4, paddingTop: 4, paddingBottom: 4, gap: 2 }}
        >
          <Text fontSize={14} color={theme.foreground} numberOfLines={1} iosRenderer="label">
            {`${m(KIND_LABEL[ask.kind])} · ${ask.thread.title}`}
          </Text>
          {ask.context === null ? null : (
            <Text fontSize={13} color={theme.muted} numberOfLines={2}>
              {ask.context}
            </Text>
          )}
        </Pressable>
      )}
    </View>
  );
}

/** Everything a row shows, so a re-derived ask that reads the same leaves the list untouched. */
export function sameOpenAsk(left: OpenAsk, right: OpenAsk): boolean {
  return (
    left.key === right.key &&
    left.kind === right.kind &&
    left.context === right.context &&
    left.scheduledTaskId === right.scheduledTaskId &&
    left.thread.title === right.thread.title &&
    left.needsYouLines.length === right.needsYouLines.length &&
    left.needsYouLines.every((line, index) => line === right.needsYouLines[index])
  );
}
