"use client";

// Small building blocks shared by the welcome flow and the "Mon confort" page.
import { useSyncExternalStore } from "react";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { Toggle } from "@/components/ui/bits";
import { applyComfort, comfortState, type ComfortChoices } from "@/lib/comfort";
import type { AgeGroup } from "@/lib/types";

/** Bump this when the privacy page changes in a way that needs a new "I agree". */
export const PRIVACY_VERSION = "2026-11-30";

const AGE_OPTIONS: (AgeGroup | "none")[] = ["under15", "15to17", "adult", "none"];

export function AgePicker() {
  const { t } = useT();
  const age = useWorld((s) => s.prefs.privacy.ageGroup);
  const updatePrefs = useWorld((s) => s.updatePrefs);
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t("onboarding.ageTitle")}>
      {AGE_OPTIONS.map((o) => {
        const value = o === "none" ? null : o;
        const on = age === value;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => updatePrefs((p) => ({ ...p, privacy: { ...p.privacy, ageGroup: value } }))}
            className={`btn ${on ? "btn-primary" : "btn-soft"} justify-center`}
          >
            {t(`onboarding.ageOptions.${o}`)}
          </button>
        );
      })}
    </div>
  );
}

export function ComfortToggles({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  const prefs = useWorld((s) => s.prefs);
  const updatePrefs = useWorld((s) => s.updatePrefs);
  const c = comfortState(prefs);
  const set = (change: Partial<ComfortChoices>) => updatePrefs((p) => applyComfort(p, change));
  return (
    <div className="space-y-2">
      <div className="divide-y-2 divide-dashed divide-line">
        <Toggle label={t("comfort.food")} hint={t("comfort.foodHint")} checked={c.food} onChange={(v) => set({ food: v })} />
        <Toggle label={t("comfort.water")} hint={t("comfort.waterHint")} checked={c.water} onChange={(v) => set({ water: v })} />
        <Toggle label={t("comfort.noFood")} hint={t("comfort.noFoodHint")} checked={c.noFood} onChange={(v) => set({ noFood: v })} />
        <Toggle label={t("comfort.gentle")} hint={t("comfort.gentleHint")} checked={c.gentle} onChange={(v) => set({ gentle: v })} />
        <Toggle label={t("comfort.sound")} checked={c.sound} onChange={(v) => set({ sound: v })} />
        <Toggle label={t("comfort.quiet")} hint={t("comfort.quietHint")} checked={c.quiet} onChange={(v) => set({ quiet: v })} />
        <Toggle label={t("comfort.readable")} checked={c.readable} onChange={(v) => set({ readable: v })} />
      </div>
      {!compact && <p className="text-sm text-muted">🔒 {t("comfort.healthNote")}</p>}
    </div>
  );
}

/** Help lines in France, checked against official sources (sante.fr, Santé publique France), November 2026. */
export function HelpLines() {
  const { t } = useT();
  return (
    <div className="space-y-3">
      <p>{t("help.intro")}</p>
      <div className="card-flat p-3">
        <p className="font-bold">{t("help.fsj")} · <a className="underline" href="tel:0800235236">{t("help.fsjNumber")}</a></p>
        <p className="text-sm text-muted">{t("help.fsjHint")}</p>
      </div>
      <div className="card-flat p-3">
        <p className="font-bold"><a className="underline" href="tel:3114">{t("help.n3114")}</a></p>
        <p className="text-sm text-muted">{t("help.n3114Hint")}</p>
      </div>
      <p className="text-sm font-bold">{t("help.emergency")}</p>
      <p className="text-xs text-muted">{t("help.note")}</p>
    </div>
  );
}

const noSubscribe = () => () => {};

/** True on an iPhone or iPad in Safari when the app is not yet on the Home Screen. */
export function useNeedsInstallHelp(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      const ua = navigator.userAgent;
      const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      return ios && !standalone;
    },
    () => false,
  );
}

export function InstallSteps() {
  const { t, tl } = useT();
  return (
    <div className="space-y-3">
      <p>{t("intro.installWhy")}</p>
      <ol className="space-y-2">
        {tl("intro.installSteps").map((s, i) => (
          <li key={i} className="card-flat flex items-start gap-3 p-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary font-bold text-on-primary">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
