import type { AskPhrases } from "./types.ts";

export const en = {
  bounded: true,
  phrases: [
    "let me know",
    "ready for your review",
    "ready for a review",
    "ready for review",
    "want me to",
    "should i",
    "shall i",
    "would you like",
    "your call",
    "me the go-ahead",
    "your go-ahead",
    "say the word",
  ],
} as const satisfies AskPhrases;
