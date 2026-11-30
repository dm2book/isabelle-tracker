import "server-only";
import { serviceClient } from "./supabase";
import { secureRand } from "./crypto";
import { getLetterSettings } from "./settings";
import { LETTER_COLUMNS, letterFromRow } from "./mappers";
import { historyFrom, planLetters, type Trigger } from "../letters/plan";
import { mergePrefs } from "../defaults";
import { dateKey } from "../time";
import { translate } from "../i18n";
import type { AppNotification, Letter, Preferences } from "../types";
import { notifFromRow } from "./mappers";

export interface Delivered {
  letters: Letter[];
  notifications: AppNotification[];
}

/**
 * Turns real moments into automatic letters. Safe to call many times with the same moments: the
 * database refuses a second letter for the same trigger (unique recipient + trigger key), so two tabs,
 * retries or double events can never deliver twice. Automatic letters are shown in the app at once and
 * are never pushed to her phone. Never throws: a letter problem must never break the game.
 */
export async function deliverLetters(userId: string, triggers: Trigger[]): Promise<Delivered> {
  const none: Delivered = { letters: [], notifications: [] };
  if (!triggers.length) return none;
  try {
    const db = serviceClient();
    const [prefsRow, profileRow, settings, recent] = await Promise.all([
      db.from("preferences").select("data").eq("user_id", userId).maybeSingle(),
      db.from("profiles").select("display_name, world_name").eq("id", userId).maybeSingle(),
      getLetterSettings(),
      db.from("scheduled_messages").select(LETTER_COLUMNS).eq("recipient_id", userId).order("deliver_at", { ascending: false }).limit(300),
    ]);
    if (recent.error) return none; // e.g. migration 0005 not run yet: no automatic letters, nothing breaks
    const prefs: Preferences = mergePrefs(prefsRow.data?.data as Partial<Preferences>);
    const now = new Date();
    const today = dateKey(now, prefs.timezone);
    const history = historyFrom((recent.data ?? []).map(letterFromRow), today, prefs.timezone);
    const drafts = planLetters(
      triggers,
      history,
      { prefs: prefs.letters, enabled: settings.autoEnabled, approved: new Set(settings.approved) },
      { name: profileRow.data?.display_name ?? "", world: profileRow.data?.world_name ?? "", mimi: prefs.companion.name },
      secureRand,
    );
    const out: Delivered = { letters: [], notifications: [] };
    for (const d of drafts) {
      const at = new Date().toISOString();
      const main = d.i18n[prefs.lang];
      const { data, error } = await db
        .from("scheduled_messages")
        .upsert(
          {
            recipient_id: userId,
            sender_id: null,
            kind: "letter",
            title: main.title.slice(0, 80),
            body: main.body.slice(0, 4000),
            deliver_at: at,
            opened_at: d.opened ? at : null,
            // Shown in the app right away (this notification), and never pushed to the phone.
            notified_at: at,
            pushed_at: at,
            origin: d.origin,
            category: d.category,
            template_id: d.templateId,
            trigger_key: d.triggerKey,
            i18n: d.i18n,
            signed_as: d.signedAs,
            envelope: d.envelope,
          },
          { onConflict: "recipient_id,trigger_key", ignoreDuplicates: true },
        )
        .select(LETTER_COLUMNS);
      if (error) {
        console.error("letter error", error.code);
        continue;
      }
      if (!data?.length) continue; // already delivered (another tab or a retry)
      const letter = letterFromRow(data[0]);
      out.letters.push(letter);
      if (!d.opened) {
        const { data: n } = await db
          .from("notifications")
          .upsert(
            {
              user_id: userId,
              kind: "message",
              category: d.signedAs === "ewan" ? "ewan" : "letters",
              dedupe_key: `letter:${letter.id}`,
              title: translate(prefs.lang, d.signedAs === "ewan" ? "letters.notifEwan" : "letters.notifMimi", { mimi: prefs.companion.name || "Mimi" }),
              body: main.title.slice(0, 400),
              link: "/letters",
            },
            { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
          )
          .select("*");
        out.notifications.push(...(n ?? []).map(notifFromRow));
      }
    }
    return out;
  } catch (e) {
    console.error("letters failed", e instanceof Error ? e.message : "unknown");
    return none;
  }
}
