"use client";

import Link from "next/link";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { PageHeader, Section } from "@/components/ui/bits";
import { AgePicker, ComfortToggles, HelpLines, InstallSteps, useNeedsInstallHelp } from "@/components/welcome/pieces";

/** "Mon confort": Isabelle's own choices, her age, her privacy and where to find help. Only she sees this page. */
export default function ComfortPage() {
  const { t, lang } = useT();
  const consent = useWorld((s) => s.prefs.privacy.consent);
  const needsInstall = useNeedsInstallHelp();
  const date = consent ? new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", { dateStyle: "long" }).format(new Date(consent.at)) : null;

  return (
    <div className="space-y-4">
      <PageHeader title={t("comfort.title")} subtitle={t("comfort.subtitle")} emoji="🌷" />

      <Section title={`🌸 ${t("comfort.see")}`}>
        <ComfortToggles />
      </Section>

      <Section title={`🎂 ${t("comfort.age")}`}>
        <p className="mb-3 text-sm text-muted">{t("comfort.ageHint")}</p>
        <AgePicker />
      </Section>

      <Section title={`🔒 ${t("comfort.privacy")}`}>
        <div className="space-y-3">
          <p>{date ? t("comfort.consentGiven", { date }) : t("comfort.consentMissing")}{consent?.withParent ? ` ${t("comfort.consentWithParent")}` : ""}</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/privacy" className="btn btn-soft btn-sm">📜 {t("comfort.readPrivacy")}</Link>
            <Link href="/intro" className="btn btn-soft btn-sm">🎁 {t("comfort.replay")}</Link>
          </div>
        </div>
      </Section>

      {needsInstall && (
        <Section title={`📱 ${t("comfort.install")}`}>
          <InstallSteps />
        </Section>
      )}

      <Section title={`💬 ${t("help.title")}`}>
        <HelpLines />
      </Section>
    </div>
  );
}
