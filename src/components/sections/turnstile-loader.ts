// Loads Cloudflare's Turnstile script once per window (P1.CONT.04, tech.md §6.3). Explicit
// rendering: api.js calls the global `onload` function when it has run, and the widget is then
// rendered by turnstile-widget.ts. A failed load (network error, blocker, timeout) rejects and
// forgets the attempt, so a later page can try again.
import {
  TURNSTILE_LOAD_TIMEOUT_MS,
  TURNSTILE_ONLOAD,
  TURNSTILE_SCRIPT_URL,
  isTurnstileApi,
  type TurnstileApi,
} from './turnstile';

type TurnstileWindow = Window & Record<string, unknown>;

const pending = new WeakMap<Window, Promise<TurnstileApi>>();

export function loadTurnstile(doc: Document = document): Promise<TurnstileApi> {
  const win = doc.defaultView as TurnstileWindow | null;
  if (!win) return Promise.reject(new Error('Turnstile needs a window.'));

  const ready = win['turnstile'];
  if (isTurnstileApi(ready)) return Promise.resolve(ready);

  const existing = pending.get(win);
  if (existing) return existing;

  const attempt = new Promise<TurnstileApi>((resolve, reject) => {
    const script = doc.createElement('script');

    const settle = (error?: Error): void => {
      clearTimeout(timer);
      script.removeEventListener('error', onError);
      Reflect.deleteProperty(win, TURNSTILE_ONLOAD);
      const api = win['turnstile'];
      if (!error && isTurnstileApi(api)) {
        resolve(api);
        return;
      }
      pending.delete(win);
      script.remove();
      reject(error ?? new Error('Turnstile loaded without its API.'));
    };
    const onError = (): void => settle(new Error('Turnstile script failed to load.'));

    // Declared after settle, which only runs once the script is in the page, after this line.
    const timer = setTimeout(
      () => settle(new Error('Turnstile script timed out.')),
      TURNSTILE_LOAD_TIMEOUT_MS,
    );
    win[TURNSTILE_ONLOAD] = () => settle();
    script.addEventListener('error', onError);
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    doc.head.append(script);
  });

  pending.set(win, attempt);
  return attempt;
}
