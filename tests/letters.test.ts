import { describe, expect, it } from "vitest";
import { CATEGORIES, EWAN_TEMPLATES, LIBRARY, fill, WELCOME_TEMPLATE_ID } from "@/lib/messages";
import {
  AUTO_LETTERS_PER_DAY, dayChance, detectTriggers, historyFrom, letterText, planLetters, QUIET_LETTER_CHANCE,
  type LetterPolicy, type Trigger,
} from "@/lib/letters/plan";
import { initialGame } from "@/lib/game/engine";
import { SEASONS } from "@/lib/seasons";
import type { GameState, Letter } from "@/lib/types";

const policy = (over: Partial<LetterPolicy> = {}): LetterPolicy => ({
  prefs: { auto: true, off: [], courier: true }, enabled: true, approved: new Set(), ...over,
});
const empty = historyFrom([], "2026-12-03", "Europe/Paris");
const params = { name: "Isabelle", mimi: "Mimi", world: "Le Petit Monde d’Isabelle" };
const seq = (n = 0) => () => ((n = (n * 9301 + 49297) % 233280) / 233280);
const asLetter = (d: ReturnType<typeof planLetters>[number], at: string): Letter => ({
  id: d.triggerKey, kind: "letter", title: "", body: "", deliverAt: at, openedAt: null,
  triggerKey: d.triggerKey, templateId: d.templateId, category: d.category, origin: d.origin,
});

describe("message library", () => {
  it("has at least 200 messages with stable, unique IDs", () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(200);
    const ids = LIBRARY.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_.-]{1,64}$/);
  });

  it("every message has real French and English (not copied) and the same placeholders", () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    for (const m of LIBRARY) {
      for (const lang of ["fr", "en"] as const) {
        expect(m.title[lang].trim(), m.id).not.toBe("");
        expect(m.body[lang].trim().length, m.id).toBeGreaterThan(20);
      }
      expect(m.body.fr, m.id).not.toBe(m.body.en);
      expect(ph(m.body.fr + m.title.fr), m.id).toBe(ph(m.body.en + m.title.en));
      for (const p of (m.body.fr + m.title.fr).matchAll(/\{(\w+)\}/g)) expect(["name", "mimi", "world", "level"], m.id).toContain(p[1]);
    }
  });

  it("never talks about food, weight, bodies, missed days or pressure", () => {
    const forbidden = [
      /\bmang(e|er|é|es|eons)\b/i, /\brepas\b/i, /\bnourriture\b/i, /\bfaim\b/i, /\bcalorie/i, /\bpoids\b/i, /\brégime\b/i,
      /\bmaigr/i, /\bgross(ir|is)\b/i, /\bgâteau/i, /\bchocolat/i, /\bbonbon/i, /\brecette/i, /\bcuisine\b/i,
      /\bcorps\b/i, /\bsilhouette\b/i, /\bm’as manqué/i, /\babsente?\b/i, /\boù étais-tu/i, /\btu dois\b/i, /\bil faut que tu\b/i,
      /\beat(s|ing)?\b/i, /\bfood\b/i, /\bmeals?\b/i, /\bhungry\b/i, /\bcalorie/i, /\bweight\b/i, /\bdiet\b/i, /\bskinny\b/i,
      /\bcake\b/i, /\bsnack/i, /\brecipe/i, /\bkitchen\b/i, /\bbody\b/i, /\bmissed you\b/i, /\bwhere were you\b/i,
      /\byou must\b/i, /\byou have to\b(?! accomplish| prove| be)/i, /\bstreak\b/i, /\brobux\b/i,
    ];
    for (const m of LIBRARY) {
      const text = [m.title.fr, m.body.fr, m.title.en, m.body.en].join(" ");
      for (const f of forbidden) expect(text, `${m.id} matches ${f}`).not.toMatch(f);
    }
  });

  it("covers every category, with at least 30 templates in Ewan's name", () => {
    for (const c of CATEGORIES) expect(LIBRARY.filter((m) => m.category === c).length, c).toBeGreaterThanOrEqual(15);
    expect(EWAN_TEMPLATES.length).toBeGreaterThanOrEqual(30);
  });

  it("only Ewan's own templates are signed with his name", () => {
    for (const m of LIBRARY) {
      if (m.category === "ewan") expect([m.signedAs, m.origin], m.id).toEqual(["ewan", "approved_template"]);
      else expect(m.signedAs, m.id).not.toBe("ewan");
      if (m.category === "family" || m.category === "friendship") expect(m.signedAs, m.id).toBe("world");
    }
  });

  it("has a letter for every real moment and every season, without Ewan's templates", () => {
    const mine = LIBRARY.filter((m) => m.category !== "ewan");
    for (const t of ["first_room", "first_outfit", "level", "birthday", "quiet"] as const) {
      expect(mine.some((m) => m.allowedTriggers.includes(t) && !m.milestone), t).toBe(true);
    }
    for (const ms of ["decorate_25", "decorate_100", "first_theme", "first_photo", "first_garden", "first_memory", "memories_10", "memories_25", "memories_50", "secret_room", "golden_first", "golden_all", "first_bottle"]) {
      expect(mine.some((m) => m.milestone === ms), ms).toBe(true);
    }
    for (const s of SEASONS) expect(mine.some((m) => m.season === s.id), s.id).toBe(true);
  });

  it("fills placeholders and never leaves one behind", () => {
    expect(fill("Coucou {name} ! Niveau {level}, {mimi}.", { name: "Isa", level: 4 })).toBe("Coucou Isa ! Niveau 4, Mimi.");
    expect(fill("Joyeux anniversaire, {name} !", {})).not.toMatch(/[{}]/);
  });
});

