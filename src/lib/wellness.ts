// One place decides whether nutrition numbers (calories, grams, nutrients) may appear anywhere.
// They are only for an adult who chooses them herself: the age is the one Isabelle enters herself,
// and an unknown age counts as under 18. Stored values are never deleted, only hidden.
import type { Preferences } from "./types";

/** May the calorie option be offered at all (in Réglages and on the food page)? */
export function canChooseNutritionNumbers(prefs: Preferences): boolean {
  return prefs.privacy.ageGroup === "adult";
}

/** Should calories, grams and nutrient numbers be shown right now? */
export function nutritionNumbersAllowed(prefs: Preferences): boolean {
  return canChooseNutritionNumbers(prefs) && prefs.wellness.showCalories;
}
