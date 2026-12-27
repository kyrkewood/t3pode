import { describe, expect, it } from "vite-plus/test";

import { detectAsk } from "../askDetection.ts";

describe("Polish hand-off phrases", () => {
  it.each([
    ["Daj znać", "Naprawiłem pamięć podręczną.\n\nDaj znać, kiedy to u ciebie zadziała."],
    ["Daj mi znać", "Migracja jest gotowa.\n\nDaj mi znać, czy takie rozwiązanie ci odpowiada."],
    [
      "Czy mam",
      "Poprawka jest wprowadzona.\n\nCzy mam też zaktualizować dokumentację? Zrobię to od razu.",
    ],
    ["Jeśli chcesz", "Wszystko wdrożone. Jeśli chcesz, dopiszę jeszcze test do tej zmiany."],
    ["formal", "Zmiana jest wdrożona.\n\nProszę dać znać, jeśli czegoś brakuje."],
    ["gotowe do przeglądu", "Gałąź jest wypchnięta i gotowa do przeglądu."],
  ])("infers an ask from %s", (_label, text) => {
    expect(detectAsk(text)?.kind).toBe("inferred");
  });

  it.each([
    ["a plain report", "Naprawiłem błąd i wszystkie testy przechodzą."],
    [
      "a hand-off in an earlier paragraph",
      "Daj znać, co o tym myślisz.\n\nPotem poprawiłem testy i wszystko przechodzi.",
    ],
    ["an English report", "I fixed the bug and the checks pass. The branch is pushed."],
    ["a German report", "Ich habe den Fehler behoben und die Tests laufen durch."],
  ])("does not infer an ask from %s", (_label, text) => {
    expect(detectAsk(text)).toBeNull();
  });
});
