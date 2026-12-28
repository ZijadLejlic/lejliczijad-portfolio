// The calculator's funnel events (P2.EST.11, prd.md §6.10): start, each step reached, completion.
// One visit to /estimate is one funnel, so Back, Forward and a second result send nothing again.
// Nothing counts before the visitor does something: opening a shared link is not an estimate.
import { track } from '@/lib/analytics';

import type { EstimateStep } from './estimator';

export interface EstimateFunnel {
  /** The visitor answered a question or pressed Continue. */
  started(): void;
  /** Continue opened this step. */
  reached(step: EstimateStep): void;
  /** An estimate is on the page. */
  completed(): void;
}

export function createEstimateFunnel(): EstimateFunnel {
  let hasStarted = false;
  let hasCompleted = false;
  const seen = new Set<EstimateStep>();

  const started = (): void => {
    if (hasStarted) return;
    hasStarted = true;
    track('estimate_started');
  };

  return {
    started,
    reached(step) {
      started();
      if (seen.has(step)) return;
      seen.add(step);
      track('estimate_step', { step });
    },
    completed() {
      if (!hasStarted || hasCompleted) return;
      hasCompleted = true;
      track('estimate_completed');
    },
  };
}
