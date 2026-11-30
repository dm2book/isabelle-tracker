"use client";

// Isabelle's letterbox: letters from Ewan, from Mimi and from her little world. New and read letters,
// favourites, letters kept in her scrapbook, sorting by date or category, and her own choices.
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useWorld } from "@/store/world";
import { useT } from "@/lib/i18n/use";
import { PageHeader, Section, Toggle } from "@/components/ui/bits";
import { Sheet } from "@/components/ui/Sheet";
import { Envelope } from "@/components/letters/Envelope";
import { CATEGORY_EMOJI, categoryOf } from "@/components/letters/meta";
import { formatDay } from "@/components/ui/DayNav";
import { letterText, signerOf } from "@/lib/letters/plan";
import { CATEGORIES } from "@/lib/messages";
import { dateKey } from "@/lib/time";
import type { Letter, MessageCategory } from "@/lib/types";

type Tab = "all" | "new" | "favorites" | "kept";
type Sort = "newest" | "oldest" | "category";

function LetterCard({ letter, onOpen }: { letter: Letter; onOpen: () => void }) {
  const { t, lang } = useT();
  const tz = useWorld((s) => s.prefs.timezone);
  const mimi = useWorld((s) => s.prefs.companion.name) || "Mimi";
  const isNew = !letter.openedAt;
  const signer = signerOf(letter);
  const from = signer === "ewan" ? "Ewan" : signer === "mimi" ? mimi : t("letters.yourWorld");
  const text = letterText(letter, lang);
  const cat = categoryOf(letter);
  return (
    <li>
      <button onClick={onOpen} className="card-flat flex w-full items-center gap-3 p-3 text-left" aria-label={`${t("letters.letterFrom", { name: from })}${isNew ? ` · ${t("letters.new")}` : ""}`}>
        <span className="relative shrink-0">
          <Envelope style={letter.kind === "bottle" ? "sky" : letter.envelope} width={64} mini phase={isNew ? "closed" : "open"} />
          {letter.kind === "bottle" && <span className="absolute -right-1 -top-2 text-lg" aria-hidden>🍾</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-bold leading-snug">{isNew ? t("letters.letterFrom", { name: from }) : text.title || t("letters.letterFrom", { name: from })}</span>
          <span className="mt-0.5 block text-xs text-muted">
            {isNew && <span className="bg-primary text-on-primary mr-1 rounded-full px-1.5 py-0.5 font-bold">✨ {t("letters.new")}</span>}
            {formatDay(dateKey(new Date(letter.deliverAt), tz), lang, { day: "numeric", month: "long" })}
            {" · "}{CATEGORY_EMOJI[cat]} {cat === "mimi" ? mimi : t(`letters.cat.${cat}`)}
          </span>
        </span>
        {(letter.favoriteAt || letter.savedAt) && (
          <span className="flex shrink-0 items-center gap-1">
            {letter.favoriteAt && <span aria-label={t("letters.favorited")}>⭐</span>}
            {letter.savedAt && <span aria-label={t("letters.kept")}>📒</span>}
          </span>
        )}
      </button>
    </li>
  );
}

function LetterChoices() {
  const { t } = useT();
  const prefs = useWorld((s) => s.prefs.letters);
  const mimi = useWorld((s) => s.prefs.companion.name) || "Mimi";
  const updatePrefs = useWorld((s) => s.updatePrefs);
  const set = (fn: (l: typeof prefs) => typeof prefs) => updatePrefs((p) => ({ ...p, letters: fn(p.letters) }));
  return (
    <div className="space-y-2">
      <Toggle checked={prefs.auto} onChange={(v) => set((l) => ({ ...l, auto: v }))} label={t("letters.autoLabel")} hint={t("letters.autoHint", { mimi })} />
      <Toggle checked={prefs.courier} onChange={(v) => set((l) => ({ ...l, courier: v }))} label={t("letters.courierLabel", { mimi })} hint={t("letters.courierHint")} />
      <p className="title pt-2 text-sm">{t("letters.categories")}</p>
      <p className="text-sm text-muted">{t("letters.categoriesHint")}</p>
      <div className="grid gap-1 sm:grid-cols-2">
        {CATEGORIES.map((c) => (
          <Toggle
            key={c}
            disabled={!prefs.auto}
            checked={!prefs.off.includes(c)}
            onChange={(v) => set((l) => ({ ...l, off: v ? l.off.filter((x) => x !== c) : [...new Set([...l.off, c])] }))}
            label={`${CATEGORY_EMOJI[c]} ${c === "mimi" ? mimi : t(`letters.cat.${c}`)}`}
          />
        ))}
      </div>
      <p className="pt-1 text-sm font-bold text-muted">💗 {t("letters.ewanAlways")}</p>
    </div>
  );
}

export default function LettersPage() {
  const { t, lang } = useT();
  const letters = useWorld((s) => s.letters);
  const mimi = useWorld((s) => s.prefs.companion.name) || "Mimi";
  const setOverlay = useWorld((s) => s.setOverlay);
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [cat, setCat] = useState<MessageCategory | "all">("all");
  const [choices, setChoices] = useState(false);

  const counts = {
    all: letters.length,
    new: letters.filter((l) => !l.openedAt).length,
    favorites: letters.filter((l) => l.favoriteAt).length,
    kept: letters.filter((l) => l.savedAt).length,
  };
  const present = CATEGORIES.filter((c) => letters.some((l) => categoryOf(l) === c));

  const shown = useMemo(() => {
    const byTab = letters.filter((l) => (tab === "new" ? !l.openedAt : tab === "favorites" ? !!l.favoriteAt : tab === "kept" ? !!l.savedAt : true));
    const byCat = cat === "all" ? byTab : byTab.filter((l) => categoryOf(l) === cat);
    const order = CATEGORIES as readonly string[];
    return [...byCat].sort((a, b) => {
      if (sort === "category") {
        const d = order.indexOf(categoryOf(a)) - order.indexOf(categoryOf(b));
        if (d) return d;
      }
      return sort === "oldest" ? (a.deliverAt < b.deliverAt ? -1 : 1) : a.deliverAt < b.deliverAt ? 1 : -1;
    });
  }, [letters, tab, cat, sort]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: t("letters.tabAll") },
    { id: "new", label: t("letters.tabNew") },
    { id: "favorites", label: t("letters.tabFavorites") },
    { id: "kept", label: t("letters.tabKept") },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("letters.title")}
        subtitle={t("letters.subtitle", { mimi })}
        emoji="💌"
        action={<button className="btn btn-soft btn-sm" onClick={() => setChoices(true)}>⚙️ {t("letters.choices")}</button>}
      />

      <div className="card relative overflow-hidden p-4">
        <div className="relative z-[1] flex items-center gap-4">
          <motion.div animate={counts.new ? { rotate: [-3, 3, -3] } : {}} transition={{ repeat: Infinity, duration: 3 }}>
            <Envelope style="rose" width={92} mini phase={counts.new ? "closed" : "open"} />
          </motion.div>
          <div>
            <p className="title text-lg">{counts.new ? t("letters.newCount", { count: counts.new }) : t("letters.allRead")}</p>
            <p className="text-sm text-muted">{t("letters.totalCount", { count: counts.all })}</p>
          </div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={t("letters.title")}>
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={`btn btn-sm shrink-0 ${tab === x.id ? "btn-primary" : "btn-soft"}`} onClick={() => setTab(x.id)}>
            {x.label} <span className="opacity-70">{counts[x.id]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          {t("letters.sort")}
          <select className="field py-1.5 text-sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="newest">{t("letters.sortNewest")}</option>
            <option value="oldest">{t("letters.sortOldest")}</option>
            <option value="category">{t("letters.sortCategory")}</option>
          </select>
        </label>
      </div>
      {present.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label={t("letters.filter")}>
          <button className={`chip shrink-0 ${cat === "all" ? "ring-2 ring-[var(--c-primary)]" : ""}`} aria-pressed={cat === "all"} onClick={() => setCat("all")}>{t("letters.allCategories")}</button>
          {present.map((c) => (
            <button key={c} className={`chip shrink-0 ${cat === c ? "ring-2 ring-[var(--c-primary)]" : ""}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {CATEGORY_EMOJI[c]} {c === "mimi" ? mimi : t(`letters.cat.${c}`)}
            </button>
          ))}
        </div>
      )}

      <Section>
        {shown.length === 0 ? (
          <p className="text-sm text-muted">{letters.length === 0 ? t("letters.empty", { mimi }) : t("letters.emptyFilter")}</p>
        ) : (
          <ul className="space-y-2" lang={lang}>
            {shown.map((l) => <LetterCard key={l.id} letter={l} onOpen={() => setOverlay({ letter: l.id })} />)}
          </ul>
        )}
      </Section>

      <Sheet open={choices} onClose={() => setChoices(false)} title={`⚙️ ${t("letters.choicesTitle")}`}>
        <LetterChoices />
      </Sheet>
    </div>
  );
}
