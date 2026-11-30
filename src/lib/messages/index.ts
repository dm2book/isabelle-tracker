// The message library: one place for every letter text, in French and English, with stable IDs.
import type { Lang, LetterText, MessageCategory } from "../types";
import type { LocalizedMessage } from "./define";
import { MIMI } from "./library/mimi";
import { COMFORT, CONFIDENCE, DREAMS } from "./library/heart";
import { CELEBRATION, CREATIVITY, MEMORIES } from "./library/moments";
import { FAMILY, FRIENDSHIP, SEASONAL } from "./library/together";
import { EWAN, WELCOME_TEMPLATE_ID } from "./library/ewan";

export type { LocalizedMessage, TriggerType } from "./define";
export { WELCOME_TEMPLATE_ID };

export const LIBRARY: readonly LocalizedMessage[] = [
  ...MIMI, ...DREAMS, ...CONFIDENCE, ...COMFORT, ...CREATIVITY, ...MEMORIES, ...CELEBRATION,
  ...FAMILY, ...FRIENDSHIP, ...SEASONAL, ...EWAN,
];

export const MESSAGE_MAP: ReadonlyMap<string, LocalizedMessage> = new Map(LIBRARY.map((m) => [m.id, m]));

/** Order used in settings and filters. */
export const CATEGORIES: readonly MessageCategory[] = [
  "ewan", "mimi", "dreams", "confidence", "comfort", "creativity", "memories", "celebration", "family", "friendship", "seasonal",
];

/** Ewan's templates that he can approve (the welcome letter is already approved: he approved its text). */
export const EWAN_TEMPLATES = EWAN.filter((m) => m.id !== WELCOME_TEMPLATE_ID);

export interface MessageParams {
  name?: string;
  mimi?: string;
  world?: string;
  level?: number;
}

export function fill(text: string, p: MessageParams): string {
  return text
    .replace(/\{(name|mimi|world|level)\}/g, (_, k: keyof MessageParams) => {
      const v = p[k];
      return v !== undefined && v !== "" ? String(v) : k === "mimi" ? "Mimi" : "";
    })
    .replace(/ {2,}/g, " ")
    .replace(/ ,/g, ",");
}

export function renderMessage(m: LocalizedMessage, lang: Lang, p: MessageParams): LetterText {
  return { title: fill(m.title[lang], p), body: fill(m.body[lang], p) };
}
