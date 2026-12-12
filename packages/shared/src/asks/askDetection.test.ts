import { describe, expect, it } from "vite-plus/test";

import {
  detectAsk,
  detectAskInTail,
  extractMarkerBlock,
  extractNeedsYouLines,
} from "./askDetection.ts";

describe("extractNeedsYouLines", () => {
  it("reads trailing marker lines in order", () => {
    const text = "Done.\n\nNeeds you: merge #12?\nNeeds you: pick A or B for the retry policy";
    expect(extractNeedsYouLines(text)).toEqual(["merge #12?", "pick A or B for the retry policy"]);
  });

  it("accepts bold, bullet and case variants", () => {
    expect(extractNeedsYouLines("Ok\n\n**Needs you:** review PR #3")).toEqual(["review PR #3"]);
    expect(extractNeedsYouLines("Ok\n\n- needs you: approve the rename")).toEqual([
      "approve the rename",
    ]);
  });

  it("ignores a marker that is not at the end of the message", () => {
    expect(
      extractNeedsYouLines("Needs you: merge #12?\n\nThen I carried on and finished."),
    ).toEqual([]);
  });

  it("ignores a marker inside a code fence", () => {
    expect(extractNeedsYouLines("Use this format:\n```\nNeeds you: <ask>\n```")).toEqual([]);
  });

  it("ignores an empty marker", () => {
    expect(extractNeedsYouLines("Done.\n\nNeeds you:")).toEqual([]);
  });
});

describe("extractMarkerBlock", () => {
  it("reads Reply lines mixed into the trailing marker block", () => {
    const text =
      "Merged.\n\nNeeds you: merge #62 and #63\nReply: Merge #62 and #63\n**Reply:** Hold off for now";
    expect(extractMarkerBlock(text)).toEqual({
      needsYou: ["merge #62 and #63"],
      replies: ["Merge #62 and #63", "Hold off for now"],
    });
  });

  it("reads Reply lines without a Needs you line", () => {
    expect(extractMarkerBlock("PR is up.\n\nReply: Ship it")).toEqual({
      needsYou: [],
      replies: ["Ship it"],
    });
  });

  it("ignores a Reply line that is not at the end", () => {
    expect(extractMarkerBlock("Reply: Ship it\n\nThen I kept going.").replies).toEqual([]);
  });
});

describe("detectAsk", () => {
  it("marks a message with a Needs you line", () => {
    expect(detectAsk("All green.\n\nNeeds you: merge #12?")).toEqual({
      kind: "marked",
      summary: "merge #12?",
    });
  });

  it("joins several asks into one summary", () => {
    expect(detectAsk("x\n\nNeeds you: merge #1?\nNeeds you: pick A or B")).toEqual({
      kind: "marked",
      summary: "merge #1? · pick A or B",
    });
  });

  it.each([
    ["a closing question", "I changed the retry logic.\n\nShould I also update the docs?"],
    ["an invitation to review", "The PR is up.\n\nLet me know what you think."],
    ["a review hand-off", "Everything is implemented and ready for your review."],
    ["a wait for approval", "Branch is pushed.\n\nGive me the go-ahead and I'll open a PR."],
    ["a fullwidth question mark", "リトライ処理を変更しました。\n\nドキュメントも更新しますか？"],
    ["an Arabic question mark", "تم تعديل الكود.\n\nهل تريد المتابعة؟"],
  ])("infers an ask from %s", (_label, text) => {
    expect(detectAsk(text)?.kind).toBe("inferred");
  });

  it.each([
    ["a plain report", "Fixed the bug and added a test. All checks pass."],
    ["a question mid-message that was answered", "Why did it fail? The cache was stale.\n\nFixed."],
    ["a question inside a code block", "Run:\n```\nwhat is this?\n```\nDone."],
    ["an empty message", "   "],
    ["the agent going ahead itself", "I went ahead and opened the PR."],
    ["a go-ahead already given", 'Merged.\n\nI took "go for it" as the go-ahead to merge.'],
    [
      "a hand-off phrase inside a longer word",
      "Fixed it.\n\nThe cache should invalidate on write.",
    ],
  ])("does not infer an ask from %s", (_label, text) => {
    expect(detectAsk(text)).toBeNull();
  });
});

describe("detectAskInTail", () => {
  const ask = "Give me the go-ahead and I'll open a PR.";

  it("finds an ask when the cut landed inside a code fence", () => {
    const cut = `partial line\nmore code\n\`\`\`\n${ask}`;
    expect(detectAsk(cut)).toBeNull();
    expect(detectAskInTail(cut, true)?.kind).toBe("inferred");
  });

  it("drops the partial first line so a cut marker is not trusted", () => {
    expect(detectAskInTail("x Needs you: merge it\nAll done.", true)).toBeNull();
  });

  it("reads an untruncated message whole", () => {
    expect(detectAskInTail(ask, false)?.kind).toBe("inferred");
  });
});
