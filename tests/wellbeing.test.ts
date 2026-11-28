import { describe, expect, it } from "vitest";
import { defaultPrefs, mergePrefs } from "@/lib/defaults";
import { canChooseNutritionNumbers, nutritionNumbersAllowed } from "@/lib/wellness";
import { moodFor } from "@/lib/companion/mood";
import type { AgeGroup, Preferences } from "@/lib/types";

const withAge = (ageGroup: AgeGroup | null, showCalories: boolean): Preferences => {
  const p = defaultPrefs("fr");
  return { ...p, wellness: { ...p.wellness, showCalories }, privacy: { ...p.privacy, ageGroup } };
};

describe("gentle defaults for a new world", () => {
  it("starts with calories off, no drinking goal and no health data on Home", () => {
    const p = defaultPrefs("fr");
    expect(p.wellness.showCalories).toBe(false);
    expect(p.wellness.waterGoalMl).toBeNull();
    expect(p.privacy.wellnessOnHome).toBe(false);
    expect(p.privacy.ageGroup).toBeNull();
  });
});

describe("calories and other nutrition numbers", () => {
  it("are never shown before 18, even if the switch was on", () => {
    for (const age of [null, "under15", "15to17"] as const) {
      expect(nutritionNumbersAllowed(withAge(age, true))).toBe(false);
      expect(canChooseNutritionNumbers(withAge(age, true))).toBe(false);
    }
  });

  it("are shown to an adult only when she chose them herself", () => {
    expect(canChooseNutritionNumbers(withAge("adult", false))).toBe(true);
    expect(nutritionNumbersAllowed(withAge("adult", false))).toBe(false);
    expect(nutritionNumbersAllowed(withAge("adult", true))).toBe(true);
  });

  it("stay hidden for a world saved before the age question existed", () => {
    const old = mergePrefs({ lang: "fr", wellness: { foodEnabled: true, waterEnabled: true, showCalories: true, calorieReference: 1800, waterGoalMl: 1500, glassSizes: [250] } } as Partial<Preferences>);
    expect(old.wellness.showCalories).toBe(true); // her stored choice is kept…
    expect(old.wellness.calorieReference).toBe(1800); // …and so is the stored value
    expect(nutritionNumbersAllowed(old)).toBe(false); // but nothing is shown until her age allows it
  });
});

describe("Mimi's mood", () => {
  it("never depends on eating or drinking", () => {
    for (const period of ["morning", "afternoon", "evening"] as const) {
      expect(moodFor(period, "eat")).toBe(moodFor(period, null));
      expect(moodFor(period, "drink")).toBe(moodFor(period, null));
    }
    expect(moodFor("afternoon", "eat")).not.toBe("hungry");
  });
});
