// Automatic letters: which real moments bring a letter, and how often. Pure functions shared by the
// server (cloud mode) and the device (local mode); the database makes every trigger single-use.
//
// Rules (from the brief):
// - at most one spontaneous letter a day (a quiet moment or a season), plus at most one extra for a
//   real milestone; her welcome letter and her birthday letter always arrive;
// - only real, recorded moments; never food, weight, calories or days she was away;
// - no pile of letters after an absence: a moment only counts when it happens;
// - she can turn categories (or all automatic letters) off; Ewan has a main switch;
// - nothing is ever signed with Ewan's name unless he approved that exact template.
import type { Effect, GameEventType, GameState, Lang, Letter, LetterPrefs, LetterText, MessageCategory } from "../types";
import type { GameAction } from "../game/engine";
import { LIBRARY, renderMessage, WELCOME_TEMPLATE_ID, type LocalizedMessage, type MessageParams, type TriggerType } from "../messages";
import { activeSeasons, isBirthday, type SeasonId } from "../seasons";
import { dateKey } from "../time";

export const AUTO_LETTERS_PER_DAY = 2;
export const SPONTANEOUS_LETTERS_PER_DAY = 1;
/** Chance that a day brings a quiet-moment letter (decided once per day, the same on every device). */
export const QUIET_LETTER_CHANCE = 0.5;

export interface Trigger {
  type: TriggerType;
  /** Single-use key, e.g. "first_room", "level:5", "quiet:2026-12-03". */
  key: string;
  milestone?: string;
  season?: SeasonId;
  level?: number;
}

const ORDER: Record<TriggerType, number> = {
  welcome: 0, birthday: 1, discovery: 2, first_room: 3, first_outfit: 3, memory: 3, creative: 3, level: 4, special: 5, quiet: 6,
};
/** Always delivered, whatever the daily limits (once ever, or once a year). */
const EXEMPT: ReadonlySet<TriggerType> = new Set(["welcome", "birthday"]);
const SPONTANEOUS: ReadonlySet<TriggerType> = new Set(["special", "quiet"]);

/** Stat thresholds that are real milestones. */
const STAT_MILESTONES: { stat: GameEventType; at: number; type: TriggerType; milestone?: string }[] = [
  { stat: "decorate", at: 1, type: "first_room" },
  { stat: "decorate", at: 25, type: "creative", milestone: "decorate_25" },
  { stat: "decorate", at: 100, type: "creative", milestone: "decorate_100" },
  { stat: "customize_companion", at: 1, type: "first_outfit" },
  { stat: "change_theme", at: 1, type: "creative", milestone: "first_theme" },
  { stat: "photo_room", at: 1, type: "creative", milestone: "first_photo" },
  { stat: "visit_garden", at: 1, type: "creative", milestone: "first_garden" },
  { stat: "write_memory", at: 1, type: "memory", milestone: "first_memory" },
  { stat: "write_memory", at: 10, type: "memory", milestone: "memories_10" },
  { stat: "write_memory", at: 25, type: "memory", milestone: "memories_25" },
  { stat: "write_memory", at: 50, type: "memory", milestone: "memories_50" },
  { stat: "secret_found", at: 1, type: "discovery", milestone: "secret_room" },
];

