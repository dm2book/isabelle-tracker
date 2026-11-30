import type { Lang, Preferences, Profile, WorldSnapshot } from "./types";
import { DEFAULT_PALETTES, DEFAULT_THEME_ID } from "./theme/themes";
import { DEFAULT_TZ, dateKey } from "./time";
import { initialGame } from "./game/engine";
import { starterRooms } from "./rooms/templates";

export function defaultPrefs(lang: Lang = "fr"): Preferences {
  return {
    lang,
    mode: "auto",
    themeId: DEFAULT_THEME_ID,
    customThemes: [],
    palettes: DEFAULT_PALETTES.map((p) => ({ ...p, colors: [...p.colors] })),
    favoritePaletteId: DEFAULT_PALETTES[0].id,
    ui: {
      font: "nunito",
      buttonStyle: "bubbly",
      radius: 22,
      cardStyle: "sticker",
      iconStyle: "cute",
      pattern: "hearts",
      animations: "normal",
      effects: { hearts: true, sparkles: true, seasonal: true, timeOfDay: true },
      sound: { enabled: true, volume: 0.5 },
    },
    notifications: {
      kinds: { reminder: true, message: true, gift: true, quest: true, event: true, rare: true, birthday: true },
      reminders: {
        morning: { enabled: false, time: "09:00" },
        afternoon: { enabled: false, time: "15:30" },
        evening: { enabled: false, time: "20:30" },
      },
      breakReminder: false,
      quietHours: { enabled: true, start: "22:30", end: "08:00" },
      push: false,
    },
    timezone: DEFAULT_TZ,
    companion: {
      name: "Mimi",
      // New worlds start with vanilla fur and the star clip. Existing worlds keep their own choices.
      fur: "#FFF4E6",
      bowColor: "#FF8DC0",
      bow: "star",
      outfit: null,
      outfitColor: null,
      accessory: null,
    },
    wellness: {
      foodEnabled: true,
      waterEnabled: true,
      // Calories stay off: they are only offered to an adult who chooses them (see lib/wellness.ts).
      showCalories: false,
      calorieReference: null,
      // No drinking goal unless Isabelle sets one herself.
      waterGoalMl: null,
      glassSizes: [150, 250, 330, 500],
    },
    // Food and water stay off Home, so nobody looking at the screen sees them, unless Isabelle chooses otherwise.
    privacy: { wellnessOnHome: false, ageGroup: null, consent: null },
    comfort: { noFood: false, quiet: false, readable: false },
    letters: { auto: true, off: [], courier: true },
    roomPresets: [],
    favoriteItems: [],
    tasks: [],
  };
}

export function defaultProfile(): Profile {
  return { displayName: "Isabelle", worldName: "Le Petit Monde d’Isabelle", birthday: null, onboarded: false };
}

export function emptySnapshot(lang: Lang = "fr"): WorldSnapshot {
  const today = dateKey(new Date(), DEFAULT_TZ);
  return {
    profile: defaultProfile(),
    prefs: defaultPrefs(lang),
    rooms: starterRooms(lang),
    food: [],
    water: [],
    diary: [],
    events: [],
    scrapbook: [],
    game: initialGame(today),
    notifications: [],
    letters: [],
    gifts: [],
  };
}

/** Mimi's look in worlds created before Mimi 2.0 (used only to fill fields an old save is missing). */
export const LEGACY_COMPANION = { fur: "#FFFFFF", bowColor: "#FF5C8A", bow: "classic" } as const;

/** Merge a possibly-partial preferences object over defaults (for forward compatibility). */
export function mergePrefs(p: Partial<Preferences> | null | undefined): Preferences {
  const d = defaultPrefs(p?.lang ?? "fr");
  if (!p) return d;
  return {
    ...d,
    ...p,
    ui: { ...d.ui, ...(p.ui ?? {}), effects: { ...d.ui.effects, ...(p.ui?.effects ?? {}) }, sound: { ...d.ui.sound, ...(p.ui?.sound ?? {}) } },
    notifications: {
      ...d.notifications,
      ...(p.notifications ?? {}),
      kinds: { ...d.notifications.kinds, ...(p.notifications?.kinds ?? {}) },
      reminders: { ...d.notifications.reminders, ...(p.notifications?.reminders ?? {}) },
      quietHours: { ...d.notifications.quietHours, ...(p.notifications?.quietHours ?? {}) },
    },
    // An existing companion keeps its own look. A field missing from an older saved world falls back
    // to the original look (white, classic bow), never to the new-world defaults.
    companion: p.companion ? { ...d.companion, ...LEGACY_COMPANION, ...p.companion } : d.companion,
    wellness: { ...d.wellness, ...(p.wellness ?? {}) },
    privacy: { ...d.privacy, ...(p.privacy ?? {}) },
    comfort: { ...d.comfort, ...(p.comfort ?? {}) },
    letters: { ...d.letters, ...(p.letters ?? {}), off: Array.isArray(p.letters?.off) ? p.letters.off : d.letters.off },
    customThemes: p.customThemes ?? [],
    palettes: p.palettes ?? d.palettes,
    roomPresets: p.roomPresets ?? [],
    favoriteItems: p.favoriteItems ?? [],
    tasks: p.tasks ?? [],
  };
}
