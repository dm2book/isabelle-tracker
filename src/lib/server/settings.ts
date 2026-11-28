import "server-only";
import { serviceClient } from "./supabase";
import { DEFAULT_HEART_CAP } from "../game/rules";

// Robux are never tied to chance: older saved settings may still contain robuxEnabled / robuxWeeklyCap,
// which are ignored. Robux can only be sent by Ewan as a personal gift.
export interface AppSettings {
  heartDailyCap: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  heartDailyCap: DEFAULT_HEART_CAP,
};

export async function getAppSettings(): Promise<AppSettings> {
  const { data } = await serviceClient().from("app_settings").select("value").eq("key", "rewards").maybeSingle();
  const stored = (data?.value as Partial<AppSettings> | null) ?? {};
  const cap = Number(stored.heartDailyCap);
  return { heartDailyCap: Number.isInteger(cap) && cap >= 1 && cap <= 60 ? cap : DEFAULT_SETTINGS.heartDailyCap };
}

export async function saveAppSettings(s: AppSettings) {
  const { error } = await serviceClient().from("app_settings").upsert({ key: "rewards", value: s, updated_at: new Date().toISOString() });
  if (error) throw error;
}
