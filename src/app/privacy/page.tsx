"use client";

import Link from "next/link";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { PRIVACY_EN, PRIVACY_FR } from "@/lib/privacyText";

export default function PrivacyPage() {
  const { t, lang } = useT();
  const status = useWorld((s) => s.status);
  const rows = lang === "fr" ? PRIVACY_FR : PRIVACY_EN;
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <Link href={status === "ready" ? "/settings" : "/"} className="btn btn-ghost btn-sm">← {t("common.back")}</Link>
      <h1 className="logo-type mt-4 text-4xl">🔒 {t("privacy.title")}</h1>
      <p className="mt-2 text-lg">{t("privacy.intro")}</p>
      <div className="mt-6 space-y-3">
        {rows.map(([h, p]) => (
          <section key={h} className="card p-5">
            <h2 className="title relative z-[1] text-lg">{h}</h2>
            <p className="relative z-[1] mt-1 leading-relaxed">{p}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
