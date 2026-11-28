"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { translate } from "@/lib/i18n";
import { COLLECTIBLE_MAP } from "@/lib/catalog/collectibles";
import { questName } from "@/lib/game/notify";
import { play } from "@/lib/sound";
import type { Effect, Lang } from "@/lib/types";
import { REWARD_KEY, type Toast } from "@/lib/toasts";

const ERROR_KEYS: Record<string, string> = {
  not_enough_coins: "inventory.notEnough",
  already_owned: "inventory.allOwned",
  limit: "hearts.limit",
  network: "errors.network",
  unauthorized: "errors.unauthorized",
  rate_limited: "errors.rateLimited",
  invalid: "errors.invalid",
  not_found: "errors.notFound",
};

function rewardText(lang: Lang, t: Toast) {
  const xp = t.xp ?? 0;
  const coins = t.coins ?? 0;
  if (xp && coins) return translate(lang, "notifications.earnedBoth", { xp, coins });
  if (xp) return translate(lang, "notifications.earnedXp", { n: xp });
  if (coins) return translate(lang, "notifications.earnedCoins", { n: coins });
  return "";
}

/** How many summary lines the toast shows before "+N". */
const SHOWN_ITEMS = 3;

function textOf(lang: Lang, text: string, tone?: string) {
  if (tone === "error" && ERROR_KEYS[text]) return translate(lang, ERROR_KEYS[text]);
  if (/^[a-z]+\.[A-Za-z0-9_.]+$/.test(text)) {
    const tr = translate(lang, text);
    if (tr !== text) return tr;
  }
  if (tone === "error" && !text.includes(" ")) return translate(lang, "common.error");
  return text;
}

/** Turns game effects into toasts, sounds, companion reactions and overlays. */
function useEffectsProcessor() {
  const pending = useWorld((s) => s.pendingEffects.length);
  const { tl } = useT();
  useEffect(() => {
    if (!pending) return;
    const st = useWorld.getState();
    const effects: Effect[] = st.consumeEffects();
    const lang = st.prefs.lang;
    // "Mon confort" → fewer numbers and pop-ups: nothing is announced, everything is still saved.
    const quiet = st.prefs.comfort.quiet;
    let coins = 0;
    let xp = 0;
    let special = false;
    const items: { emoji: string; text: string }[] = [];
    for (const e of effects) {
      if (e.type === "coins") coins += e.amount;
      else if (e.type === "xp") xp += e.amount;
      else if (e.type === "level") {
        if (quiet) continue;
        st.setOverlay({ levelUp: e.level });
        play("levelup");
      } else if (e.type === "collectible") {
        const c = COLLECTIBLE_MAP[e.id];
        items.push({ emoji: c?.emoji ?? "✨", text: c?.name[lang] ?? e.id });
      } else if (e.type === "quest_done") {
        items.push({ emoji: "⭐", text: translate(lang, "notifications.questDone", { name: questName(lang, e.questId) }) });
        special = true;
      } else if (e.type === "achievement") {
        items.push({ emoji: "🏆", text: translate(lang, "notifications.achievement", { name: translate(lang, `quests.ach.${e.id}`) }) });
        special = true;
      } else if (e.type === "item") {
        items.push({ emoji: "🎀", text: translate(lang, "inventory.bought") });
      } else if (e.type === "golden") {
        st.setOverlay({ golden: e });
        play("gift");
      } else if (e.type === "message" && e.key === "heart") {
        const msgs = tl("hearts.messages");
        const i = Number(e.params?.i ?? 0);
        st.cue("celebrate", msgs[i % msgs.length]);
      }
    }
    if (!quiet && (coins || xp || items.length)) {
      // One reward toast: everything earned in quick succession is summed and listed together
      // (display only — the game state already holds what was really earned).
      st.reward({ xp, coins, items });
      play(special ? "chime" : "coin");
    }
  }, [pending, tl]);
}

export function Toasts() {
  const toasts = useWorld((s) => s.toasts);
  const dismiss = useWorld((s) => s.dismissToast);
  const lang = useWorld((s) => s.prefs.lang);
  useEffectsProcessor();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[95] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            onClick={() => dismiss(t.id)}
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className={`pointer-events-auto flex max-w-md items-center gap-2 px-4 py-2.5 text-left font-bold shadow-lg ${t.items?.length ? "rounded-3xl" : "rounded-full"} ${
              t.tone === "error" ? "bg-[#FFE1E6] text-[#7A1230]" : t.tone === "reward" ? "bg-primary text-on-primary" : "bg-surface text-ink"
            }`}
          >
            {t.key === REWARD_KEY ? (
              <>
                <span aria-hidden className="self-start text-lg">{t.xp ? "✨" : t.coins ? "🪙" : t.items?.[0]?.emoji ?? "✨"}</span>
                {/* Re-keyed on every update so the summary "pops" when more arrives */}
                <motion.span key={t.bump} className="min-w-0 text-sm" initial={{ scale: t.bump ? 1.06 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
                  {rewardText(lang, t) && <span className="block">{rewardText(lang, t)}</span>}
                  {t.items?.slice(-SHOWN_ITEMS).map((it) => (
                    <span key={`${it.emoji}${it.text}`} className="block font-semibold opacity-90">
                      <span aria-hidden>{it.emoji}</span> {it.text}{it.n > 1 ? ` ×${it.n}` : ""}
                    </span>
                  ))}
                  {(t.items?.length ?? 0) > SHOWN_ITEMS && (
                    <span className="block text-xs opacity-80">{translate(lang, "notifications.andMore", { n: (t.items?.length ?? 0) - SHOWN_ITEMS })}</span>
                  )}
                </motion.span>
              </>
            ) : (
              <>
                {t.emoji && <span aria-hidden className="text-lg">{t.emoji}</span>}
                <span className="text-sm">{textOf(lang, t.text, t.tone)}</span>
              </>
            )}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
