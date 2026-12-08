// Behaviour of StatCounter (P1.DS.17): count from 0 to the final number when the stat scrolls into
// view. The page ships the final number, so without JavaScript, with reduced motion and in print
// nothing counts and nothing is wrong. Only the visible figure changes; the sentence screen
// readers hear is static (see StatCounter.astro), so a count is never announced step by step.

import { onPage } from '@/lib/lifecycle';

import {
  STAT_ATTR,
  STAT_COUNT_DURATION_MS,
  STAT_DECIMALS_ATTR,
  STAT_NUMBER_ATTR,
  STAT_STATE_ATTR,
  countedValue,
  formatStatNumber,
} from './stat-counter';

/** Share of the stat that must be on screen before it counts. */
const VISIBLE_SHARE = 0.5;

interface Counter {
  root: HTMLElement;
  number: HTMLElement;
  target: number;
  decimals: number;
  finalText: string;
  frame: number;
}

function readCounter(root: HTMLElement): Counter | null {
  const number = root.querySelector<HTMLElement>(`[${STAT_NUMBER_ATTR}]`);
  const target = Number(root.getAttribute(STAT_ATTR));
  const decimals = Number(root.getAttribute(STAT_DECIMALS_ATTR));
  if (!number || !Number.isFinite(target) || !Number.isInteger(decimals)) return null;
  return { root, number, target, decimals, finalText: number.textContent ?? '', frame: 0 };
}

/** Puts the final number back and stops any count in progress. */
function finish(counter: Counter): void {
  cancelAnimationFrame(counter.frame);
  counter.frame = 0;
  counter.number.textContent = counter.finalText;
  counter.root.setAttribute(STAT_STATE_ATTR, 'done');
}

function count(counter: Counter): void {
  counter.root.setAttribute(STAT_STATE_ATTR, 'counting');
  let startedAt: number | null = null;

  const step = (now: number): void => {
    startedAt ??= now;
    const elapsed = now - startedAt;
    if (elapsed >= STAT_COUNT_DURATION_MS) {
      finish(counter);
      return;
    }
    counter.number.textContent = formatStatNumber(
      countedValue(counter.target, elapsed),
      counter.decimals,
    );
    counter.frame = requestAnimationFrame(step);
  };
  counter.frame = requestAnimationFrame(step);
}

function initCounters(): (() => void) | undefined {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const counters = [...document.querySelectorAll<HTMLElement>(`[${STAT_ATTR}]`)]
    .map(readCounter)
    .filter((counter): counter is Counter => counter !== null);
  if (counters.length === 0) return undefined;

  const finishAll = (): void => {
    for (const counter of counters) finish(counter);
  };

  // Reduced motion or no IntersectionObserver: the final numbers are already on the page.
  if (reduce.matches || typeof IntersectionObserver === 'undefined') {
    return undefined;
  }

  const byRoot = new Map(counters.map((counter) => [counter.root, counter]));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const counter = byRoot.get(entry.target as HTMLElement);
        if (!counter || !entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        count(counter);
      }
    },
    { threshold: VISIBLE_SHARE },
  );

  for (const counter of counters) {
    counter.number.textContent = formatStatNumber(0, counter.decimals);
    counter.root.setAttribute(STAT_STATE_ATTR, 'waiting');
    observer.observe(counter.root);
  }

  // Someone turns reduced motion on mid-count, or prints: show the real numbers at once.
  reduce.addEventListener('change', finishAll);
  window.addEventListener('beforeprint', finishAll);

  return () => {
    observer.disconnect();
    reduce.removeEventListener('change', finishAll);
    window.removeEventListener('beforeprint', finishAll);
    // The old page may come back from the history cache; it must not return showing zeros.
    finishAll();
  };
}

/** Starts counters on every page load and cleans up before the page is swapped (tech.md §8). */
export function installStatCounters(): void {
  onPage(initCounters);
}
