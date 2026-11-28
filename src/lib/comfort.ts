// "Mon confort": Isabelle's own choices about what she sees. Each choice maps onto the existing
// preferences (journals, animations, sounds) so every screen keeps a single source of truth.
import type { Preferences } from "./types";

export interface ComfortChoices {
  food: boolean;
  water: boolean;
  noFood: boolean;
  gentle: boolean;
  sound: boolean;
  quiet: boolean;
  readable: boolean;
}

export function comfortState(p: Preferences): ComfortChoices {
  return {
    food: p.wellness.foodEnabled && !p.comfort.noFood,
    water: p.wellness.waterEnabled && !p.comfort.noFood,
    noFood: p.comfort.noFood,
    gentle: p.ui.animations === "gentle" || p.ui.animations === "off",
    sound: p.ui.sound.enabled,
    quiet: p.comfort.quiet,
    readable: p.comfort.readable,
  };
}

/** Apply one or more choices and return new preferences (nothing else is touched). */
export function applyComfort(p: Preferences, change: Partial<ComfortChoices>): Preferences {
  let next: Preferences = { ...p, wellness: { ...p.wellness }, comfort: { ...p.comfort }, ui: { ...p.ui, effects: { ...p.ui.effects }, sound: { ...p.ui.sound } } };
  if (change.noFood !== undefined) {
    next.comfort.noFood = change.noFood;
    // "Nothing about food" switches both journals off. Turning it off again leaves them off:
    // she turns each one back on herself if she wants it.
    if (change.noFood) {
      next.wellness.foodEnabled = false;
      next.wellness.waterEnabled = false;
    }
  }
  if (change.food !== undefined) {
    next.wellness.foodEnabled = change.food;
    if (change.food) next.comfort.noFood = false;
  }
  if (change.water !== undefined) {
    next.wellness.waterEnabled = change.water;
    if (change.water) next.comfort.noFood = false;
  }
  if (change.gentle !== undefined) {
    next.ui.animations = change.gentle ? "gentle" : "normal";
    next.ui.effects.sparkles = !change.gentle;
  }
  if (change.sound !== undefined) next.ui.sound.enabled = change.sound;
  if (change.quiet !== undefined) next.comfort.quiet = change.quiet;
  if (change.readable !== undefined) next = { ...next, comfort: { ...next.comfort, readable: change.readable } };
  return next;
}