/** A small stable hash in [0,1): the same day gives the same answer, on every device and every retry. */
export function dayChance(seed: string, day: string): number {
  let h = 2166136261;
  for (const ch of `${seed}:${day}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** The year a season started in (New Year and winter run across two calendar years). */
function seasonYear(id: SeasonId, today: string): number {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return (id === "newyear" || id === "winter") && month <= 2 ? year - 1 : year;
}

export interface TriggerCtx {
  today: string;
  /** "MM-DD" or null. */
  birthday: string | null;
  /** Per-person seed for the quiet-moment chance (the user ID in the cloud). */
  seed: string;
  /** Before the welcome is finished, a visit brings nothing (her name may not be chosen yet). */
  onboarded?: boolean;
}

/** Which real moments happened in one game step. `before`/`after` are the game state around it. */
export function detectTriggers(before: GameState, after: GameState, action: GameAction, effects: Effect[], ctx: TriggerCtx): Trigger[] {
  const out: Trigger[] = [];
  for (const m of STAT_MILESTONES) {
    if ((before.stats[m.stat] ?? 0) < m.at && (after.stats[m.stat] ?? 0) >= m.at) {
      out.push({ type: m.type, key: m.milestone ? `${m.type}:${m.milestone}` : m.type, ...(m.milestone ? { milestone: m.milestone } : {}) });
    }
  }
  const levels = effects.filter((e): e is Extract<Effect, { type: "level" }> => e.type === "level");
  if (levels.length) {
    const level = Math.max(...levels.map((l) => l.level));
    out.push({ type: "level", key: `level:${level}`, level });
  }
  for (const e of effects) {
    if (e.type === "golden" && e.isNew && e.owned === 1) out.push({ type: "discovery", key: "discovery:golden_first", milestone: "golden_first" });
    if (e.type === "golden" && e.isNew && e.owned >= e.total) out.push({ type: "discovery", key: "discovery:golden_all", milestone: "golden_all" });
    if (e.type === "welcome_gift") out.push({ type: "welcome", key: "welcome" });
  }
  if (action.type === "bottle_open" && !before.history.some((h) => h.kind === "bottle")) {
    out.push({ type: "discovery", key: "discovery:first_bottle", milestone: "first_bottle" });
  }
  if (action.type === "visit" && ctx.onboarded !== false) {
    if (isBirthday(ctx.today, ctx.birthday)) out.push({ type: "birthday", key: `birthday:${ctx.today.slice(0, 4)}` });
    const season = activeSeasons(ctx.today)[0];
    if (season) out.push({ type: "special", key: `special:${season.id}:${seasonYear(season.id, ctx.today)}`, season: season.id });
    if (dayChance(ctx.seed, ctx.today) < QUIET_LETTER_CHANCE) out.push({ type: "quiet", key: `quiet:${ctx.today}` });
  }
  return out;
}

/** What she already received (the most recent letters, newest first). */
export interface LetterHistory {
  keys: ReadonlySet<string>;
  /** Template IDs, newest first, so the same text does not come back too soon. */
  recentTemplates: readonly string[];
  autoToday: number;
  spontaneousToday: number;
  lastCategory: MessageCategory | null;
}

const isAuto = (l: Letter) => !!l.triggerKey;
const isSpontaneous = (key: string) => key.startsWith("quiet:") || key.startsWith("special:");

export function historyFrom(letters: readonly Letter[], today: string, tz: string): LetterHistory {
  const sorted = [...letters].sort((a, b) => (a.deliverAt < b.deliverAt ? 1 : -1));
  const todays = sorted.filter((l) => isAuto(l) && dateKey(new Date(l.deliverAt), tz) === today);
  const counted = todays.filter((l) => !l.triggerKey!.startsWith("welcome") && !l.triggerKey!.startsWith("birthday:"));
  return {
    keys: new Set(sorted.filter(isAuto).map((l) => l.triggerKey!)),
    recentTemplates: sorted.filter((l) => l.templateId).map((l) => l.templateId!),
    autoToday: counted.length,
    spontaneousToday: counted.filter((l) => isSpontaneous(l.triggerKey!)).length,
    lastCategory: (sorted.find(isAuto)?.category as MessageCategory | undefined) ?? null,
  };
}

export interface LetterPolicy {
  prefs: LetterPrefs;
  /** Ewan's main switch for automatic letters. */
  enabled: boolean;
  /** Templates Ewan approved (his name is never used otherwise). */
  approved: ReadonlySet<string>;
}

export interface LetterDraft {
  triggerKey: string;
  templateId: string;
  origin: LocalizedMessage["origin"];
  category: MessageCategory;
  signedAs: LocalizedMessage["signedAs"];
  envelope: LocalizedMessage["envelope"];
  i18n: Record<Lang, LetterText>;
  /** The welcome letter is stored as already read: she just read it in the welcome. */
  opened: boolean;
}

function candidates(t: Trigger, policy: LetterPolicy): LocalizedMessage[] {
  return LIBRARY.filter((m) => {
    if (!m.enabled || !m.allowedTriggers.includes(t.type)) return false;
    if (t.type === "welcome") return m.id === WELCOME_TEMPLATE_ID;
    if (m.category === "ewan" && !policy.approved.has(m.id)) return false;
    if (policy.prefs.off.includes(m.category)) return false;
    if (t.milestone) return m.milestone === t.milestone;
    if (t.season) return m.season === t.season;
    return !m.milestone;
  });
}

function choose(list: LocalizedMessage[], history: LetterHistory, rand: () => number, spreadCategories: boolean): LocalizedMessage | null {
  if (!list.length) return null;
  const used = new Map(history.recentTemplates.map((id, i) => [id, i] as const));
  let pool = list.filter((m) => !used.has(m.id));
  if (!pool.length) {
    // Everything was used already: take the ones used longest ago.
    const oldest = Math.max(...list.map((m) => used.get(m.id) ?? 0));
    pool = list.filter((m) => (used.get(m.id) ?? 0) >= oldest - 2);
  }
  if (spreadCategories) {
    // Pick a category first (not the same as last time when possible), then a text inside it.
    const cats = [...new Set(pool.map((m) => m.category))];
    const fresh = cats.filter((c) => c !== history.lastCategory);
    const pickFrom = fresh.length ? fresh : cats;
    const cat = pickFrom[Math.floor(rand() * pickFrom.length) % pickFrom.length];
    pool = pool.filter((m) => m.category === cat);
  }
  return pool[Math.floor(rand() * pool.length) % pool.length];
}

/** Decide which letters (if any) these moments bring. Never more than the daily limits allow. */
export function planLetters(
  triggers: Trigger[], history: LetterHistory, policy: LetterPolicy, params: MessageParams, rand: () => number,
): LetterDraft[] {
  const out: LetterDraft[] = [];
  let auto = history.autoToday;
  let spontaneous = history.spontaneousToday;
  const recent = [...history.recentTemplates];
  const seen = new Set(history.keys);
  let lastCategory = history.lastCategory;
  for (const t of [...triggers].sort((a, b) => ORDER[a.type] - ORDER[b.type])) {
    if (seen.has(t.key)) continue;
    if (t.type !== "welcome" && (!policy.enabled || !policy.prefs.auto)) continue;
    const exempt = EXEMPT.has(t.type);
    if (!exempt && auto >= AUTO_LETTERS_PER_DAY) continue;
    if (SPONTANEOUS.has(t.type) && spontaneous >= SPONTANEOUS_LETTERS_PER_DAY) continue;
    const m = choose(candidates(t, policy), { ...history, recentTemplates: recent, lastCategory }, rand, t.type === "quiet");
    if (!m) continue;
    const p = { ...params, ...(t.level ? { level: t.level } : {}) };
    out.push({
      triggerKey: t.key,
      templateId: m.id,
      origin: m.origin,
      category: m.category,
      signedAs: m.signedAs,
      envelope: m.envelope,
      i18n: { fr: renderMessage(m, "fr", p), en: renderMessage(m, "en", p) },
      opened: t.type === "welcome",
    });
    seen.add(t.key);
    recent.unshift(m.id);
    lastCategory = m.category;
    if (!exempt) auto += 1;
    if (SPONTANEOUS.has(t.type)) spontaneous += 1;
  }
  return out;
}

/** The text to show for a letter in her language (falls back to the other language, then to the old fields). */
export function letterText(l: Letter, lang: Lang): LetterText {
  const other: Lang = lang === "fr" ? "en" : "fr";
  const t = l.i18n?.[lang] ?? l.i18n?.[other];
  return t && (t.title || t.body) ? t : { title: l.title, body: l.body };
}

/** Who signs a letter. Letters from before this version were all written by Ewan. */
export function signerOf(l: Letter) {
  return l.signedAs ?? "ewan";
}
