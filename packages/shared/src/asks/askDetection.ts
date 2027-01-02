import { ASK_PHRASES } from "./askPhrases/index.ts";
import type { AskPhrases } from "./askPhrases/types.ts";

/**
 * Finds an ask in the final assistant message. A `Needs you:` line is trusted; a closing question
 * or hand-off is only inferred, and stays narrow because wrong guesses cost trust. Markers stay
 * English in every language so agents have one string to write.
 */

export type DetectedAsk =
  | { readonly kind: "marked"; readonly summary: string }
  | { readonly kind: "inferred"; readonly summary: string };

const MARKER = /^\s*(?:[-*>]\s+)?(?:\*\*|__)?(needs you|reply)(?:\*\*|__)?:(?:\*\*|__)?\s*(.*)$/i;
const FENCE = /^\s*(?:```|~~~)/;
// ASCII `?`, fullwidth `？` (Japanese, Chinese) and Arabic `؟`.
const QUESTION_END = /[?？؟]$/;
const SUMMARY_MAX_CHARS = 160;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function phraseMatcher({ bounded, phrases }: AskPhrases): RegExp | null {
  if (phrases.length === 0) return null;
  const body = phrases.map(escapeRegExp).join("|");
  // `\b` only knows ASCII letters, so bound on Unicode letters and digits instead.
  return new RegExp(
    bounded ? `(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])` : `(?:${body})`,
    "iu",
  );
}

const HANDOFF_MATCHERS = ASK_PHRASES.flatMap((language) => phraseMatcher(language) ?? []);

interface Line {
  readonly text: string;
  readonly code: boolean;
}

function toLines(text: string): Line[] {
  let inFence = false;
  return text.split(/\r?\n/).map((raw) => {
    if (FENCE.test(raw)) {
      inFence = !inFence;
      return { text: raw, code: true };
    }
    return { text: raw, code: inFence };
  });
}

/** The last non-empty line and everything before it, or null when the message ends in code. */
function proseLines(text: string): Line[] | null {
  const lines = toLines(text);
  let end = lines.length;
  while (end > 0 && lines[end - 1]!.text.trim() === "") end -= 1;
  if (end === 0 || lines[end - 1]!.code) return null;
  return lines.slice(0, end);
}

export interface MarkerBlock {
  readonly needsYou: readonly string[];
  /** `Reply:` lines: what the agent expects the user to say back, offered as one-tap replies. */
  readonly replies: readonly string[];
}

const EMPTY_BLOCK: MarkerBlock = { needsYou: [], replies: [] };

/** Marker lines only count as one block at the very end, so a mid-message mention is ignored. */
export function extractMarkerBlock(text: string): MarkerBlock {
  const lines = proseLines(text);
  if (lines === null) return EMPTY_BLOCK;
  const needsYou: string[] = [];
  const replies: string[] = [];
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]!;
    const match = line.code ? null : MARKER.exec(line.text);
    if (match === null) break;
    const value = match[2]!.trim();
    if (value.length === 0) return EMPTY_BLOCK;
    (match[1]!.toLowerCase() === "reply" ? replies : needsYou).unshift(value);
  }
  return { needsYou, replies };
}

export function extractNeedsYouLines(text: string): string[] {
  return [...extractMarkerBlock(text).needsYou];
}

function clip(text: string): string {
  return text.length > SUMMARY_MAX_CHARS ? `${text.slice(0, SUMMARY_MAX_CHARS - 1)}…` : text;
}

function inferAsk(text: string): string | null {
  const lines = proseLines(text);
  if (lines === null) return null;
  const last = lines[lines.length - 1]!.text.trim();
  // Only the closing paragraph counts: a question asked earlier was usually answered since.
  let start = lines.length - 1;
  while (start > 0 && lines[start - 1]!.text.trim() !== "" && !lines[start - 1]!.code) start -= 1;
  const closing = lines
    .slice(start)
    .map((line) => line.text.trim())
    .join(" ");
  const plain = last.replace(/[*_`>\s]+$/g, "");
  if (QUESTION_END.test(plain) || HANDOFF_MATCHERS.some((matcher) => matcher.test(closing))) {
    return clip(plain);
  }
  return null;
}

export function detectAsk(text: string): DetectedAsk | null {
  const marked = extractNeedsYouLines(text);
  if (marked.length > 0) return { kind: "marked", summary: clip(marked.join(" · ")) };
  const summary = inferAsk(text);
  return summary === null ? null : { kind: "inferred", summary };
}

/** Length of the message tail shells carry; a tail this long was cut from a longer message. */
export const ASK_TAIL_CHARS = 2000;

/**
 * Detects an ask in the end of a longer message. The cut is not on a line start and the fence
 * state before it is unknown, so the partial first line is dropped and both fence states are
 * tried: missing an ask settles the thread, while a spurious one only keeps it.
 */
export function detectAskInTail(tail: string, truncated: boolean): DetectedAsk | null {
  if (!truncated) return detectAsk(tail);
  const newline = tail.indexOf("\n");
  const whole = newline === -1 ? tail : tail.slice(newline + 1);
  return detectAsk(whole) ?? detectAsk(`\`\`\`\n${whole}`);
}
