// Pure rules of the Turnstile widget in the contact form (P1.CONT.04, tech.md §6.3): script URL,
// site key checks and the render options. No DOM here, so all of it is unit-tested in Node; loading
// lives in turnstile-loader.ts and the widget lifecycle in turnstile-widget.ts.
import { CONTACT_TURNSTILE_ACTION } from '@/server/schemas/contact';

/** Must stay the exact URL Cloudflare serves: proxying or caching api.js breaks Turnstile. */
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

/** Global function api.js calls once it has run (`onload` query parameter, explicit rendering). */
export const TURNSTILE_ONLOAD = 'onTurnstileLoad';

export const TURNSTILE_SCRIPT_URL = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit&onload=${TURNSTILE_ONLOAD}`;

/** Past this the script counts as blocked (an ad blocker, a dead network) and the form says so. */
export const TURNSTILE_LOAD_TIMEOUT_MS = 15_000;

/**
 * The script starts loading when the form is this close to the viewport (or gets focus). Managed
 * mode usually passes within a second or two, well before the fields are filled, and a visit that
 * never comes near the form never contacts Cloudflare's challenge host: on /contact at 1280 × 800
 * the form starts about 1290 px down, so it loads only once the visitor scrolls towards it.
 */
export const TURNSTILE_PRELOAD_MARGIN = '200px 0px';

/**
 * Name of the hidden input the widget adds inside its container (the default `response-field`).
 * The container sits inside the form, so the controller reads the token with FormData.
 */
export const TURNSTILE_RESPONSE_FIELD = 'cf-turnstile-response';

/** Cloudflare's published testing site keys: `1x…AA` passes, `2x…AB` fails, `3x…FF` interactive. */
const TEST_SITE_KEY = /^[123]x0{20}[A-Z]{2}$/;
const SITE_KEY = /^[0-3]x[A-Za-z0-9_-]{10,}$/;

export function isTestSiteKey(key: string): boolean {
  return TEST_SITE_KEY.test(key);
}

/**
 * Returns the site key the form renders with, or fails the build: a missing or malformed key would
 * ship a form that can never be sent, and a testing key in production would let every bot through
 * the widget while the real secret rejects every token.
 */
export function checkSiteKey(key: string | undefined, production: boolean): string {
  const value = key?.trim() ?? '';
  if (!SITE_KEY.test(value)) {
    throw new Error(
      'PUBLIC_TURNSTILE_SITE_KEY is missing or malformed (expected a Turnstile site key).',
    );
  }
  if (production && isTestSiteKey(value)) {
    throw new Error(
      'PUBLIC_TURNSTILE_SITE_KEY is a Turnstile testing key; production needs the real site key.',
    );
  }
  return value;
}

/** The part of window.turnstile the form uses (Cloudflare client-side rendering API). */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileOptions): string | null | undefined;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

export interface TurnstileOptions {
  sitekey: string;
  action: string;
  theme: 'dark';
  size: 'flexible';
  'response-field-name': string;
  'refresh-expired': 'auto';
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': (code: string) => void;
}

export interface WidgetHandlers {
  onToken: (token: string) => void;
  onExpired: () => void;
  onError: (code: string) => void;
}

/**
 * Render options: Managed mode is the widget's dashboard setting, not an option. Dark theme to
 * match the site; `flexible` fills the form column (65 px tall, the slot reserves that). Expired
 * tokens (300 s) refresh on their own; retries stay on Cloudflare's default (`auto`).
 */
export function widgetOptions(
  sitekey: string,
  handlers: WidgetHandlers,
  action: string = CONTACT_TURNSTILE_ACTION,
): TurnstileOptions {
  return {
    sitekey,
    action,
    theme: 'dark',
    size: 'flexible',
    'response-field-name': TURNSTILE_RESPONSE_FIELD,
    'refresh-expired': 'auto',
    callback: handlers.onToken,
    'expired-callback': handlers.onExpired,
    'error-callback': handlers.onError,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** True when a value has the methods the form calls; api.js defines window.turnstile. */
export function isTurnstileApi(value: unknown): value is TurnstileApi {
  return (
    isRecord(value) &&
    typeof value['render'] === 'function' &&
    typeof value['reset'] === 'function' &&
    typeof value['remove'] === 'function'
  );
}
