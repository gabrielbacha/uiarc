"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { Command as CommandIcon, Search, X } from "lucide-react";
import styles from "./command-palette.module.css";

export interface CommandItem { id: string; label: string; description?: string; group?: string; keywords?: string[]; icon?: ReactNode; shortcut?: string; }
export interface CommandPaletteProps { items: CommandItem[]; placeholder?: string; onSelect?: (item: CommandItem) => void; onClose?: () => void; label?: string; /** Focus the search field on mount, for a palette that opens on demand. */ autoFocus?: boolean; }

type Range = [start: number, end: number];
interface Ranked { item: CommandItem; score: number; ranges: Range[]; order: number }

/** The first index where `word` starts a word of `text`, or -1. */
function wordStart(text: string, word: string) {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) if (at === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(at - 1))) return at;
  return -1;
}
/** Letters typed in order, starting at a word, within a short span: "dup pr" finds "Duplicate project", "shpr" finds "Share project". */
function subsequence(text: string, word: string): Range[] | null {
  if (word.length < 2) return null;
  for (let start = text.indexOf(word.charAt(0)); start !== -1; start = text.indexOf(word.charAt(0), start + 1)) {
    if (start > 0 && /[\p{L}\p{N}]/u.test(text.charAt(start - 1))) continue;
    const ranges: Range[] = [[start, start + 1]];
    let at = start;
    for (let i = 1; i < word.length && at !== -1; i++) {
      at = text.indexOf(word.charAt(i), at + 1);
      if (at === -1) break;
      const last = ranges[ranges.length - 1];
      if (last && last[1] === at) last[1] = at + 1; else ranges.push([at, at + 1]);
    }
    if (at !== -1 && at - start < word.length * 3) return ranges;
  }
  return null;
}
/** Scores one search word: the label counts most and a prefix ranks first. Descriptions and keywords match only at a word start, so "test" never finds "latest". */
function scoreWord(item: CommandItem, label: string, word: string): { score: number; ranges: Range[] } | null {
  const inLabel = wordStart(label, word);
  if (inLabel === 0) return { score: 100, ranges: [[0, word.length]] };
  if (inLabel > 0) return { score: 80, ranges: [[inLabel, inLabel + word.length]] };
  const inside = word.length >= 3 ? label.indexOf(word) : -1;
  if (inside > 0) return { score: 50, ranges: [[inside, inside + word.length]] };
  if (item.keywords?.some(keyword => wordStart(keyword.toLowerCase(), word) !== -1)) return { score: 40, ranges: [] };
  if (item.description && wordStart(item.description.toLowerCase(), word) !== -1) return { score: 25, ranges: [] };
  const loose = subsequence(label, word);
  return loose ? { score: 10, ranges: loose } : null;
}
/** Every word of the query has to match somewhere; the best matches come first, ties keep the order they were given in. */
function rank(items: CommandItem[], query: string): Ranked[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items.map((item, order) => ({ item, score: 0, ranges: [], order }));
  const ranked: Ranked[] = [];
  items.forEach((item, order) => {
    const label = item.label.toLowerCase();
    let score = 0;
    const ranges: Range[] = [];
    for (const word of words) {
      const match = scoreWord(item, label, word);
      if (!match) return;
      score += match.score;
      ranges.push(...match.ranges);
    }
    ranked.push({ item, score, ranges, order });
  });
  return ranked.sort((a, b) => b.score - a.score || a.order - b.order);
}
/** The label with its matched letters in medium weight. */
function Highlighted({ text, ranges }: { text: string; ranges: Range[] }) {
  if (!ranges.length) return text;
  const marked = new Array<boolean>(text.length).fill(false);
  for (const [start, end] of ranges) for (let i = start; i < end; i++) marked[i] = true;
  const parts: ReactNode[] = [];
  for (let i = 0; i < text.length;) {
    let end = i;
    while (end < text.length && marked[end] === marked[i]) end++;
    parts.push(marked[i] ? <mark key={i} className={styles.match}>{text.slice(i, end)}</mark> : text.slice(i, end));
    i = end;
  }
  return parts;
}
/** "⌘ K" or "Shift+D" becomes one keycap per key. */
const keysOf = (shortcut: string) => shortcut.split(/\s+|\+(?=.)/).filter(Boolean);

/**
 * Fork (MOTION.md): the palette fades and scales in from .98 in CSS; the active result is a CSS background on
 * `[aria-selected="true"]` (no gliding highlight); rows, groups, the clear button and the empty state change at once and
 * the results take their new height at once.
 */
