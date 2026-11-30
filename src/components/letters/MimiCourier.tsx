"use client";

// Mimi brings a new letter: she flies in holding an envelope. "Ouvrir" opens it, "Plus tard" keeps
// it new in the letterbox. Each letter is announced once on this device. With "fewer pop-ups" (Mon
// confort) or the courier turned off, nothing pops up: the letterbox shows a badge instead.
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { Companion } from "@/components/companion/Companion";
import { Envelope } from "./Envelope";
import { signerOf } from "@/lib/letters/plan";

const KEY = "ihkw:letters:announced";

function readAnnounced(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeAnnounced(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids.slice(-300)));
  } catch {
    /* storage unavailable: the letter simply stays new in the letterbox */
  }
}

export function MimiCourier() {
  const { t } = useT();
  const pathname = usePathname();
  const ready = useWorld((s) => s.status === "ready");
  const letters = useWorld((s) => s.letters);
  const look = useWorld((s) => s.prefs.companion);
  const wanted = useWorld((s) => s.prefs.letters.courier && !s.prefs.comfort.quiet);
  const busy = useWorld((s) => !!(s.overlay.letter || s.overlay.levelUp || s.overlay.golden || s.overlay.gift || s.overlay.hug));
  const setOverlay = useWorld((s) => s.setOverlay);
  const [announced, setAnnounced] = useState<string[] | null>(null);
  const [visible, setVisible] = useState(false);

  // Read once on the client (localStorage is not available during server rendering).
  useEffect(() => {
    const id = setTimeout(() => setAnnounced(readAnnounced()), 0);
    return () => clearTimeout(id);
  }, []);

  const pending = useMemo(() => {
    if (!announced) return [];
    const seen = new Set(announced);
    return letters
      .filter((l) => l.kind === "letter" && !l.openedAt && !seen.has(l.id))
      .sort((a, b) => (a.deliverAt < b.deliverAt ? 1 : -1));
  }, [letters, announced]);

  const can = ready && wanted && !busy && pending.length > 0 && pathname !== "/letters" && pathname !== "/intro";
  useEffect(() => {
    // A small pause, so Mimi never arrives in the middle of a page change or another surprise.
    const id = setTimeout(() => setVisible(can), can ? 1400 : 0);
    return () => clearTimeout(id);
  }, [can]);

  const done = () => {
    const next = [...(announced ?? []), ...pending.map((l) => l.id)];
    setAnnounced(next);
    writeAnnounced(next);
    setVisible(false);
  };
  // If she does not answer, Mimi leaves after a while: the letter simply stays new in the letterbox.
  const doneRef = useRef(done);
  useEffect(() => {
    doneRef.current = done;
  });
  useEffect(() => {
    if (!visible) return;
    const id = setTimeout(() => doneRef.current(), 20_000);
    return () => clearTimeout(id);
  }, [visible]);

  const first = pending[0];
  const from = first ? signerOf(first) : "mimi";
  const mimi = look.name || "Mimi";

  return (
    <AnimatePresence>
      {visible && first && (
        <motion.div
          key="courier"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[80] flex justify-center px-4 md:bottom-6 md:justify-end md:px-6"
          initial={{ opacity: 0, x: 160 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ type: "spring", stiffness: 120, damping: 16 }}
          role="dialog"
          aria-label={t("letters.courierTitle", { mimi })}
        >
          <div className="card pointer-events-auto relative flex w-full max-w-sm items-center gap-3 p-3 pr-4">
            <motion.div className="relative z-[1] shrink-0" animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}>
              <Companion look={look} anim="present" animKey={1} size={78} />
              <div className="absolute -bottom-1 -right-2 rotate-[-8deg]">
                <Envelope style={first.envelope} width={46} mini />
              </div>
            </motion.div>
            <div className="relative z-[1] min-w-0 flex-1">
              <p className="title text-base leading-tight">{t(from === "ewan" ? "letters.courierEwan" : "letters.courierTitle", { mimi })}</p>
              {pending.length > 1 && <p className="text-xs font-bold text-muted">{t("letters.courierMore", { n: pending.length - 1 })}</p>}
              <div className="mt-2 flex gap-2">
                <button className="btn btn-primary btn-sm" data-autofocus onClick={() => { done(); setOverlay({ letter: first.id }); }}>
                  💌 {t("letters.open")}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={done}>{t("letters.later")}</button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
