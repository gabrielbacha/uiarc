/**
 * Motion presets shared by every Arc component. Fork (MOTION.md): short durations, one ease-out curve, springs only for
 * gestures, exits faster than entrances. Nothing here runs longer than 0.24s.
 */
export const motionTokens = {
  duration: { instant: 0.1, fast: 0.12, exit: 0.1, standard: 0.16, considered: 0.22 },
  ease: {
    /** The one entrance curve: fast start, soft landing. */
    out: [0.23, 1, 0.32, 1],
    enter: [0.23, 1, 0.32, 1],
    standard: [0.23, 1, 0.32, 1],
    exit: [0.4, 0, 1, 1],
    /** For elements that move while already on screen. */
    inOut: [0.65, 0, 0.35, 1],
  },
  spring: {
    responsive: { type: "spring", visualDuration: 0.18, bounce: 0 },
    gentle: { type: "spring", visualDuration: 0.22, bounce: 0 },
    /** Presses, toggles, thumbs, and small indicators. Settles fast and never overshoots, so nothing jitters. */
    snappy: { type: "spring", visualDuration: 0.18, bounce: 0 },
    /** Gestures settling after release (drag, swipe, throw). Critically damped, never overshoots. */
    smooth: { type: "spring", visualDuration: 0.22, bounce: 0 },
    /** Kept for upstream compatibility; the same as smooth. The fork does not morph shapes or sizes. */
    morph: { type: "spring", visualDuration: 0.22, bounce: 0 },
  },
  /** Stagger steps in seconds. The fork only staggers inside effects components. */
  stagger: { char: 0.016, word: 0.04, line: 0.08, item: 0.035 },
  /**
   * @deprecated The fork does not animate blur (MOTION.md). Kept at 0 only until every use is removed; do not add new ones.
   */
  blur: { subtle: 0, soft: 0, text: 0 },
} as const;
