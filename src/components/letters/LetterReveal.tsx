"use client";

// Opening a letter: the sealed envelope, the seal that pops, the flap that folds back, stardust,
// and the letter unfolding on paper. "Plus tard" keeps it new in the letterbox. Read letters open
// straight on the paper. Also used by Espace Ewan to preview a letter exactly as Isabelle sees it.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { translate } from "@/lib/i18n";
import { letterText, signerOf } from "@/lib/letters/plan";
import { Burst } from "@/components/effects/Burst";
import { play } from "@/lib/sound";
import { Envelope } from "./Envelope";
import { CATEGORY_EMOJI, categoryOf } from "./meta";
import type { Lang, Letter } from "@/lib/types";
import { dateKey } from "@/lib/time";
import { formatDay } from "@/components/ui/DayNav";

export function LetterPaper({ letter, lang, mimi, preview = false }: { letter: Letter; lang: Lang; mimi: string; preview?: boolean }) {
  const tz = useWorld((s) => s.prefs.timezone);
  const tr = (k: string, p?: Record<string, string | number>) => translate(lang, k, p);
  const text = letterText(letter, lang);
  const signer = signerOf(letter);
  const cat = categoryOf(letter);
  const origin = letter.origin ?? "personal";
  const label =
    origin === "personal" ? tr("letters.byEwan") : origin === "approved_template" ? tr("letters.chosenByEwan") : tr("letters.automatic");
  const sign = signer === "ewan" ? tr("letters.signEwan") : signer === "mimi" ? tr("letters.signMimi", { mimi }) : tr("letters.signWorld");
  const date = letter.deliverAt ? formatDay(dateKey(new Date(letter.deliverAt), tz), lang, { day: "numeric", month: "long", year: "numeric" }) : "";
  return (
    <article
      className="relative rounded-[22px] border-2 border-[#EBD4C2] p-6 text-[#4A2340] shadow-xl"
      style={{ background: "repeating-linear-gradient(180deg, #FFFCF6 0 31px, #F6E9DC 31px 32px)" }}
      aria-label={text.title || tr("letters.letter")}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-[#8A5A78]">
        <span>{preview ? tr("letters.previewDate") : date}</span>
        <span className="rounded-full bg-white/70 px-2 py-0.5">{CATEGORY_EMOJI[cat]} {cat === "mimi" ? mimi : tr(`letters.cat.${cat}`)}</span>
      </div>
      {text.title && <h2 className="logo-type mb-3 text-[1.7rem] leading-tight">{text.title}</h2>}
      <div className="space-y-4 text-lg leading-8" style={{ fontFamily: "var(--font-patrick), var(--app-font)" }}>
        {text.body.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-wrap">{p}</p>)}
      </div>
      <p className="logo-type mt-4 text-right text-2xl">{sign}</p>
      <p className="mt-3 text-right text-xs font-bold text-[#8A5A78]">{label}</p>
    </article>
  );
}

interface RevealProps {
  letter: Letter;
  onClose: () => void;
  /** Espace Ewan preview: nothing is saved, nothing is marked as read. */
  preview?: boolean;
  lang?: Lang;
}

export function LetterReveal({ letter, onClose, preview = false, lang: langOverride }: RevealProps) {
  const { t, lang: appLang } = useT();
  const lang = langOverride ?? appLang;
  const reduce = useReducedMotion();
  const calm = useWorld((s) => !!reduce || s.prefs.ui.animations === "off");
  const mimi = useWorld((s) => s.prefs.companion.name) || "Mimi";
  const openLetter = useWorld((s) => s.openLetter);
  const favoriteLetter = useWorld((s) => s.favoriteLetter);
  const keepLetter = useWorld((s) => s.keepLetter);
  // Read the live letter from the store, so favourite / keep update at once.
  const live = useWorld((s) => s.letters.find((l) => l.id === letter.id)) ?? letter;
  const [stage, setStage] = useState<"envelope" | "paper">(letter.openedAt && !preview ? "paper" : "envelope");
  const [phase, setPhase] = useState<"closed" | "opening" | "open">("closed");
  const [burst, setBurst] = useState(0);
  const main = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    main.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, stage]);

  const open = () => {
    if (phase !== "closed") return;
    play("chime");
    setBurst((b) => b + 1);
    if (!preview) openLetter(letter.id);
    if (calm) {
      setPhase("open");
      setStage("paper");
    } else setPhase("opening");
  };

  const tr = (k: string, p?: Record<string, string | number>) => translate(lang, k, p);
  const signer = signerOf(live);
  const from = signer === "ewan" ? "Ewan" : signer === "mimi" ? mimi : tr("letters.yourWorld");

  // Always on top of the whole page, wherever it is opened from (a card can trap a fixed layer).
  return createPortal(
    <motion.div
      className="fixed inset-0 z-[90] overflow-y-auto overflow-x-hidden px-4 py-[max(1.5rem,env(safe-area-inset-top))]"
      style={{ background: "radial-gradient(circle at 50% 35%, #FFF4F9ee, #F6D7EAee 45%, #3a1f45cc)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      role="dialog" aria-modal="true" aria-label={live.kind === "bottle" ? t("surprises.bottle") : tr("letters.letterFrom", { name: from })}
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center gap-5 py-6">
        <AnimatePresence mode="wait">
          {stage === "envelope" ? (
            <motion.div key="env" className="flex w-full flex-col items-center gap-5 text-center" exit={{ opacity: 0, y: -16 }}>
              <motion.p className="logo-type text-3xl text-[#4A2340]" animate={{ opacity: phase === "closed" ? 1 : 0 }}>
                {live.kind === "bottle" ? `🍾 ${t("surprises.bottleFound")}` : tr("letters.letterFrom", { name: from })}
              </motion.p>
              <div className="relative">
                {burst > 0 && <Burst kind="sparkles" count={calm ? 0 : 28} spread={200} burstKey={burst} />}
                <motion.button
                  type="button"
                  onClick={open}
                  aria-label={tr("letters.open")}
                  className="rounded-[18px] p-2"
                  animate={calm || phase !== "closed" ? {} : { y: [0, -6, 0], rotate: [-1.2, 1.2, -1.2] }}
                  transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
                >
                  <Envelope
                    style={live.kind === "bottle" ? "sky" : live.envelope}
                    width={260}
                    phase={phase}
                    onOpened={() => {
                      setPhase("open");
                      setTimeout(() => setStage("paper"), 650);
                    }}
                  />
                </motion.button>
              </div>
              {phase === "closed" && (
                <>
                  <p className="title text-sm text-[#6B3A5C]">{tr("letters.tapSeal")}</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button ref={main} className="btn btn-primary px-8" onClick={open}>💌 {tr("letters.open")}</button>
                    <button className="btn btn-ghost" onClick={onClose}>{preview ? tr("letters.closePreview") : tr("letters.later")}</button>
                  </div>
                </>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="paper"
              className="w-full space-y-4"
              initial={calm ? { opacity: 0 } : { opacity: 0, y: 40, scaleY: 0.35, rotateX: 40 }}
              animate={{ opacity: 1, y: 0, scaleY: 1, rotateX: 0 }}
              transition={{ duration: calm ? 0.2 : 0.75, ease: [0.2, 0.9, 0.3, 1] }}
              style={{ transformPerspective: 900, transformOrigin: "50% 0%" }}
            >
              <LetterPaper letter={live} lang={lang} mimi={mimi} preview={preview} />
              <div className="flex flex-wrap justify-center gap-2">
                {!preview && (
                  <>
                    <button
                      className={`btn btn-sm ${live.favoriteAt ? "btn-primary" : "btn-ghost"}`}
                      aria-pressed={!!live.favoriteAt}
                      onClick={() => favoriteLetter(live.id, !live.favoriteAt)}
                    >
                      {live.favoriteAt ? "⭐" : "☆"} {tr(live.favoriteAt ? "letters.favorited" : "letters.favorite")}
                    </button>
                    <button
                      className={`btn btn-sm ${live.savedAt ? "btn-primary" : "btn-ghost"}`}
                      aria-pressed={!!live.savedAt}
                      onClick={() => keepLetter(live.id, !live.savedAt)}
                    >
                      📒 {tr(live.savedAt ? "letters.kept" : "letters.keep")}
                    </button>
                  </>
                )}
                <button ref={main} className="btn btn-primary btn-sm px-6" onClick={onClose}>{preview ? tr("letters.closePreview") : tr("letters.close")}</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>,
    document.body,
  );
}

/** The letter opened from anywhere in the app (letterbox, Mimi, scrapbook, surprises). */
export function LetterOverlay() {
  const id = useWorld((s) => s.overlay.letter);
  const letter = useWorld((s) => s.letters.find((l) => l.id === s.overlay.letter));
  const setOverlay = useWorld((s) => s.setOverlay);
  return (
    <AnimatePresence>
      {id && letter && <LetterReveal key={id} letter={letter} onClose={() => setOverlay({ letter: null })} />}
    </AnimatePresence>
  );
}