describe("which moments bring a letter", () => {
  const ctx = { today: "2026-12-03", birthday: null, seed: "u1" };
  const g0 = initialGame("2026-12-03");
  const withStats = (stats: GameState["stats"]): GameState => ({ ...g0, stats });

  it("the first decorated room, the first outfit and the first memory", () => {
    const t = detectTriggers(g0, withStats({ decorate: 3, customize_companion: 1, write_memory: 1 }), { type: "track", event: "decorate" }, [], ctx);
    expect(t.map((x) => x.key).sort()).toEqual(["first_outfit", "first_room", "memory:first_memory"]);
  });

  it("a milestone counts only once, when it is crossed", () => {
    expect(detectTriggers(withStats({ decorate: 24 }), withStats({ decorate: 26 }), { type: "track", event: "decorate" }, [], ctx).map((x) => x.key)).toEqual(["creative:decorate_25"]);
    expect(detectTriggers(withStats({ decorate: 26 }), withStats({ decorate: 30 }), { type: "track", event: "decorate" }, [], ctx)).toEqual([]);
  });

  it("a new level (the highest one), golden treasures and the welcome", () => {
    const t = detectTriggers(g0, g0, { type: "heart_pop", heartId: "h", variant: "golden" }, [
      { type: "level", level: 3 }, { type: "level", level: 4 },
      { type: "golden", treasure: "golden_heart", isNew: true, owned: 1, total: 6, message: 0 },
    ], ctx);
    expect(t.map((x) => x.key)).toEqual(["level:4", "discovery:golden_first"]);
    expect(detectTriggers(g0, g0, { type: "welcome" }, [{ type: "welcome_gift", items: [], coins: 150 }], ctx).map((x) => x.key)).toEqual(["welcome"]);
  });

  it("on a visit: her birthday, the season, and sometimes a quiet moment (the same answer all day)", () => {
    const t = detectTriggers(g0, g0, { type: "visit" }, [], { today: "2026-12-12", birthday: "12-12", seed: "u1" });
    expect(t.map((x) => x.type)).toContain("birthday");
    expect(t.find((x) => x.type === "special")?.key).toBe("special:christmas:2026");
    expect(detectTriggers(g0, g0, { type: "visit" }, [], { ...ctx, today: "2027-01-02" }).find((x) => x.type === "special")?.key).toBe("special:newyear:2026");
    const days = Array.from({ length: 400 }, (_, i) => `d${i}`);
    const share = days.filter((d) => dayChance("u1", d) < QUIET_LETTER_CHANCE).length / days.length;
    expect(share).toBeGreaterThan(0.38);
    expect(share).toBeLessThan(0.62);
    expect(dayChance("u1", "2026-12-03")).toBe(dayChance("u1", "2026-12-03"));
  });

  it("never reacts to food or water", () => {
    expect(detectTriggers(g0, g0, { type: "track", event: "open_diary" }, [], ctx)).toEqual([]);
  });
});

