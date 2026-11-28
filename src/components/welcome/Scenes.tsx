"use client";

// The three little scenes of the welcome: the gift that opens and reveals Mimi and the world's name,
// Ewan's letter in its envelope, and the welcome gift. Every scene has a still version for
// "reduced motion" / animations off, and can be skipped.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { Companion } from "@/components/companion/Companion";
import { Burst } from "@/components/effects/Burst";
import { ITEM_MAP, WEARABLE_MAP } from "@/lib/catalog";
import { WELCOME_GIFT } from "@/lib/game/rules";
import { play } from "@/lib/sound";

function useCalm() {
  const reduce = useReducedMotion();
  const anim = useWorld((s) => s.prefs.ui.animations);
  return !!reduce || anim === "off";
}

function GiftBox({ open, calm }: { open: boolean; calm: boolean }) {
  return (
    <svg viewBox="0 0 200 190" width={200} height={190} aria-hidden className="overflow-visible drop-shadow-[0_12px_24px_rgba(120,40,90,0.25)]">
      <defs>
        <linearGradient id="giftBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFC6DD" /><stop offset="1" stopColor="#FF9DC6" /></linearGradient>
        <linearGradient id="giftLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD6E7" /><stop offset="1" stopColor="#FFB3D1" /></linearGradient>
      </defs>
      <ellipse cx="100" cy="182" rx="70" ry="7" fill="#30243D" opacity="0.12" />
      <rect x="35" y="90" width="130" height="88" rx="14" fill="url(#giftBody)" stroke="#5A2149" strokeWidth="3.5" />
      <rect x="91" y="90" width="18" height="88" fill="#C4B5FD" stroke="#5A2149" strokeWidth="3" />
      <motion.g
        initial={false}
        animate={open ? (calm ? { opacity: 0 } : { y: -110, x: 30, rotate: 24, opacity: 0 }) : { y: 0, x: 0, rotate: 0, opacity: 1 }}
        transition={{ duration: calm ? 0.2 : 0.8, ease: "easeOut" }}
        style={{ originX: "100px", originY: "80px" }}
      >
        <rect x="26" y="66" width="148" height="30" rx="12" fill="url(#giftLid)" stroke="#5A2149" strokeWidth="3.5" />
        <rect x="91" y="66" width="18" height="30" fill="#C4B5FD" stroke="#5A2149" strokeWidth="3" />
        <path d="M100 66 C82 40 56 44 64 60 C70 70 92 68 100 66Z" fill="#C4B5FD" stroke="#5A2149" strokeWidth="3" strokeLinejoin="round" />
        <path d="M100 66 C118 40 144 44 136 60 C130 70 108 68 100 66Z" fill="#C4B5FD" stroke="#5A2149" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="100" cy="64" r="7" fill="#FFD98A" stroke="#5A2149" strokeWidth="3" />
      </motion.g>
    </svg>
  );
}

/** A wrapped gift; opening it reveals Mimi and the name of the world. */
export function GiftReveal({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const calm = useCalm();
  const look = useWorld((s) => s.prefs.companion);
  const worldName = useWorld((s) => s.profile.worldName);
  const [open, setOpen] = useState(false);
  const openGift = () => {
    if (open) return;
    setOpen(true);
    play("gift");
  };

  return (
    <div className="relative z-[1] flex w-full max-w-md flex-col items-center gap-4 text-center">
      <div className="relative grid h-[260px] w-full place-items-center">
        {open && <Burst kind="confetti" count={calm ? 0 : 32} spread={220} />}
        <AnimatePresence>
          {open && (
            <motion.div
              key="mimi"
              className="absolute bottom-[54px]"
              initial={calm ? { opacity: 0 } : { y: 60, scale: 0.4, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={calm ? { duration: 0.3 } : { delay: 0.35, type: "spring", stiffness: 140, damping: 12 }}
            >
              <Companion look={look} anim="wave" animKey={1} size={170} />
            </motion.div>
          )}
        </AnimatePresence>
        <motion.button
          type="button"
          onClick={openGift}
          aria-label={t("intro.open")}
          className="relative mt-16"
          animate={open || calm ? {} : { y: [0, -8, 0], rotate: [0, -2, 2, 0] }}
          transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}
          disabled={open}
        >
          <GiftBox open={open} calm={calm} />
        </motion.button>
      </div>

      <AnimatePresence mode="wait">
        {!open ? (
          <motion.div key="closed" exit={{ opacity: 0 }} className="space-y-3">
            <p className="logo-type on-sky text-3xl">{t("intro.giftWaiting")}</p>
            <p className="title on-sky text-sm">{t("intro.tapToOpen")}</p>
            <button className="btn btn-primary px-8 text-lg" onClick={openGift}>🎁 {t("intro.open")}</button>
          </motion.div>
        ) : (
          <motion.div key="open" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: calm ? 0 : 0.9 }} className="space-y-2">
            <p className="title on-sky text-xl">{t("intro.hello", { name: look.name || "Mimi" })}</p>
            <p className="title on-sky text-base">{t("intro.welcomeTo")}</p>
            <motion.h1
              className="logo-type on-sky text-[2.4rem] leading-[1.05] sm:text-5xl"
              initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.85, rotate: -2 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ delay: calm ? 0 : 1.2, type: "spring" }}
            >
              {worldName}
            </motion.h1>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: calm ? 0 : 1.6 }} className="pt-3">
              <button className="btn btn-primary px-10 text-lg" onClick={onDone} data-autofocus>✨ {t("intro.continue")}</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {!open && <button className="text-sm font-bold text-muted underline on-sky" onClick={onDone}>{t("intro.skip")}</button>}
    </div>
  );
}

