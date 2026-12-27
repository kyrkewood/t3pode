import type { AskPhrases } from "./types.ts";

export const pl = {
  bounded: true,
  phrases: [
    "daj znać",
    "daj mi znać",
    "proszę dać znać",
    "czy mam",
    "czy chcesz",
    "jeśli chcesz",
    "jeżeli chcesz",
    "jeśli wolisz",
    "jeśli sobie życzysz",
    "czekam na twoją decyzję",
    "czekam na twoją odpowiedź",
    "gotowe do przeglądu",
    "gotowy do przeglądu",
    "gotowa do przeglądu",
    "gotowe do review",
  ],
} as const satisfies AskPhrases;
