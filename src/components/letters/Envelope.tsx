"use client";

// A 2.5D envelope, drawn in code (original artwork): a pocket, a flap that folds open in 3D, a wax seal,
// a pastel ribbon and a soft sheen. Six styles. With reduced motion everything is still.
import { motion, useReducedMotion } from "motion/react";
import type { CSSProperties } from "react";
import type { EnvelopeStyle } from "@/lib/types";
import { useWorld } from "@/store/world";

interface Look {
  inside: string;
  pocket: string;
  pocketEdge: string;
  flap: string;
  seal: string;
  sealDark: string;
  ribbon: string;
  icon: "heart" | "star" | "snow" | "flower" | "moon" | "cloud";
}

export const ENVELOPES: Record<EnvelopeStyle, Look> = {
  rose: { inside: "#F7B9D1", pocket: "#FFE1EC", pocketEdge: "#F4C3D6", flap: "#FFD0E2", seal: "#E8578E", sealDark: "#B83A6C", ribbon: "#C8B6FF", icon: "heart" },
  lavender: { inside: "#C9B8F5", pocket: "#EEE7FF", pocketEdge: "#D6C9F7", flap: "#E2D7FF", seal: "#8A66E8", sealDark: "#6343C2", ribbon: "#FFC2D9", icon: "moon" },
  mint: { inside: "#A9E3C8", pocket: "#E1F8EC", pocketEdge: "#BDE9D3", flap: "#CDF2DF", seal: "#2E9E78", sealDark: "#1F7759", ribbon: "#FFD98A", icon: "flower" },
  sky: { inside: "#A9D3F5", pocket: "#E3F1FF", pocketEdge: "#BCDDF7", flap: "#D1E8FF", seal: "#4A8FD9", sealDark: "#2E6CB0", ribbon: "#FFC2D9", icon: "cloud" },
  gold: { inside: "#F5D58A", pocket: "#FFF4D6", pocketEdge: "#F3DFA8", flap: "#FFE9B0", seal: "#D9961E", sealDark: "#A86E0C", ribbon: "#FF9DC6", icon: "star" },
  winter: { inside: "#BCCDF2", pocket: "#EEF4FF", pocketEdge: "#CCD9F5", flap: "#DEE8FF", seal: "#5F85D3", sealDark: "#3F63AE", ribbon: "#FFFFFF", icon: "snow" },
};

const ICONS: Record<Look["icon"], string> = {
  heart: "M0 -2 C-3 -7 -9 -5 -7.5 -0.5 C-6.5 2.5 -2 5 0 7 C2 5 6.5 2.5 7.5 -0.5 C9 -5 3 -7 0 -2Z",
  star: "M0 -8 L2.3 -2.6 L8 -2.4 L3.6 1.2 L5 7 L0 3.8 L-5 7 L-3.6 1.2 L-8 -2.4 L-2.3 -2.6Z",
  snow: "M0 -8 V8 M-7 -4 L7 4 M-7 4 L7 -4 M-2 -6 L0 -4 L2 -6 M-2 6 L0 4 L2 6",
  flower: "M0 -2.5 A2.5 2.5 0 1 1 0.01 -2.5 M0 -7 C2 -7 2.5 -4 0 -3 C-2.5 -4 -2 -7 0 -7 M0 7 C2 7 2.5 4 0 3 C-2.5 4 -2 7 0 7 M-7 0 C-7 2 -4 2.5 -3 0 C-4 -2.5 -7 -2 -7 0 M7 0 C7 2 4 2.5 3 0 C4 -2.5 7 -2 7 0",
  moon: "M2 -7 A7 7 0 1 0 6 4 A5.5 5.5 0 1 1 2 -7Z",
  cloud: "M-6 3 A3 3 0 0 1 -5 -2.5 A4 4 0 0 1 2.5 -4 A3.5 3.5 0 0 1 7 1 A2.5 2.5 0 0 1 6 5 H-5 A2.5 2.5 0 0 1 -6 3Z",
};

/** The wax seal: a soft wavy disc with a little embossed sign. */
export function WaxSeal({ look, size = 46 }: { look: Look; size?: number }) {
  const stroke = look.icon === "snow";
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden className="drop-shadow-[0_3px_4px_rgba(80,20,50,0.3)]">
      <path
        d="M0 -11 C3 -11 4 -9 6.5 -8.5 C9 -7.5 9 -5 10.5 -3 C11.5 -0.5 10 1.5 10.5 4 C10 7 7 7.5 5.5 9.5 C3 11 1 10 -1.5 10.8 C-4.5 11 -5.5 8.5 -8 7.5 C-10.5 5.5 -9.5 3 -10.8 0.5 C-11 -2.5 -9 -4 -8.5 -6.5 C-7 -9 -4.5 -9 -2.5 -10.5 Z"
        fill={look.seal} stroke={look.sealDark} strokeWidth={0.8}
      />
      <circle r={7.4} fill="none" stroke={look.sealDark} strokeWidth={0.7} opacity={0.6} />
      <g transform="scale(0.62)">
        <path d={ICONS[look.icon]} fill={stroke ? "none" : "#FFF3F8"} stroke={stroke ? "#FFF3F8" : "none"} strokeWidth={stroke ? 1.6 : 0} strokeLinecap="round" opacity={0.92} />
      </g>
      <path d="M-6 -6 Q-3 -8.5 0.5 -8.2" stroke="#fff" strokeWidth={1.1} fill="none" strokeLinecap="round" opacity={0.55} />
    </svg>
  );
}

