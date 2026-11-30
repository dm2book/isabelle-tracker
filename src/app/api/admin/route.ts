import { z, ZodError } from "zod";
import { cloudEnabled, env } from "@/lib/server/env";
import { getSession, serviceClient, type Session } from "@/lib/server/supabase";
import { fail, HttpError, ok, sameOrigin } from "@/lib/server/http";
import { getAppSettings, getLetterSettings, saveAppSettings, saveLetterSettings } from "@/lib/server/settings";
import { CATEGORIES, EWAN_TEMPLATES } from "@/lib/messages";
import { createInvitation, listInvitations, revokeInvitation } from "@/lib/server/invitations";
import { deliverGift } from "@/lib/server/gifts";
import { createResetLink, listResets, revokeReset } from "@/lib/server/passwordResets";

export const dynamic = "force-dynamic";

const giftSchema = z.object({
  recipientId: z.uuid(),
  kind: z.enum(["robux", "demo", "surprise"]),
  code: z.string().trim().max(100).optional(),
  title: z.string().trim().max(80),
  message: z.string().trim().max(2000),
  animation: z.enum(["hug", "present", "hearts", "confetti", "rare"]),
  rewardEventId: z.uuid().nullable().optional(),
  idempotencyKey: z.string().min(8).max(80),
});

const letterText = z.object({ title: z.string().trim().max(80), body: z.string().trim().max(4000) });
const EWAN_IDS = new Set(EWAN_TEMPLATES.map((m) => m.id));

/** A letter Ewan writes in French and/or English (one language may stay empty: she then sees the other). */
const messageSchema = z
  .object({
    recipientId: z.uuid(),
    kind: z.enum(["letter", "bottle"]),
    fr: letterText,
    en: letterText,
    category: z.enum(CATEGORIES as unknown as [string, ...string[]]).default("ewan"),
    envelope: z.enum(["rose", "lavender", "mint", "sky", "gold", "winter"]).default("rose"),
    // Set when he sends one of his approved templates unchanged.
    templateId: z.string().refine((id) => EWAN_IDS.has(id)).nullable().optional(),
    deliverAt: z.iso.datetime({ offset: true }),
  })
  .refine((m) => m.fr.body.length > 0 || m.en.body.length > 0);

const letterSettingsSchema = z.object({
  autoEnabled: z.boolean(),
  approved: z.array(z.string().refine((id) => EWAN_IDS.has(id))).max(200),
});

const settingsSchema = z.object({
  heartDailyCap: z.number().int().min(1).max(60),
});

async function audit(s: Session, action: string, target?: string) {
  await serviceClient().from("admin_audit").insert({ admin_email: s.user.email ?? "?", action, target: target ?? null });
}

async function recipients() {
  const db = serviceClient();
  const { data } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
  const users = (data?.users ?? []).filter((u) => !env.adminEmails.includes((u.email ?? "").toLowerCase()));
  const { data: profiles } = await db.from("profiles").select("id, display_name").in("id", users.map((u) => u.id));
  return users.map((u) => ({ id: u.id, email: u.email ?? "", displayName: profiles?.find((p) => p.id === u.id)?.display_name ?? u.email ?? "" }));
}

/**
 * The letters Ewan sent, or that were sent in his name from a template he approved. Mimi's automatic
 * letters are not listed: they belong to Isabelle's world. Whether she opened his letters is shown
 * (and says so on her privacy page).
 */
async function ewanLetters() {
  const db = serviceClient();
  const cols = "id, recipient_id, kind, title, body, deliver_at, opened_at";
  const r = await db.from("scheduled_messages").select(`${cols}, origin, i18n, envelope, template_id`).in("origin", ["personal", "approved_template"]).order("deliver_at", { ascending: false }).limit(50);
  if (!r.error) return r.data ?? [];
  // Before migration 0005
  return (await db.from("scheduled_messages").select(cols).order("deliver_at", { ascending: false }).limit(50)).data ?? [];
}