/** Ewan's welcome letter: a sealed envelope that opens into a letter on paper. */
export function WelcomeLetter({ onDone, doneLabel }: { onDone: () => void; doneLabel: string }) {
  const { t, tl } = useT();
  const calm = useCalm();
  const name = useWorld((s) => s.profile.displayName) || "Isabelle";
  const [open, setOpen] = useState(false);
  const paragraphs = tl("intro.letter").map((p) => p.replace("{name}", name));

  return (
    <div className="relative z-[1] w-full max-w-md">
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.div key="env" className="flex flex-col items-center gap-4 text-center" exit={calm ? { opacity: 0 } : { opacity: 0, y: -20, scale: 0.95 }}>
            <p className="logo-type on-sky text-3xl">{t("intro.letterTitle")}</p>
            <motion.button
              type="button"
              aria-label={t("intro.letterOpen")}
              onClick={() => { setOpen(true); play("chime"); }}
              animate={calm ? {} : { rotate: [-1.5, 1.5, -1.5] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
            >
              <svg viewBox="0 0 220 150" width={220} height={150} aria-hidden className="drop-shadow-[0_10px_20px_rgba(120,40,90,0.22)]">
                <rect x="6" y="10" width="208" height="132" rx="14" fill="#FFF8EF" stroke="#5A2149" strokeWidth="3.5" />
                <path d="M8 20 L110 92 L212 20" fill="none" stroke="#5A2149" strokeWidth="3.5" strokeLinejoin="round" />
                <path d="M8 138 L86 76 M212 138 L134 76" stroke="#E8C9D9" strokeWidth="3" />
                <circle cx="110" cy="92" r="17" fill="#FF8DC0" stroke="#5A2149" strokeWidth="3" />
                <path transform="translate(110 84) scale(0.55)" d="M0 6 C-6 -2 -16 2 -12 10 C-9 15 0 19 0 22 C0 19 9 15 12 10 C16 2 6 -2 0 6Z" fill="#FFF4F8" />
              </svg>
            </motion.button>
            <button className="btn btn-primary px-8" onClick={() => { setOpen(true); play("chime"); }}>💌 {t("intro.letterOpen")}</button>
          </motion.div>
        ) : (
          <motion.div
            key="paper"
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 30, rotateX: 50 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: calm ? 0.25 : 0.7, ease: "easeOut" }}
            style={{ transformPerspective: 900 }}
            className="space-y-4"
          >
            <article
              className="rounded-[22px] border-2 border-[#EBD4C2] p-6 text-[#4A2340] shadow-xl"
              style={{ background: "repeating-linear-gradient(180deg, #FFFCF6 0 31px, #F6E9DC 31px 32px)" }}
              aria-label={t("intro.letterTitle")}
            >
              <div className="space-y-4 text-lg leading-8">
                {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
              </div>
              <p className="logo-type mt-4 text-right text-2xl">{t("intro.letterSign")}</p>
            </article>
            <div className="text-center"><button className="btn btn-primary px-8" onClick={onDone} data-autofocus>{doneLabel}</button></div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const GIFT_EMOJI: Record<string, string> = { "item:music_box": "🎶", "item:star_lights": "✨", "wear:scarf": "🧣" };

/** The welcome gift, received once through the game engine (so a refresh can never give it twice). */
export function WelcomeGift({ onDone, doneLabel }: { onDone: () => void; doneLabel: string }) {
  const { t, lang } = useT();
  const calm = useCalm();
  const already = useWorld((s) => !!s.game.welcomeGift);
  const gameAction = useWorld((s) => s.gameAction);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const nameOf = (uid: string) => {
    const [kind, id] = uid.split(":");
    return (kind === "wear" ? WEARABLE_MAP[id]?.name[lang] : ITEM_MAP[id]?.name[lang]) ?? id;
  };
  const open = async () => {
    if (busy || opened) return;
    setBusy(true);
    if (!already) await gameAction({ type: "welcome" });
    setBusy(false);
    setOpened(true);
    play("sparkle");
  };

  return (
    <div className="relative z-[1] w-full max-w-md">
      <div className="card relative overflow-hidden p-6 text-center">
        {opened && <Burst kind="hearts" count={calm ? 0 : 24} spread={200} />}
        <div className="relative z-[1] space-y-3">
          <p className="logo-type text-3xl">🎁 {t("intro.giftTitle")}</p>
          {!opened ? (
            <>
              <p>{already ? t("intro.giftAlready") : t("intro.giftBody")}</p>
              <button className="btn btn-primary px-8" onClick={open} disabled={busy}>{already ? t("intro.continue") : t("intro.giftOpen")}</button>
            </>
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-2 text-left">
                {WELCOME_GIFT.items.map((uid, i) => (
                  <motion.li key={uid} className="card-flat flex items-center gap-2 p-3 font-bold" initial={calm ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 * i }}>
                    <span className="text-2xl" aria-hidden>{GIFT_EMOJI[uid] ?? "🎀"}</span>{nameOf(uid)}
                  </motion.li>
                ))}
                <motion.li className="card-flat flex items-center gap-2 p-3 font-bold" initial={calm ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
                  <span className="text-2xl" aria-hidden>🪙</span>+{WELCOME_GIFT.coins}
                </motion.li>
              </ul>
              <button className="btn btn-primary w-full px-6 leading-tight whitespace-normal" onClick={onDone} data-autofocus>{doneLabel}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
