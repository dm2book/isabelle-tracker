import type { Letter, MessageCategory } from "@/lib/types";

export const CATEGORY_EMOJI: Record<MessageCategory, string> = {
  ewan: "💗", mimi: "🐾", dreams: "🌙", confidence: "🌟", comfort: "🌷", creativity: "🎨",
  memories: "📖", celebration: "🎉", family: "🏡", friendship: "🤝", seasonal: "❄️",
};

/** Letters written before categories existed were all from Ewan. */
export function categoryOf(l: Letter): MessageCategory {
  return (l.category as MessageCategory | null | undefined) ?? "ewan";
}
