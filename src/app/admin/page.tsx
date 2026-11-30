"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, RefreshCw, Send, Trash2 } from "lucide-react";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { apiPost, ApiError } from "@/lib/client/api";
import { PageHeader, Section, Toggle } from "@/components/ui/bits";
import { BootScreen } from "@/components/shell/BootScreen";
import { uuid } from "@/lib/rooms/layout";
import { zonedToUtc } from "@/lib/time";
import type { EnvelopeStyle, GiftAnimation, GiftKind, GiftSummary, Lang, Letter, LetterText, MessageCategory } from "@/lib/types";
import { CATEGORIES, EWAN_TEMPLATES, type LocalizedMessage } from "@/lib/messages";
import { LetterReveal } from "@/components/letters/LetterReveal";
import { ENVELOPES, WaxSeal } from "@/components/letters/Envelope";
import { CATEGORY_EMOJI } from "@/components/letters/meta";

type Tab = "overview" | "gift" | "gifts" | "messages" | "templates" | "invites" | "resets" | "settings" | "audit";
const ENVELOPE_STYLES = Object.keys(ENVELOPES) as EnvelopeStyle[];

interface Overview {
  recipients: { id: string; email: string; displayName: string }[];
  gifts: { id: string; recipient_id: string; kind: GiftKind; title: string; animation: GiftAnimation; status: string; sent_at: string; opened_at: string | null; revealed_at: string | null }[];
  messages: { id: string; recipient_id: string; kind: "letter" | "bottle"; title: string; body: string; deliver_at: string; opened_at: string | null; origin?: string; i18n?: Partial<Record<Lang, LetterText>> | null }[];
  settings: { heartDailyCap: number };
  letterSettings: { autoEnabled: boolean; approved: string[] };
  audit: { admin_email: string; action: string; target: string | null; created_at: string }[];
  encryptionReady: boolean;
  invitations: { id: string; email: string; expires_at: string; used_at: string | null; revoked_at: string | null; created_at: string }[];
  invitableEmails: string[];
  resets: { id: string; user_id: string; email: string; expires_at: string; used_at: string | null; revoked_at: string | null; created_at: string }[];
}

