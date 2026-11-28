"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { usePeriod } from "@/lib/client/clock";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { Sky } from "@/components/home/Sky";
import { BootScreen } from "@/components/shell/BootScreen";
import { GiftReveal, WelcomeLetter } from "@/components/welcome/Scenes";

/** Replay the welcome (from "Mon confort"): the gift, Mimi, the world's name and Ewan's letter. Nothing is given twice. */
export default function IntroReplay() {
  const status = useWorld((s) => s.status);
  const onboarded = useWorld((s) => s.profile.onboarded);
  const tz = useWorld((s) => s.prefs.timezone);
  const period = usePeriod(tz);
  const router = useRouter();
  const { t } = useT();
  const [stage, setStage] = useState<"gift" | "letter">("gift");

  useEffect(() => {
    if (status === "auth") router.replace("/login");
    if (status === "ready" && !onboarded) router.replace("/");
  }, [status, onboarded, router]);

  if (status !== "ready") return <BootScreen error={status === "error"} />;
  return (
    <Sky period={period} className="relative flex min-h-dvh flex-col items-center justify-center overflow-x-hidden px-5 py-10">
      {stage === "gift" ? (
        <GiftReveal onDone={() => setStage("letter")} />
      ) : (
        <WelcomeLetter onDone={() => router.push("/home")} doneLabel={`🏠 ${t("intro.replayEnd")}`} />
      )}
    </Sky>
  );
}