interface EnvelopeProps {
  style?: EnvelopeStyle | null;
  width?: number;
  /** "closed": sealed; "opening": the seal pops and the flap folds back; "open": flap back, paper out. */
  phase?: "closed" | "opening" | "open";
  /** Called when the flap has finished folding back. */
  onOpened?: () => void;
  /** A small envelope for lists (no sheen, no animation). */
  mini?: boolean;
  className?: string;
}

export function Envelope({ style, width = 240, phase = "closed", onOpened, mini = false, className = "" }: EnvelopeProps) {
  const reduce = useReducedMotion();
  const animOff = useWorld((s) => s.prefs.ui.animations === "off");
  const calm = !!reduce || animOff || mini;
  const look = ENVELOPES[style ?? "rose"] ?? ENVELOPES.rose;
  const h = Math.round(width * 0.66);
  const flapOpen = phase !== "closed";
  const paperOut = phase === "open";
  const layer = (z: number, extra: CSSProperties = {}): CSSProperties => ({ position: "absolute", zIndex: z, ...extra });

  return (
    <div className={`relative select-none ${className}`} style={{ width, height: h, perspective: 900 }} aria-hidden>
      {/* Soft shadow on the ground */}
      {!mini && <div style={layer(0, { left: "10%", right: "10%", bottom: -10, height: 14, borderRadius: "50%", background: "rgba(60,20,50,0.14)", filter: "blur(4px)" })} />}
      {/* Inside of the envelope */}
      <div style={layer(1, { inset: 0, borderRadius: mini ? 8 : 14, background: look.inside, boxShadow: "inset 0 2px 8px rgba(0,0,0,0.08)" })} />
      {/* The letter inside, rising out when open */}
      <motion.div
        style={layer(paperOut ? 6 : 2, {
          left: "9%", right: "9%", top: "8%", height: "78%", borderRadius: mini ? 4 : 8,
          background: "repeating-linear-gradient(180deg, #FFFCF6 0 9px, #F3E6D8 9px 10px)", boxShadow: "0 2px 6px rgba(90,40,60,0.15)",
        })}
        initial={false}
        animate={paperOut && !mini ? { y: -h * 0.42 } : { y: 0 }}
        transition={{ duration: calm ? 0 : 0.6, ease: "easeOut" }}
      />
      {/* Front pocket with its folds */}
      <svg viewBox="0 0 100 66" preserveAspectRatio="none" width={width} height={h} style={layer(4, { inset: 0 })}>
        <path d="M0 4 L50 38 L100 4 L100 60 Q100 66 94 66 L6 66 Q0 66 0 60 Z" fill={look.pocket} />
        <path d="M0 64 L42 33 M100 64 L58 33" stroke={look.pocketEdge} strokeWidth={0.9} fill="none" />
        <path d="M0 4 L50 38 L100 4" stroke={look.pocketEdge} strokeWidth={0.6} fill="none" opacity={0.7} />
      </svg>
      {/* Ribbon across a corner, with a small bow */}
      {!mini && (
        <svg viewBox="0 0 100 66" preserveAspectRatio="none" width={width} height={h} style={layer(5, { inset: 0, pointerEvents: "none" })}>
          <path d="M70 66 L100 40 L100 47 L77 66 Z" fill={look.ribbon} opacity={0.9} />
        </svg>
      )}
      {!mini && (
        <svg viewBox="-10 -8 20 16" width={width * 0.13} height={width * 0.1} style={layer(9, { right: width * 0.06, bottom: h * 0.18 })}>
          <path d="M0 0 C-4 -6 -9 -4 -8 0 C-7 4 -3 3 0 0 C3 3 7 4 8 0 C9 -4 4 -6 0 0Z" fill={look.ribbon} stroke="rgba(90,40,70,0.35)" strokeWidth={0.6} />
          <path d="M-1 1 L-3 7 M1 1 L3 7" stroke={look.ribbon} strokeWidth={1.6} strokeLinecap="round" />
          <circle r={1.6} fill="#fff" opacity={0.8} />
        </svg>
      )}
      {/* The flap: folds back in 3D, then goes behind the letter */}
      <motion.div
        style={layer(phase === "open" ? 1 : 7, {
          left: 0, right: 0, top: 0, height: "60%", transformOrigin: "50% 0%",
          clipPath: "polygon(0 0, 100% 0, 50% 100%)", background: `linear-gradient(180deg, ${look.flap}, ${look.pocket})`,
          borderTopLeftRadius: mini ? 8 : 14, borderTopRightRadius: mini ? 8 : 14,
        })}
        initial={false}
        animate={{ rotateX: flapOpen ? 180 : 0 }}
        transition={{ duration: calm ? 0 : 0.55, ease: "easeInOut", delay: calm || !flapOpen ? 0 : 0.25 }}
        onAnimationComplete={() => flapOpen && onOpened?.()}
      />
      {/* Wax seal on the tip of the flap */}
      <motion.div
        style={layer(8, { left: "50%", top: `calc(60% - ${mini ? 11 : 24}px)`, marginLeft: mini ? -11 : -24 })}
        initial={false}
        animate={flapOpen ? { scale: calm ? 0 : [1, 1.25, 0], opacity: 0 } : { scale: 1, opacity: 1 }}
        transition={{ duration: calm ? 0 : 0.35 }}
      >
        <WaxSeal look={look} size={mini ? 22 : 48} />
      </motion.div>
      {/* Sheen */}
      {!calm && phase === "closed" && (
        <div style={layer(10, { inset: 0, borderRadius: 14, overflow: "hidden", pointerEvents: "none" })}>
          <motion.div
            style={{ position: "absolute", top: 0, bottom: 0, width: "45%", background: "linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%)" }}
            initial={{ x: "-120%" }}
            animate={{ x: ["-120%", "260%"] }}
            transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.6, ease: "easeInOut" }}
          />
        </div>
      )}
    </div>
  );
}
