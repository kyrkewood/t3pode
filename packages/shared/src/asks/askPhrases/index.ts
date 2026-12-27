import { de } from "./de.ts";
import { en } from "./en.ts";
import { es } from "./es.ts";
import { fr } from "./fr.ts";
import { ja } from "./ja.ts";
import { ko } from "./ko.ts";
import { pl } from "./pl.ts";
import { pt_BR } from "./pt-BR.ts";
import { ru } from "./ru.ts";
import { sv } from "./sv.ts";
import type { AskPhrases } from "./types.ts";
import { zh } from "./zh.ts";

// Every language is tried on every message. Guessing the language of a short closing line is
// less reliable than the phrases are specific, so each table must only hold unambiguous hand-offs.
export const ASK_PHRASES: readonly AskPhrases[] = [en, de, sv, es, fr, pt_BR, ru, ja, zh, ko, pl];
