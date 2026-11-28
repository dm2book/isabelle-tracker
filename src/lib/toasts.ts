/**
 * Toast list helpers (pure, so they are unit-tested).
 *
 * Rewards are merged: XP, coins, new treasures, finished quests and achievements that arrive close
 * together go into ONE toast whose summary updates while it is visible. This only changes what is
 * shown: the game state (engine on the device, or the server in cloud mode) is the single source of
 * truth for what was earned.
 */

/** One line in the reward summary ("🧁 Pink macaron", "⭐ Quest done: …"); n counts repeats. */
export interface RewardItem {
  emoji: string;
  text: string;
  n: number;
}

export interface Toast {
  id: string;
  text: string;
  emoji?: string;
  tone?: "info" | "success" | "reward" | "error";
  /** Toasts with the same key are merged instead of stacked. */
  key?: string;
  xp?: number;
  coins?: number;
  items?: RewardItem[];
  /** Increases each time a merged toast is updated (drives the little "pop" animation). */
  bump?: number;
}

export const REWARD_KEY = "reward";
export const MAX_TOASTS = 4;
/** The reward summary keeps at most this many different lines (the newest ones). */
export const MAX_REWARD_ITEMS = 6;
/** How long the reward toast stays after its LAST update. */
export const REWARD_VISIBLE_MS = 2800;
export const TOAST_VISIBLE_MS = 3600;
export const ERROR_VISIBLE_MS = 5000;

export function pushToast(list: Toast[], t: Toast): Toast[] {
  return [...list.slice(-(MAX_TOASTS - 1)), t];
}

function mergeItems(base: RewardItem[], add: { emoji: string; text: string }[]): RewardItem[] {
  const out = base.map((x) => ({ ...x }));
  for (const it of add) {
    const same = out.find((x) => x.text === it.text && x.emoji === it.emoji);
    if (same) same.n += 1;
    else out.push({ emoji: it.emoji, text: it.text, n: 1 });
  }
  return out.slice(-MAX_REWARD_ITEMS);
}

export interface RewardAdd {
  xp?: number;
  coins?: number;
  items?: { emoji: string; text: string }[];
}

/** Add a reward to the visible reward toast, or start a new one. Returns the toast id to (re)time. */
export function addReward(list: Toast[], add: RewardAdd, newId: string): { toasts: Toast[]; id: string } {
  const xp = Math.max(0, Math.round(add.xp ?? 0));
  const coins = Math.max(0, Math.round(add.coins ?? 0));
  const items = add.items ?? [];
  const existing = list.find((t) => t.key === REWARD_KEY);
  if (existing) {
    const next: Toast = {
      ...existing,
      xp: (existing.xp ?? 0) + xp,
      coins: (existing.coins ?? 0) + coins,
      items: mergeItems(existing.items ?? [], items),
      bump: (existing.bump ?? 0) + 1,
    };
    return { toasts: list.map((t) => (t.id === existing.id ? next : t)), id: existing.id };
  }
  const t: Toast = { id: newId, key: REWARD_KEY, text: "", tone: "reward", xp, coins, items: mergeItems([], items), bump: 0 };
  return { toasts: pushToast(list, t), id: newId };
}

/** Nothing to show: no XP, no coins and no summary lines. */
export const isEmptyReward = (add: RewardAdd) => !add.xp && !add.coins && !(add.items && add.items.length);
