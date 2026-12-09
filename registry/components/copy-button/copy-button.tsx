"use client";

import { CircleAlert, Copy } from "lucide-react";
import { useCopyFeedback } from "@/lib/use-copy-feedback";
import styles from "./copy-button.module.css";

export interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  iconOnly?: boolean;
  variant?: "outline" | "plain";
  disabled?: boolean;
  onCopied?: () => void;
}

const CHECK = <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M4 12l5 5L20 6" /></svg>;

/**
 * Fork (MOTION.md): the changed icon is the feedback, so the three icons stay mounted and CSS crossfades them (opacity and a
 * small scale, 120ms). The word swaps at once and the button sizes itself: no width spring, text crossfade or drawn tick.
 */
export function CopyButton({ value, label = "Copy", className, iconOnly = false, variant = "outline", disabled, onCopied }: CopyButtonProps) {
  const { state, copy } = useCopyFeedback();
  const text = state === "copied" ? "Copied" : state === "error" ? "Failed" : label;

  async function handleCopy() {
    if (await copy(value)) onCopied?.();
  }

  return <><button
    type="button"
    className={[styles.button, iconOnly && styles.iconOnly, variant === "plain" && styles.plain, className].filter(Boolean).join(" ")}
    onClick={() => void handleCopy()}
    aria-label={label}
    data-copy-state={state}
    disabled={disabled}
  >
    <span className={styles.icon} aria-hidden="true">
      <span className={styles.iconInner} data-state="idle" data-visible={state === "idle" || undefined}><Copy size={16} strokeWidth={1.75} /></span>
      <span className={styles.iconInner} data-state="copied" data-visible={state === "copied" || undefined}>{CHECK}</span>
      <span className={styles.iconInner} data-state="error" data-visible={state === "error" || undefined}><CircleAlert size={16} strokeWidth={1.75} /></span>
    </span>
    {!iconOnly && <span className={styles.label} aria-hidden="true">{text}</span>}
  </button><span className={styles.srOnly} role="status" aria-live="polite">{state === "idle" ? "" : state === "error" ? `${label}: Could not copy` : `${label}: Copied`}</span></>;
}
