import { useSyncExternalStore } from "react";
import { motionTokens } from "@/lib/motion-tokens";

export type Bezier = [number, number, number, number];
export const ease = {
  enter: [...motionTokens.ease.enter] as Bezier,
  standard: [...motionTokens.ease.standard] as Bezier,
  inOut: [...motionTokens.ease.inOut] as Bezier,
};

/**
 * Fork (MOTION.md): heroes no longer play a staggered, blurred entrance; their content is there on the first paint. These
 * variant objects are kept, empty of motion, so older imports keep compiling.
 * @deprecated No effect.
 */
export const heroGroup = { hidden: {}, shown: {} };
/** @deprecated No effect; see `heroGroup`. */
export const heroRise = { hidden: { opacity: 1 }, shown: { opacity: 1 } };
/** @deprecated No effect; see `heroGroup`. */
export const heroFade = { hidden: { opacity: 1 }, shown: { opacity: 1 } };

export const instant = { duration: 0 } as const;

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => { const list = window.matchMedia(query); list.addEventListener("change", notify); return () => list.removeEventListener("change", notify); };
/**
 * Reduced motion, read only in the browser. The server cannot know the preference, so the first client render matches the
 * server's markup and the reduced branch takes over on the next render.
 */
export function useHeroReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