function InvitesPanel({ data, onChange }: { data: Overview; onChange: () => void }) {
  const { t } = useT();
  const toast = useWorld((s) => s.toast);
  const [email, setEmail] = useState(data.invitableEmails[0] ?? "");
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      const r = await apiPost<{ link: string }>("/api/admin", { op: "invite.create", payload: { email } });
      setLink(r.link);
      onChange();
    } catch {
      toast({ text: "common.error", tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    if (!link) return;
    if (navigator.share) await navigator.share({ title: t("app.short"), text: "💌", url: link }).catch(() => {});
    else {
      await navigator.clipboard.writeText(link).catch(() => {});
      toast({ text: t("invites.copied"), tone: "success" });
    }
  };
  const status = (i: Overview["invitations"][number]) =>
    i.used_at ? t("invites.used") : i.revoked_at ? t("invites.revoked") : new Date(i.expires_at) < new Date() ? t("invites.expired") : t("invites.active");
  if (!data.invitableEmails.length) return <p className="text-sm text-muted">{t("invites.none")}</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("invites.hint")}</p>
      <div className="flex flex-wrap gap-2">
        <select className="field max-w-xs" value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t("invites.email")}>
          {data.invitableEmails.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <button className="btn btn-primary" disabled={busy || !email} onClick={create}>💌 {t("invites.create")}</button>
      </div>
      {link && (
        <div className="card-flat space-y-2 p-3">
          <p className="text-sm font-bold">{t("invites.link")}</p>
          <p className="font-mono text-xs break-all select-all">{link}</p>
          <div className="flex gap-2">
            <button className="btn btn-primary btn-sm" onClick={share}>📤 {t("invites.share")}</button>
            <button className="btn btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); toast({ text: t("invites.copied"), tone: "success" }); }}>{t("invites.copy")}</button>
          </div>
        </div>
      )}
      <div>
        <p className="title mb-2 text-sm">{t("invites.list")}</p>
        <ul className="space-y-2">
          {data.invitations.map((i) => (
            <li key={i.id} className="card-flat flex flex-wrap items-center gap-2 p-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate font-bold">{i.email}</span>
              <span className="text-xs text-muted">{fmt(i.created_at)}</span>
              <span className="chip">{status(i)}</span>
              {!i.used_at && !i.revoked_at && new Date(i.expires_at) > new Date() && (
                <button className="btn btn-ghost btn-sm" onClick={async () => { await apiPost("/api/admin", { op: "invite.revoke", payload: { id: i.id } }); onChange(); }}>{t("invites.revoke")}</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Single-use password-reset links for Isabelle (no e-mail needed). The link is shown once. */
function ResetsPanel({ data, onChange }: { data: Overview; onChange: () => void }) {
  const { t } = useT();
  const toast = useWorld((s) => s.toast);
  const [userId, setUserId] = useState(data.recipients[0]?.id ?? "");
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      const r = await apiPost<{ link: string }>("/api/admin", { op: "reset.create", payload: { userId } });
      setLink(r.link);
      onChange();
    } catch {
      toast({ text: "common.error", tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link).catch(() => {});
    toast({ text: t("invites.copied"), tone: "success" });
  };
  const share = async () => {
    if (!link) return;
    if (navigator.share) await navigator.share({ title: t("app.short"), text: "🔑", url: link }).catch(() => {});
    else await copy();
  };
  const status = (r: Overview["resets"][number]) =>
    r.used_at ? t("invites.used") : r.revoked_at ? t("invites.revoked") : new Date(r.expires_at) < new Date() ? t("invites.expired") : t("invites.active");
  if (!data.recipients.length) return <p className="text-sm text-muted">{t("resets.none")}</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("resets.hint")}</p>
      <div className="flex flex-wrap gap-2">
        <select className="field max-w-xs" value={userId} onChange={(e) => { setUserId(e.target.value); setLink(null); }} aria-label={t("admin.recipient")}>
          {data.recipients.map((r) => <option key={r.id} value={r.id}>{r.displayName || r.email}</option>)}
        </select>
        <button className="btn btn-primary" disabled={busy || !userId} onClick={create}>🔑 {t("resets.create")}</button>
      </div>
      {link && (
        <div className="card-flat space-y-2 p-3">
          <p className="text-sm font-bold">{t("resets.link")}</p>
          <p className="font-mono text-xs break-all select-all">{link}</p>
          <div className="flex gap-2">
            <button className="btn btn-primary btn-sm" onClick={share}>📤 {t("invites.share")}</button>
            <button className="btn btn-ghost btn-sm" onClick={copy}>{t("invites.copy")}</button>
          </div>
        </div>
      )}
      {data.resets.length > 0 && (
        <div>
          <p className="title mb-2 text-sm">{t("resets.list")}</p>
          <ul className="space-y-2">
            {data.resets.map((r) => (
              <li key={r.id} className="card-flat flex flex-wrap items-center gap-2 p-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-bold">{r.email}</span>
                <span className="text-xs text-muted">{fmt(r.created_at)}</span>
                <span className="chip">{status(r)}</span>
                {!r.used_at && !r.revoked_at && new Date(r.expires_at) > new Date() && (
                  <button className="btn btn-ghost btn-sm" onClick={async () => { await apiPost("/api/admin", { op: "reset.revoke", payload: { id: r.id } }); onChange(); }}>{t("invites.revoke")}</button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const ANIMS: GiftAnimation[] = ["present", "hug", "hearts", "confetti", "rare"];
const fmt = (iso: string | null) => (iso ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso)) : "—");

function GiftForm({ data, onSent }: { data: Overview; onSent: () => void }) {
  const { t } = useT();
  const setOverlay = useWorld((s) => s.setOverlay);
  const toast = useWorld((s) => s.toast);
  const [recipientId, setRecipientId] = useState(data.recipients[0]?.id ?? "");
  const [kind, setKind] = useState<GiftKind>("surprise");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [animation, setAnimation] = useState<GiftAnimation>("present");
  const [key, setKey] = useState(() => uuid());
  const [busy, setBusy] = useState(false);
  const name = data.recipients.find((r) => r.id === recipientId)?.displayName ?? "Isabelle";

  const preview = () => {
    const g: GiftSummary = { id: "preview", kind: kind === "robux" ? "robux" : kind, title, message, animation, hasCode: kind === "robux", status: "sent", sentAt: new Date().toISOString(), openedAt: null, revealedAt: null };
    setOverlay({ gift: g, giftPreview: true });
  };
  const send = async () => {
    if (!recipientId) return;
    if (kind === "robux" && code.trim().length < 4) return toast({ text: t("admin.codeHint"), tone: "error" });
    if (!confirm(t("admin.sendConfirm"))) return;
    setBusy(true);
    try {
      await apiPost("/api/admin", { op: "gift.send", payload: { recipientId, kind, code: kind === "robux" ? code.trim() : undefined, title, message, animation, idempotencyKey: key } });
      setCode("");
      setTitle("");
      setMessage("");
      setKey(uuid());
      toast({ text: t("admin.sentOk"), emoji: "🎁", tone: "success" });
      onSent();
    } catch (e) {
      toast({ text: e instanceof ApiError && e.code === "duplicate" ? t("admin.duplicate") : "common.error", tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (!data.recipients.length) return <p className="text-sm text-muted">{t("admin.noRecipients")}</p>;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">{t("admin.recipient")}</span>
          <select className="field" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>{data.recipients.map((r) => <option key={r.id} value={r.id}>{r.displayName} ({r.email})</option>)}</select>
        </label>
        <label className="block"><span className="label">{t("admin.type")}</span>
          <select className="field" value={kind} onChange={(e) => setKind(e.target.value as GiftKind)}>{(["robux", "demo", "surprise"] as GiftKind[]).map((k) => <option key={k} value={k}>{t(`admin.types.${k}`)}</option>)}</select>
        </label>
      </div>
      {kind === "robux" && (
        <label className="block">
          <span className="label">{t("admin.code")}</span>
          <div className="flex gap-2">
            <input className="field font-mono" type={showCode ? "text" : "password"} autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} maxLength={100} />
            <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShowCode((v) => !v)} aria-label={showCode ? "Hide" : "Show"}>{showCode ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <span className="mt-1 block text-xs text-muted">🔒 {t("admin.codeHint")}</span>
          {!data.encryptionReady && <span className="mt-1 block text-xs font-bold text-[#a3123c] dark:text-[#FF9DB5]">REWARD_ENCRYPTION_KEY missing on the server.</span>}
        </label>
      )}
      <label className="block"><span className="label">{t("admin.titleField")}</span><input className="field" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="block"><span className="label">{t("admin.message")}</span><textarea className="field min-h-28" value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} /></label>
      <div>
        <span className="label">{t("admin.animation")}</span>
        <div className="flex flex-wrap gap-2">{ANIMS.map((a) => <button key={a} type="button" onClick={() => setAnimation(a)} className={`btn btn-sm ${animation === a ? "btn-primary" : "btn-ghost"}`}>{t(`admin.animations.${a}`)}</button>)}</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-soft" onClick={preview}><Eye size={18} /> {t("admin.previewGift")}</button>
        <button className="btn btn-primary" disabled={busy} onClick={send}><Send size={18} /> {t("admin.send", { name })}</button>
      </div>
    </div>
  );
}

/** A template, or Ewan's own words, as Isabelle would receive it (for the preview). */
function draftLetter(kind: "letter" | "bottle", fr: LetterText, en: LetterText, category: MessageCategory, envelope: EnvelopeStyle, templateId: string | null): Letter {
  const i18n = Object.fromEntries((["fr", "en"] as const).filter((l) => (l === "fr" ? fr : en).body.trim()).map((l) => [l, l === "fr" ? fr : en]));
  const main = fr.body.trim() ? fr : en;
  return {
    id: "preview", kind, title: main.title, body: main.body, deliverAt: new Date().toISOString(), openedAt: null,
    origin: templateId ? "approved_template" : "personal", category, templateId, signedAs: "ewan", envelope, i18n,
  };
}

export interface Prefill {
  template: LocalizedMessage;
  key: number;
}

function MessageForm({ data, onDone, prefill }: { data: Overview; onDone: () => void; prefill: Prefill | null }) {
  const { t } = useT();
  const toast = useWorld((s) => s.toast);
  const name = data.recipients[0]?.displayName ?? "Isabelle";
  const [recipientId, setRecipientId] = useState(data.recipients[0]?.id ?? "");
  const [kind, setKind] = useState<"letter" | "bottle">("letter");
  const [category, setCategory] = useState<MessageCategory>("ewan");
  const [envelope, setEnvelope] = useState<EnvelopeStyle>("rose");
  const [fr, setFr] = useState<LetterText>({ title: "", body: "" });
  const [en, setEn] = useState<LetterText>({ title: "", body: "" });
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [now, setNow] = useState(true);
  const [when, setWhen] = useState(() => new Date(Date.now() + 3600_000).toISOString().slice(0, 16));
  const [preview, setPreview] = useState<Lang | null>(null);
  const [busy, setBusy] = useState(false);

  // "Use" on a template fills the letter; any change to the text makes it his own words again.
  const [lastPrefill, setLastPrefill] = useState<number | null>(null);
  if (prefill && prefill.key !== lastPrefill) {
    setLastPrefill(prefill.key);
    const fill = (s: string) => s.replace(/\{name\}/g, name).replace(/\{mimi\}/g, "Mimi").replace(/\{world\}/g, "").replace(/\{level\}/g, "");
    setFr({ title: fill(prefill.template.title.fr), body: fill(prefill.template.body.fr) });
    setEn({ title: fill(prefill.template.title.en), body: fill(prefill.template.body.en) });
    setEnvelope(prefill.template.envelope);
    setCategory("ewan");
    setTemplateId(prefill.template.id);
  }
  const edit = (lang: Lang, patch: Partial<LetterText>) => {
    setTemplateId(null);
    if (lang === "fr") setFr((x) => ({ ...x, ...patch }));
    else setEn((x) => ({ ...x, ...patch }));
  };

  const hasText = !!(fr.body.trim() || en.body.trim());
  const submit = async () => {
    if (!hasText || !recipientId) return;
    setBusy(true);
    try {
      const deliverAt = now ? new Date().toISOString() : zonedToUtc(when, "Europe/Paris");
      await apiPost("/api/admin", { op: "message.schedule", payload: { recipientId, kind, fr, en, category, envelope, templateId, deliverAt } });
      setFr({ title: "", body: "" });
      setEn({ title: "", body: "" });
      setTemplateId(null);
      toast({ text: now ? t("admin.letters.sentNow") : t("common.saved"), emoji: "💌", tone: "success" });
      onDone();
    } catch {
      toast({ text: "common.error", tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  if (!data.recipients.length) return <p className="text-sm text-muted">{t("admin.noRecipients")}</p>;
  const langBlock = (lang: Lang, v: LetterText) => (
    <fieldset className="space-y-2 rounded-2xl border-2 border-[var(--c-border)] p-3">
      <legend className="px-1 text-sm font-bold">{lang === "fr" ? "🇫🇷 Français" : "🇬🇧 English"}</legend>
      <input className="field" placeholder={t("admin.letters.titleLabel")} value={v.title} maxLength={80} onChange={(e) => edit(lang, { title: e.target.value })} aria-label={`${t("admin.letters.titleLabel")} (${lang})`} />
      <textarea className="field min-h-32" placeholder={t("admin.letters.bodyLabel")} value={v.body} maxLength={4000} onChange={(e) => edit(lang, { body: e.target.value })} aria-label={`${t("admin.letters.bodyLabel")} (${lang})`} />
    </fieldset>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <select className="field" value={recipientId} onChange={(e) => setRecipientId(e.target.value)} aria-label={t("admin.recipient")}>{data.recipients.map((r) => <option key={r.id} value={r.id}>{r.displayName}</option>)}</select>
        <select className="field" value={kind} onChange={(e) => setKind(e.target.value as "letter" | "bottle")} aria-label={t("admin.kind")}>{(["letter", "bottle"] as const).map((k) => <option key={k} value={k}>{t(`admin.kinds.${k}`)}</option>)}</select>
        <select className="field" value={category} onChange={(e) => setCategory(e.target.value as MessageCategory)} aria-label={t("admin.letters.category")}>
          {CATEGORIES.filter((c) => c !== "mimi").map((c) => <option key={c} value={c}>{CATEGORY_EMOJI[c]} {t(`letters.cat.${c}`)}</option>)}
        </select>
      </div>
      {templateId && <p className="chip">✅ {t("admin.letters.fromTemplate")}</p>}
      {langBlock("fr", fr)}
      {langBlock("en", en)}
      <p className="text-xs text-muted">{t("admin.letters.oneLanguage")}</p>
      {kind === "letter" && (
        <div>
          <span className="label">{t("admin.letters.envelope")}</span>
          <div className="flex flex-wrap gap-2">
            {ENVELOPE_STYLES.map((e) => (
              <button key={e} type="button" aria-pressed={envelope === e} aria-label={t(`admin.letters.envelopes.${e}`)} onClick={() => setEnvelope(e)}
                className={`grid h-12 w-14 place-items-center rounded-xl border-2 ${envelope === e ? "border-[var(--c-primary)]" : "border-transparent"}`} style={{ background: ENVELOPES[e].pocket }}>
                <WaxSeal look={ENVELOPES[e]} size={26} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-bold"><input type="radio" checked={now} onChange={() => setNow(true)} /> {t("admin.letters.now")}</label>
        <label className="flex items-center gap-2 text-sm font-bold"><input type="radio" checked={!now} onChange={() => setNow(false)} /> {t("admin.letters.later")}</label>
        {!now && <input className="field max-w-[15rem]" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label={t("admin.deliverAt")} />}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-soft" disabled={!hasText} onClick={() => setPreview("fr")}><Eye size={18} /> {t("admin.letters.previewFr")}</button>
        <button className="btn btn-soft" disabled={!hasText} onClick={() => setPreview("en")}><Eye size={18} /> {t("admin.letters.previewEn")}</button>
        <button className="btn btn-primary" onClick={submit} disabled={!hasText || busy}>💌 {now ? t("admin.letters.sendNow") : t("admin.schedule")}</button>
      </div>
      {preview && <LetterReveal preview lang={preview} letter={draftLetter(kind, fr, en, category, envelope, templateId)} onClose={() => setPreview(null)} />}
    </div>
  );
}

/** Ewan's templates: none is ever used in his name until he approves it here. */
function TemplatesPanel({ data, onUse, onSaved }: { data: Overview; onUse: (m: LocalizedMessage) => void; onSaved: () => void }) {
  const { t, lang } = useT();
  const toast = useWorld((s) => s.toast);
  const [auto, setAuto] = useState(data.letterSettings.autoEnabled);
  const [approved, setApproved] = useState<string[]>(data.letterSettings.approved);
  const [preview, setPreview] = useState<LocalizedMessage | null>(null);
  const name = data.recipients[0]?.displayName ?? "Isabelle";
  const fill = (s: string) => s.replace(/\{name\}/g, name).replace(/\{mimi\}/g, "Mimi").replace(/\{level\}/g, "5").replace(/\{world\}/g, "");
  const save = async (next: { autoEnabled: boolean; approved: string[] }) => {
    try {
      await apiPost("/api/admin", { op: "letters.settings", payload: next });
      toast({ text: t("admin.settingsSaved"), tone: "success" });
      onSaved();
    } catch {
      toast({ text: "common.error", tone: "error" });
    }
  };
  const toggle = (id: string, on: boolean) => {
    const next = on ? [...new Set([...approved, id])] : approved.filter((x) => x !== id);
    setApproved(next);
    save({ autoEnabled: auto, approved: next });
  };
  const when = (m: LocalizedMessage) => (m.allowedTriggers.includes("quiet") ? t("admin.letters.whenQuiet") : t(`admin.letters.when.${m.allowedTriggers[0] as "level" | "first_room" | "memory" | "birthday" | "special"}`));
  return (
    <div className="space-y-4">
      <Section title={`🔌 ${t("admin.letters.autoTitle")}`}>
        <Toggle checked={auto} onChange={(v) => { setAuto(v); save({ autoEnabled: v, approved }); }} label={t("admin.letters.autoLabel")} hint={t("admin.letters.autoHint")} />
      </Section>
      <Section title={`💗 ${t("admin.letters.templatesTitle", { n: approved.length, total: EWAN_TEMPLATES.length })}`}>
        <p className="mb-3 text-sm text-muted">{t("admin.letters.templatesHint")}</p>
        <div className="mb-3 flex flex-wrap gap-2">
          <button className="btn btn-soft btn-sm" onClick={() => { const all = EWAN_TEMPLATES.map((m) => m.id); setApproved(all); save({ autoEnabled: auto, approved: all }); }}>✅ {t("admin.letters.approveAll")}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { setApproved([]); save({ autoEnabled: auto, approved: [] }); }}>{t("admin.letters.approveNone")}</button>
        </div>
        <ul className="space-y-2">
          {EWAN_TEMPLATES.map((m) => (
            <li key={m.id} className="card-flat space-y-2 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">{fill(m.title[lang])}</span>
                <span className="chip">{when(m)}</span>
              </div>
              <p className="leading-relaxed">{fill(m.body[lang])}</p>
              <details><summary className="cursor-pointer text-xs font-bold text-muted">{lang === "fr" ? "🇬🇧 English" : "🇫🇷 Français"}</summary><p className="mt-1 leading-relaxed text-muted">{fill(m.body[lang === "fr" ? "en" : "fr"])}</p></details>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={approved.includes(m.id)} onChange={(e) => toggle(m.id, e.target.checked)} /> {t("admin.letters.approve")}</label>
                <button className="btn btn-ghost btn-sm" onClick={() => setPreview(m)}><Eye size={14} /> {t("admin.letters.preview")}</button>
                <button className="btn btn-soft btn-sm" onClick={() => onUse(m)}>✍️ {t("admin.letters.use")}</button>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      {preview && (
        <LetterReveal
          preview
          lang={lang}
          letter={draftLetter("letter", { title: fill(preview.title.fr), body: fill(preview.body.fr) }, { title: fill(preview.title.en), body: fill(preview.body.en) }, "ewan", preview.envelope, preview.id)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

function LocalAdmin() {
  const { t } = useT();
  const addLocalDemoGift = useWorld((s) => s.addLocalDemoGift);
  const setOverlay = useWorld((s) => s.setOverlay);
  const [message, setMessage] = useState("Coucou Isabelle ! Voici un petit cadeau de démonstration 💗");
  const [animation, setAnimation] = useState<GiftAnimation>("present");
  return (
    <div className="space-y-4">
      <div className="card p-4"><p className="relative z-[1] text-sm font-bold">⚙️ {t("admin.needsCloud")}</p></div>
      <Section title={`🎁 ${t("admin.sendDemoLocal")}`}>
        <p className="mb-3 text-sm text-muted">{t("admin.demoLocal")}</p>
        <textarea className="field min-h-24" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} aria-label={t("admin.message")} />
        <div className="mt-3 flex flex-wrap gap-2">{ANIMS.map((a) => <button key={a} onClick={() => setAnimation(a)} className={`btn btn-sm ${animation === a ? "btn-primary" : "btn-ghost"}`}>{t(`admin.animations.${a}`)}</button>)}</div>
        <div className="mt-3 flex gap-2">
          <button className="btn btn-soft" onClick={() => setOverlay({ gift: { id: "preview", kind: "demo", title: "🎁", message, animation, hasCode: false, status: "sent", sentAt: new Date().toISOString(), openedAt: null, revealedAt: null }, giftPreview: true })}>{t("admin.previewGift")}</button>
          <button className="btn btn-primary" onClick={() => addLocalDemoGift({ kind: "demo", title: "Cadeau démo", message, animation, hasCode: false })}>{t("admin.sendDemoLocal")}</button>
        </div>
      </Section>
    </div>
  );
}

export default function AdminPage() {
  const { t } = useT();
  const status = useWorld((s) => s.status);
  const mode = useWorld((s) => s.mode);
  const isAdmin = useWorld((s) => s.isAdmin);
  const toast = useWorld((s) => s.toast);
  const [tab, setTab] = useState<Tab>("overview");
  const [data, setData] = useState<Overview | null>(null);
  const [settings, setSettings] = useState<Overview["settings"] | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await apiPost<Overview>("/api/admin", { op: "overview" });
      setData(d);
      setSettings(d.settings);
    } catch {
      setData(null);
    }
  }, []);

  useEffect(() => {
    if (status === "auth") window.location.href = "/login";
    if (!(status === "ready" && mode === "cloud" && isAdmin)) return;
    let alive = true;
    apiPost<Overview>("/api/admin", { op: "overview" })
      .then((d) => {
        if (!alive) return;
        setData(d);
        setSettings(d.settings);
      })
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [status, mode, isAdmin]);

  const nameOf = useMemo(() => (id: string) => data?.recipients.find((r) => r.id === id)?.displayName ?? id.slice(0, 6), [data]);

  if (status === "boot") return <BootScreen />;

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
      <div className="mb-2"><Link href="/home" className="btn btn-ghost btn-sm">← {t("nav.home")}</Link></div>
      <PageHeader title={t("admin.title")} subtitle={t("admin.subtitle")} emoji="🛡️" action={
          <div className="flex gap-1">
            <Link href="/setup" className="btn btn-ghost btn-sm">🧰 {t("admin.tabs.setup")}</Link>
            {mode === "cloud" && isAdmin ? <button className="btn btn-ghost btn-icon" onClick={load} aria-label="Refresh"><RefreshCw size={18} /></button> : null}
          </div>
        } />
      {mode === "local" ? (
        <LocalAdmin />
      ) : !isAdmin ? (
        <div className="card p-6">
          <p className="relative z-[1] font-bold">{t("admin.forbidden")}</p>
          <Link href="/setup" className="btn btn-soft btn-sm relative z-[1] mt-3">🧰 {t("admin.tabs.setup")}</Link>
        </div>
      ) : !data ? (
        <div className="skeleton h-40" />
      ) : (
        <>
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4" role="tablist">
            {(["overview", "invites", "resets", "gift", "gifts", "messages", "templates", "settings", "audit"] as Tab[]).map((x) => (
              <button key={x} role="tab" aria-selected={tab === x} className={`btn btn-sm shrink-0 ${tab === x ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab(x)}>{t(`admin.tabs.${x}`)}</button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["🎁", t("admin.sent"), data.gifts.length],
                ["🔓", t("admin.revealed"), data.gifts.filter((g) => g.status === "revealed").length],
              ].map(([e, l, v]) => (
                <div key={String(l)} className="card p-4"><p className="relative z-[1] text-sm font-bold text-muted">{e} {l}</p><p className="title relative z-[1] text-3xl">{v}</p></div>
              ))}
              <div className="card p-4 sm:col-span-2"><p className="relative z-[1] text-sm">🔒 {t("admin.neverStored")}</p></div>
            </div>
          )}

          {tab === "invites" && <Section title={t("invites.title")}><InvitesPanel data={data} onChange={load} /></Section>}
          {tab === "resets" && <Section title={t("resets.title")}><ResetsPanel data={data} onChange={load} /></Section>}

          {tab === "gift" && <Section title={t("admin.tabs.gift")}><GiftForm data={data} onSent={() => { load(); setTab("gifts"); }} /></Section>}

          {tab === "gifts" && (
            <Section title={t("admin.tabs.gifts")}>
              <ul className="space-y-2">
                {data.gifts.map((g) => (
                  <li key={g.id} className="card-flat grid gap-1 p-3 text-sm sm:grid-cols-[1fr_auto]">
                    <span className="font-bold">{g.kind === "robux" ? "💎" : g.kind === "demo" ? "🧪" : "💌"} {g.title || "—"} → {nameOf(g.recipient_id)}</span>
                    <span className="chip">{g.status === "revealed" ? t("admin.revealed") : g.status === "opened" ? t("admin.opened") : t("admin.sent")}</span>
                    <span className="text-xs text-muted sm:col-span-2">{t("admin.sent")}: {fmt(g.sent_at)} · {t("admin.opened")}: {fmt(g.opened_at)} · {t("admin.revealed")}: {fmt(g.revealed_at)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {tab === "messages" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Section title={t("admin.letters.write")}><MessageForm data={data} onDone={load} prefill={prefill} /></Section>
              <Section title={t("admin.scheduled")}>
                <p className="mb-2 text-xs text-muted">👁️ {t("admin.letters.openedNote")}</p>
                <ul className="space-y-2">
                  {data.messages.map((m) => (
                    <li key={m.id} className="card-flat flex items-start gap-2 p-3 text-sm">
                      <span>{m.kind === "bottle" ? "🍾" : "💌"}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{m.title || m.body.slice(0, 40)}</span>
                        <span className="text-xs text-muted">
                          {fmt(m.deliver_at)} · {new Date(m.deliver_at) > new Date() ? t("admin.upcoming") : m.opened_at ? t("admin.opened") : t("admin.delivered")}
                          {m.i18n ? ` · ${Object.keys(m.i18n).map((l) => (l === "fr" ? "🇫🇷" : "🇬🇧")).join(" ")}` : ""}
                          {m.origin === "approved_template" ? ` · ${t("admin.letters.templateBadge")}` : ""}
                        </span>
                      </span>
                      <button className="btn btn-ghost btn-icon btn-sm" aria-label={t("common.delete")} onClick={async () => { await apiPost("/api/admin", { op: "message.delete", payload: { id: m.id } }); load(); }}><Trash2 size={14} /></button>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          )}

          {tab === "templates" && <TemplatesPanel data={data} onSaved={load} onUse={(m) => { setPrefill({ template: m, key: Date.now() }); setTab("messages"); }} />}

          {tab === "settings" && settings && (
            <Section title={t("admin.tabs.settings")}>
              <label className="flex items-center gap-3"><span className="flex-1 text-sm font-bold">{t("admin.dailyHeartCap")}</span><input className="field w-24" type="number" min={1} max={60} value={settings.heartDailyCap} onChange={(e) => setSettings({ ...settings, heartDailyCap: Number(e.target.value) })} /></label>
              <button className="btn btn-primary mt-4" onClick={async () => { try { await apiPost("/api/admin", { op: "settings.save", payload: settings }); toast({ text: t("admin.settingsSaved"), tone: "success" }); load(); } catch { toast({ text: "common.error", tone: "error" }); } }}>{t("common.save")}</button>
            </Section>
          )}

          {tab === "audit" && (
            <Section title={t("admin.audit")}>
              <ul className="space-y-1 text-sm">{data.audit.map((a, i) => <li key={i} className="flex gap-2"><span className="text-xs text-muted">{fmt(a.created_at)}</span><span className="font-bold">{a.action}</span><span className="truncate text-muted">{a.target?.slice(0, 8)}</span></li>)}</ul>
            </Section>
          )}
        </>
      )}
    </main>
  );
}
