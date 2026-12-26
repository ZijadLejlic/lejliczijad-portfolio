// Turnstile widget lifecycle in the contact form (P1.CONT.04, tech.md §6.3). The script is loaded
// lazily: when the form comes within TURNSTILE_PRELOAD_MARGIN of the viewport or anything in it
// gets focus. The widget renders into the slot, which then holds the hidden token input. The slot
// carries `data-turnstile-state` (idle, loading, ready, failed) for CSS and tests.
import { loadTurnstile } from './turnstile-loader';
import { TURNSTILE_PRELOAD_MARGIN, widgetOptions, type TurnstileApi } from './turnstile';

export type TurnstileState = 'idle' | 'loading' | 'ready' | 'failed';

export interface TurnstileWidget {
  /** True when the check cannot produce a token: the script did not load or the widget errored. */
  unavailable(): boolean;
  /** Asks for a fresh token; tokens are single use, so call it after every request that used one. */
  reset(): void;
  /** Loads the script again after a failed load; does nothing otherwise. */
  retry(): void;
  dispose(): void;
}

export interface TurnstileWidgetOptions {
  /** Called each time a load of the script fails, so the form can offer email instead. */
  onUnavailable: () => void;
  /** Turnstile `action` the server expects; the contact form's by default. */
  action?: string;
}

export function attachTurnstile(
  form: HTMLFormElement,
  slot: HTMLElement,
  options: TurnstileWidgetOptions,
): TurnstileWidget {
  const sitekey = slot.dataset['sitekey'] ?? '';
  let state: TurnstileState = 'idle';
  let api: TurnstileApi | null = null;
  let widgetId: string | null = null;
  let widgetError = false;
  let disposed = false;
  let observer: IntersectionObserver | null = null;

  const setState = (next: TurnstileState): void => {
    state = next;
    slot.dataset['turnstileState'] = next;
  };

  const stopWatching = (): void => {
    observer?.disconnect();
    observer = null;
    form.removeEventListener('focusin', start);
  };

  function start(): void {
    if (state !== 'idle' || disposed) return;
    stopWatching();
    setState('loading');
    loadTurnstile(form.ownerDocument).then(
      (loaded) => {
        if (disposed) return;
        api = loaded;
        widgetId =
          loaded.render(
            slot,
            widgetOptions(
              sitekey,
              {
                onToken: () => {
                  widgetError = false;
                },
                onExpired: () => undefined,
                // Turnstile retries on its own; until it gets a token, a submit says the check is
                // unavailable rather than asking the visitor to complete something they cannot.
                onError: () => {
                  widgetError = true;
                },
              },
              options.action,
            ),
          ) ?? null;
        setState('ready');
      },
      () => {
        if (disposed) return;
        setState('failed');
        options.onUnavailable();
      },
    );
  }

  setState('idle');
  form.addEventListener('focusin', start);
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) start();
      },
      { rootMargin: TURNSTILE_PRELOAD_MARGIN },
    );
    observer.observe(form);
  } else {
    start();
  }

  return {
    unavailable: () => state === 'failed' || widgetError,
    reset: () => {
      if (api && widgetId !== null) api.reset(widgetId);
    },
    retry: () => {
      if (state !== 'failed') return;
      setState('idle');
      start();
    },
    dispose: () => {
      disposed = true;
      stopWatching();
      // Removing a widget whose iframe is already gone can throw; the page is leaving anyway.
      try {
        if (api && widgetId !== null) api.remove(widgetId);
      } catch {
        // Nothing to clean up.
      }
    },
  };
}