async function handle(s: Session, op: string, p: unknown, origin: string) {
  const db = serviceClient();
  switch (op) {
    case "overview": {
      // No play statistics here: Espace Ewan manages gifts and messages, it does not watch Isabelle play.
      const [people, gifts, messages, settings, auditLog] = await Promise.all([
        recipients(),
        db.from("gift_deliveries").select("id, recipient_id, kind, title, animation, status, sent_at, opened_at, revealed_at, reward_event_id").order("sent_at", { ascending: false }).limit(50),
        ewanLetters(),
        getAppSettings(),
        db.from("admin_audit").select("admin_email, action, target, created_at").order("created_at", { ascending: false }).limit(40),
      ]);
      return {
        recipients: people,
        gifts: gifts.data ?? [],
        messages,
        settings,
        letterSettings: await getLetterSettings(),
        audit: auditLog.data ?? [],
        encryptionReady: env.rewardKey.length >= 32,
        invitations: await listInvitations(),
        invitableEmails: env.allowedEmails,
        resets: await listResets(new Map(people.map((p) => [p.id, p.email]))),
      };
    }
    case "gift.send": {
      const g = giftSchema.parse(p);
      const people = await recipients();
      if (!people.some((r) => r.id === g.recipientId)) throw new HttpError("invalid_recipient", 400);
      const gift = await deliverGift(s.user.id, g);
      await audit(s, `gift.send:${g.kind}`, gift.id);
      return { id: gift.id };
    }
    case "message.schedule": {
      const m = messageSchema.parse(p);
      const people = await recipients();
      if (!people.some((r) => r.id === m.recipientId)) throw new HttpError("invalid_recipient", 400);
      const main = m.fr.body ? m.fr : m.en;
      const i18n = Object.fromEntries((["fr", "en"] as const).filter((l) => m[l].body).map((l) => [l, m[l]]));
      const ins = await db
        .from("scheduled_messages")
        .insert({
          sender_id: s.user.id,
          recipient_id: m.recipientId,
          kind: m.kind,
          title: main.title,
          body: main.body,
          deliver_at: m.deliverAt,
          origin: m.templateId ? "approved_template" : "personal",
          template_id: m.templateId ?? null,
          category: m.category,
          envelope: m.envelope,
          signed_as: "ewan",
          i18n,
        })
        .select("id")
        .single();
      if (ins.error) throw new HttpError("db_error", 500);
      await audit(s, `message.schedule:${m.kind}`, ins.data.id);
      return { id: ins.data.id };
    }
    case "letters.settings": {
      const st = letterSettingsSchema.parse(p);
      await saveLetterSettings({ autoEnabled: st.autoEnabled, approved: [...new Set(st.approved)] });
      await audit(s, `letters.settings:auto=${st.autoEnabled ? "on" : "off"},approved=${st.approved.length}`);
      return st;
    }
    case "message.delete": {
      const { id } = z.object({ id: z.uuid() }).parse(p);
      await db.from("scheduled_messages").delete().eq("id", id);
      await audit(s, "message.delete", id);
      return {};
    }
    case "invite.create": {
      const { email } = z.object({ email: z.email().max(200) }).parse(p);
      const { token, expiresAt } = await createInvitation(email, s.user.id);
      await audit(s, "invite.create", email.toLowerCase());
      // The link is shown once to Ewan and never stored: only its hash is kept.
      return { link: `${origin}/join?token=${token}`, expiresAt };
    }
    case "invite.revoke": {
      const { id } = z.object({ id: z.uuid() }).parse(p);
      await revokeInvitation(id);
      await audit(s, "invite.revoke", id);
      return {};
    }
    case "reset.create": {
      const { userId } = z.object({ userId: z.uuid() }).parse(p);
      // Only for the people Ewan can send gifts to (never an admin account).
      const people = await recipients();
      if (!people.some((r) => r.id === userId)) throw new HttpError("invalid_recipient", 400);
      const { id, token, expiresAt } = await createResetLink(userId, s.user.id);
      await audit(s, "reset.create", id);
      // Shown once to Ewan and never stored: only its hash is kept.
      return { link: `${origin}/reset?token=${token}`, expiresAt };
    }
    case "reset.revoke": {
      const { id } = z.object({ id: z.uuid() }).parse(p);
      await revokeReset(id);
      await audit(s, "reset.revoke", id);
      return {};
    }
    case "settings.save": {
      const st = settingsSchema.parse(p);
      await saveAppSettings(st);
      await audit(s, `settings.save:hearts=${st.heartDailyCap}`);
      return st;
    }
    default:
      throw new HttpError("unknown_op", 400);
  }
}

export async function POST(req: Request) {
  if (!cloudEnabled()) return fail("local_mode", 400);
  if (!sameOrigin(req)) return fail("forbidden", 403);
  const s = await getSession();
  if (!s) return fail("unauthorized", 401);
  if (!s.isAdmin) return fail("forbidden", 403);
  const body = (await req.json().catch(() => null)) as { op?: string; payload?: unknown } | null;
  if (!body?.op) return fail("invalid", 400);
  try {
    return ok(await handle(s, body.op, body.payload ?? {}, new URL(req.url).origin));
  } catch (e) {
    if (e instanceof HttpError) return fail(e.code, e.status);
    if (e instanceof ZodError) return fail("invalid", 400);
    console.error("admin error", body.op, e instanceof Error ? e.message : "unknown");
    return fail("error", 500);
  }
}
