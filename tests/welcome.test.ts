import { describe, expect, it } from "vitest";
import { applyGameAction, initialGame, type EngineCtx } from "@/lib/game/engine";
import { WELCOME_GIFT } from "@/lib/game/rules";
import { mergeGames, sanitizeDeviceGame } from "@/lib/game/importCaps";
import { applyComfort, comfortState } from "@/lib/comfort";
import { defaultPrefs, mergePrefs } from "@/lib/defaults";
import { dateKey, seeded } from "@/lib/time";
import { gameActionSchema } from "@/lib/server/schemas";
import type { Preferences } from "@/lib/types";

const NOW = new Date("2026-12-06T10:00:00Z");
const today = dateKey(NOW, "Europe/Paris");
const ctx: EngineCtx = { now: NOW, tz: "Europe/Paris", rand: seeded(3), heartCap: 20 };

describe("welcome gift", () => {
  it("gives the items and coins exactly once", () => {
    const g0 = initialGame(today);
    const r = applyGameAction(g0, { type: "welcome" }, ctx);
    expect(r.game.coins).toBe(g0.coins + WELCOME_GIFT.coins);
    for (const uid of WELCOME_GIFT.items) expect(r.game.owned).toContain(uid);
    expect(r.game.welcomeGift).toBe(NOW.toISOString());
    expect(r.effects).toContainEqual({ type: "welcome_gift", items: [...WELCOME_GIFT.items], coins: WELCOME_GIFT.coins });
    // A refresh, a second tab or replaying the welcome can never give it again
    expect(() => applyGameAction(r.game, { type: "welcome" }, ctx)).toThrow(/already_done/);
  });

  it("is accepted by the server's action list", () => {
    expect(gameActionSchema.safeParse({ type: "welcome" }).success).toBe(true);
  });

  it("stays received after a device import, and after merging with the online world", () => {
    const received = applyGameAction(initialGame(today), { type: "welcome" }, ctx).game;
    const game = sanitizeDeviceGame(JSON.parse(JSON.stringify(received)), today, NOW.toISOString(), { capped: [] });
    expect(game.welcomeGift).toBe(received.welcomeGift);
    const merged = mergeGames(initialGame(today), game);
    expect(merged.welcomeGift).toBe(received.welcomeGift);
    expect(() => applyGameAction(merged, { type: "welcome" }, ctx)).toThrow(/already_done/);
  });
});

describe("Mon confort", () => {
  const base = (): Preferences => ({ ...defaultPrefs("fr"), wellness: { ...defaultPrefs("fr").wellness, foodEnabled: true, waterEnabled: true } });

  it("'nothing about food' switches both journals off and they stay off until she turns one on", () => {
    let p = applyComfort(base(), { noFood: true });
    expect(comfortState(p)).toMatchObject({ noFood: true, food: false, water: false });
    p = applyComfort(p, { noFood: false });
    expect(comfortState(p)).toMatchObject({ noFood: false, food: false, water: false });
    p = applyComfort(applyComfort(base(), { noFood: true }), { water: true });
    expect(comfortState(p)).toMatchObject({ noFood: false, water: true, food: false });
  });

  it("maps gentle animations, sound, quiet and readable onto the existing settings", () => {
    const p = applyComfort(base(), { gentle: true, sound: false, quiet: true, readable: true });
    expect(p.ui.animations).toBe("gentle");
    expect(p.ui.effects.sparkles).toBe(false);
    expect(p.ui.sound.enabled).toBe(false);
    expect(comfortState(p)).toMatchObject({ gentle: true, sound: false, quiet: true, readable: true });
    const back = applyComfort(p, { gentle: false });
    expect(back.ui.animations).toBe("normal");
    expect(back.ui.effects.sparkles).toBe(true);
  });

  it("an older saved world gets the comfort defaults and no consent yet", () => {
    const old = mergePrefs({ lang: "fr" } as Partial<Preferences>);
    expect(old.comfort).toEqual({ noFood: false, quiet: false, readable: false });
    expect(old.privacy.consent).toBeNull();
  });
});
