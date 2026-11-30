// Building blocks for the message library: every message has a stable ID, a category, who signs it,
// natural French and English (never a word-for-word translation), and the moments it may be used for.
import type { EnvelopeStyle, LetterSigner, MessageCategory, MessageOrigin } from "../types";
import type { SeasonId } from "../seasons";

/** The real moments that may bring an automatic letter. Never food, weight, or days she was away. */
export type TriggerType =
  | "welcome"
  | "first_room"
  | "first_outfit"
  | "creative"
  | "memory"
  | "level"
  | "discovery"
  | "birthday"
  | "special"
  | "quiet";

export interface LocalizedMessage {
  /** Stable ID, e.g. "mimi.little_star". Never reused for another text. */
  id: string;
  category: MessageCategory;
  origin: MessageOrigin;
  signedAs: LetterSigner;
  envelope: EnvelopeStyle;
  title: { fr: string; en: string };
  /** May use {name} (her first name), {mimi} (her companion's name), {world} (her world) and {level}. */
  body: { fr: string; en: string };
  allowedTriggers: TriggerType[];
  /** For a "special" (seasonal) letter: the season it belongs to. */
  season?: SeasonId;
  /** For a milestone letter: which one (e.g. "decorate_25", "golden_all"). */
  milestone?: string;
  enabled: boolean;
}

type Pair = readonly [title: string, body: string];
interface Extra {
  season?: SeasonId;
  milestone?: string;
  envelope?: EnvelopeStyle;
}

/** A small factory per category, so each library file stays readable. */
export function category(cat: MessageCategory, origin: MessageOrigin, signedAs: LetterSigner, envelope: EnvelopeStyle) {
  return (id: string, triggers: TriggerType[], fr: Pair, en: Pair, extra: Extra = {}): LocalizedMessage => ({
    id: `${cat}.${id}`,
    category: cat,
    origin,
    signedAs,
    envelope: extra.envelope ?? envelope,
    title: { fr: fr[0], en: en[0] },
    body: { fr: fr[1], en: en[1] },
    allowedTriggers: triggers,
    ...(extra.season ? { season: extra.season } : {}),
    ...(extra.milestone ? { milestone: extra.milestone } : {}),
    enabled: true,
  });
}