describe("planning letters", () => {
  const quiet = (day: string): Trigger => ({ type: "quiet", key: `quiet:${day}` });

  it("a quiet moment brings one letter, never in Ewan's name unless he approved it", () => {
    for (let i = 0; i < 60; i++) {
      const [d] = planLetters([quiet(`2026-12-${i}`)], empty, policy(), params, seq(i));
      expect(d.category).not.toBe("ewan");
      expect(d.signedAs).not.toBe("ewan");
      expect(d.i18n.fr.body).not.toMatch(/[{}]/);
    }
    const approved = new Set(EWAN_TEMPLATES.map((m) => m.id));
    const got = Array.from({ length: 80 }, (_, i) => planLetters([quiet(`d${i}`)], empty, policy({ approved }), params, seq(i))[0]);
    const mine = got.filter((d) => d.category === "ewan");
    expect(mine.length).toBeGreaterThan(0);
    for (const d of mine) expect([d.origin, d.signedAs]).toEqual(["approved_template", "ewan"]);
  });

  it("respects the categories she turned off, and her main switch", () => {
    const off = policy({ prefs: { auto: true, off: CATEGORIES.filter((c) => c !== "dreams"), courier: true } });
    for (let i = 0; i < 20; i++) expect(planLetters([quiet(`d${i}`)], empty, off, params, seq(i))[0].category).toBe("dreams");
    expect(planLetters([quiet("d")], empty, policy({ prefs: { auto: false, off: [], courier: true } }), params, seq())).toEqual([]);
    expect(planLetters([quiet("d")], empty, policy({ enabled: false }), params, seq())).toEqual([]);
  });

  it("the welcome letter always arrives (already read), even with automatic letters off", () => {
    const [d] = planLetters([{ type: "welcome", key: "welcome" }], empty, policy({ enabled: false }), params, seq());
    expect(d.templateId).toBe(WELCOME_TEMPLATE_ID);
    expect(d.opened).toBe(true);
    expect(d.signedAs).toBe("ewan");
    expect(d.i18n.fr.body).toContain("Bienvenue dans ton petit monde, Isabelle.");
  });

  it("at most one spontaneous letter and two automatic letters a day; birthday always", () => {
    const triggers: Trigger[] = [
      quiet("2026-12-12"), { type: "special", key: "special:christmas:2026", season: "christmas" },
      { type: "level", key: "level:3", level: 3 }, { type: "first_room", key: "first_room" },
      { type: "birthday", key: "birthday:2026" },
    ];
    const out = planLetters(triggers, empty, policy(), params, seq());
    expect(out.map((d) => d.triggerKey)).toEqual(["birthday:2026", "first_room", "level:3"]);
    expect(out.length - 1).toBe(AUTO_LETTERS_PER_DAY);
    const later = historyFrom(out.map((d) => asLetter(d, "2026-12-12T10:00:00Z")), "2026-12-12", "UTC");
    expect(planLetters([quiet("2026-12-12b")], later, policy(), params, seq())).toEqual([]);
  });

  it("the same moment never brings a second letter", () => {
    const first = planLetters([{ type: "first_room", key: "first_room" }], empty, policy(), params, seq());
    const h = historyFrom(first.map((d) => asLetter(d, "2026-11-01T10:00:00Z")), "2026-12-03", "UTC");
    for (let i = 0; i < 10; i++) expect(planLetters([{ type: "first_room", key: "first_room" }], h, policy(), params, seq(i))).toEqual([]);
    // Two triggers with the same key in one step: still one letter
    expect(planLetters([quiet("x"), quiet("x")], empty, policy(), params, seq()).length).toBe(1);
  });

  it("does not repeat a text until the others have been used", () => {
    let letters: Letter[] = [];
    const used: string[] = [];
    for (let i = 0; i < 90; i++) {
      const day = `2026-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`;
      const [d] = planLetters([quiet(day)], historyFrom(letters, day, "UTC"), policy(), params, seq(i));
      used.push(d.templateId);
      letters = [asLetter(d, `${day}T09:00:00Z`), ...letters];
    }
    expect(new Set(used).size).toBe(used.length);
    // and it spreads over the categories
    const cats = new Set(letters.map((l) => l.category));
    expect(cats.size).toBeGreaterThanOrEqual(9);
  });

  it("after a long time away, one visit brings at most one letter (no pile)", () => {
    const g0 = initialGame("2026-12-20");
    const t = detectTriggers(g0, g0, { type: "visit" }, [], { today: "2026-12-20", birthday: null, seed: "u-away" });
    expect(planLetters(t, empty, policy(), params, seq()).length).toBeLessThanOrEqual(1);
  });

  it("level letters mention the level she really reached", () => {
    const [d] = planLetters([{ type: "level", key: "level:7", level: 7 }], empty, policy(), params, seq());
    expect(d.i18n.fr.title + d.i18n.fr.body).toMatch(/7/);
    expect(d.i18n.en.title + d.i18n.en.body).toMatch(/7/);
  });

  it("history counts today's automatic letters in her time zone, not the welcome or birthday", () => {
    const l = (key: string, at: string): Letter => ({ id: key, kind: "letter", title: "", body: "", deliverAt: at, openedAt: null, triggerKey: key, templateId: "x" });
    const h = historyFrom([l("welcome", "2026-12-03T08:00:00Z"), l("birthday:2026", "2026-12-03T08:00:00Z"), l("quiet:2026-12-03", "2026-12-02T23:30:00Z"), l("level:2", "2026-12-02T10:00:00Z")], "2026-12-03", "Europe/Paris");
    expect(h.autoToday).toBe(1);
    expect(h.spontaneousToday).toBe(1);
  });
});

describe("showing a letter", () => {
  const base: Letter = { id: "1", kind: "letter", title: "Old", body: "Old body", deliverAt: "", openedAt: null };
  it("uses her language, then the other one, then the old text", () => {
    expect(letterText({ ...base, i18n: { fr: { title: "T", body: "Corps" }, en: { title: "T", body: "Body" } } }, "en").body).toBe("Body");
    expect(letterText({ ...base, i18n: { fr: { title: "", body: "Seulement en français" } } }, "en").body).toBe("Seulement en français");
    expect(letterText(base, "fr").body).toBe("Old body");
  });
});