export function CommandPalette({ items, placeholder = "Search commands", onSelect, onClose, label = "Command palette", autoFocus = false }: CommandPaletteProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastPointer = useRef({ x: -1, y: -1 });
  // Groups follow their best match, and the list reads top to bottom in that order, so arrow keys walk what you see.
  const { groupedItems, filtered, rangesById } = useMemo(() => {
    const grouped = new Map<string, Ranked[]>();
    for (const entry of rank(items, query)) {
      const group = entry.item.group ?? "Actions";
      grouped.set(group, [...(grouped.get(group) ?? []), entry]);
    }
    const flat: CommandItem[] = [];
    const groups = [...grouped.entries()].map(([group, entries]) => [group, entries.map(({ item }) => ({ item, index: flat.push(item) - 1 }))] as const);
    return { groupedItems: groups, filtered: flat, rangesById: new Map([...grouped.values()].flat().map(entry => [entry.item.id, entry.ranges])) };
  }, [items, query]);
  // The first result is active until the pointer or the arrow keys pick another, so Enter always has a target.
  const safeActiveIndex = filtered.length ? Math.min(activeIndex ?? 0, filtered.length - 1) : -1;
  const activeId = filtered[safeActiveIndex]?.id;

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    const focusShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", focusShortcut);
    return () => document.removeEventListener("keydown", focusShortcut);
  }, []);

  useEffect(() => {
    if (!activeId) return;
    document.getElementById(`${inputId}-${activeId}`)?.scrollIntoView({ block: "nearest" });
  }, [activeId, inputId]);

  function choose(item: CommandItem) {
    onSelect?.(item);
    setQuery("");
    setActiveIndex(null);
    inputRef.current?.focus();
  }
  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex(Math.min(safeActiveIndex + 1, Math.max(filtered.length - 1, 0))); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex(Math.max(safeActiveIndex - 1, 0)); }
    if (event.key === "Home") { event.preventDefault(); setActiveIndex(0); }
    if (event.key === "End") { event.preventDefault(); setActiveIndex(Math.max(filtered.length - 1, 0)); }
    // Enter runs the highlighted result; after typing, with nothing highlighted yet, it runs the top match.
    const target = filtered[safeActiveIndex];
    if (event.key === "Enter" && target) { event.preventDefault(); choose(target); }
    if (event.key === "Escape") {
      event.preventDefault();
      if (query) { setQuery(""); setActiveIndex(null); }
      else onClose?.();
    }
  }

  return <div className={styles.palette}>
    <div className={styles.searchRow}>
      <span className={styles.searchIcon}><Search width={18} height={18} strokeWidth={1.75} aria-hidden="true"/></span>
      <label className={styles.visuallyHidden} htmlFor={inputId}>{label}</label>
      <input ref={inputRef} id={inputId} role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls={`${inputId}-results`} aria-activedescendant={activeId ? `${inputId}-${activeId}` : undefined} value={query} onChange={event => { setQuery(event.target.value); setActiveIndex(null); }} onKeyDown={handleKeyDown} placeholder={placeholder} autoComplete="off"/>
      {query ? <button className={styles.clearButton} type="button" aria-label="Clear search" onClick={() => { setQuery(""); setActiveIndex(null); inputRef.current?.focus(); }}><X width={15} height={15} aria-hidden="true"/></button> : null}
      {onClose ? <button className={styles.closeButton} type="button" aria-label="Close command palette" onClick={onClose}>Esc</button> : null}
      <kbd className={styles.commandKey}>⌘ K</kbd>
    </div>
    <div className={styles.resultsFrame}>
      <div id={`${inputId}-results`} className={styles.results} role="listbox" aria-label="Command results">
        {filtered.length ? <div>
          {groupedItems.map(([group, entries]) => <div className={styles.group} role="group" aria-label={group} key={group}>
            <span className={styles.groupHeading} aria-hidden="true">{group}</span>
            {entries.map(({ item, index }) => <button key={item.id} id={`${inputId}-${item.id}`} className={`${styles.result} ${index === safeActiveIndex ? styles.activeResult : ""}`} type="button" role="option" aria-selected={index === safeActiveIndex} onClick={() => choose(item)} onPointerMove={event => {
              // Ignore the synthetic moves browsers send while the list scrolls under a still pointer.
              if (event.clientX === lastPointer.current.x && event.clientY === lastPointer.current.y) return;
              lastPointer.current = { x: event.clientX, y: event.clientY };
              if (index !== safeActiveIndex) setActiveIndex(index);
            }}><span className={styles.itemIcon} aria-hidden="true">{item.icon ?? <CommandIcon width={16} height={16}/>}</span><span className={styles.resultCopy}><span className={styles.resultLabel}><Highlighted text={item.label} ranges={rangesById.get(item.id) ?? []}/></span>{item.description && <span className={styles.resultDescription}>{item.description}</span>}</span>{item.shortcut && <span className={styles.shortcut}>{keysOf(item.shortcut).map((key, i) => <kbd key={i}>{key}</kbd>)}</span>}</button>)}
          </div>)}
        </div> : <div className={styles.empty}><span><Search width={20} height={20} aria-hidden="true"/></span><strong>No results for “{query.trim()}”</strong><small>Try a different word or clear the search.</small></div>}
      </div>
    </div>
    <span className={styles.visuallyHidden} role="status" aria-live="polite">{query.trim() ? filtered.length ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"}` : "No results" : ""}</span>
  </div>;
}

export default CommandPalette;
