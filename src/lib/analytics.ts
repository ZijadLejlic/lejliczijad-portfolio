// Event tracking (P1.ANL.03, prd.md §6.10). One typed place for every Umami event, so a name or a
// property cannot drift between the page that sends it and the dashboard that reads it.
//
// `track()` is a no-op wherever the Umami tracker is not loaded (previews, dev, Do Not Track), so
// callers never check the environment. Events carry no personal data: no names, emails, messages or
// free text, only fixed labels and ids that are already public (a project slug, a YouTube id).

/** Where a "Book a call" button sits; one label per placement, so the dashboard shows which works. */
export type CtaLocation =
  | 'header'
  | 'menu'
  | 'hero'
  | 'footer'
  | 'meet-me'
  | '404'
  | 'final-cta'
  | 'estimate'
  | 'about'
  | 'case-study'
  | 'case-study-brief';

/** Every event and the properties it must carry (`Record<never, never>` = none). */
export interface AnalyticsEvents {
  cta_book_call_click: { location: CtaLocation };
  /** Cal.com booking page opened from a call type card on /contact. */
  cal_booking_opened: { call: 'intro' | 'consultation' };
  contact_submit_success: Record<never, never>;
  estimate_started: Record<never, never>;
  /** A calculator step opened with Continue; the step is a fixed label, never an answer. */
  estimate_step: { step: 'type' | 'scope' | 'features' | 'timeline' | 'result' };
  estimate_completed: Record<never, never>;
  estimate_email_sent: Record<never, never>;
  lead_magnet_submit: Record<never, never>;
  resume_download: Record<never, never>;
  video_play: { id: string };
  outbound_live_project: { slug: string };
  meet_me_open: Record<never, never>;
}

export type EventName = keyof AnalyticsEvents;

/** Arguments after the event name: required when the event has properties, otherwise none. */
export type TrackArgs<E extends EventName> = keyof AnalyticsEvents[E] extends never
  ? [props?: undefined]
  : [props: AnalyticsEvents[E]];

const EVENT_NAMES: ReadonlySet<string> = new Set<EventName>([
  'cta_book_call_click',
  'cal_booking_opened',
  'contact_submit_success',
  'estimate_started',
  'estimate_step',
  'estimate_completed',
  'estimate_email_sent',
  'lead_magnet_submit',
  'resume_download',
  'video_play',
  'outbound_live_project',
  'meet_me_open',
]);

export function isEventName(value: string): value is EventName {
  return EVENT_NAMES.has(value);
}

/** The slice of the Umami tracker this site uses. */
interface UmamiTracker {
  track: (event: string, data?: Record<string, string | number | boolean>) => unknown;
}

declare global {
  interface Window {
    umami?: UmamiTracker;
  }
}

type EventProps = Record<string, string | number | boolean>;

/** Sends an event whose properties were not type-checked (they come from markup). Never throws. */
export function sendEvent(event: EventName, props?: EventProps): void {
  if (typeof window === 'undefined') return;
  try {
    window.umami?.track(event, props);
  } catch {
    // A tracker that is blocked or half loaded is not an error worth surfacing.
  }
}

/** Sends one event. A no-op without the tracker, and it never throws: analytics must not break the page. */
export function track<E extends EventName>(event: E, ...args: TrackArgs<E>): void {
  sendEvent(event, args[0] as EventProps | undefined);
}

/** Attribute that marks an element whose click is an event. */
export const TRACK_ATTR = 'data-track';
const TRACK_PROP_PREFIX = 'data-track-';

/**
 * Attributes for a clickable element, e.g. `<Button {...trackAttributes('cta_book_call_click',
 * { location: 'hero' })}>`. The click listener (analytics-controller.ts) reads them back.
 */
export function trackAttributes<E extends EventName>(
  event: E,
  ...args: TrackArgs<E>
): Record<string, string> {
  const attributes: Record<string, string> = { [TRACK_ATTR]: event };
  const props = args[0] as Record<string, string | number | boolean> | undefined;
  for (const [key, value] of Object.entries(props ?? {})) {
    attributes[`${TRACK_PROP_PREFIX}${key}`] = String(value);
  }
  return attributes;
}

/** The event an element declares, with its properties, or `null` for anything that is not tracked. */
export function readTrackAttributes(
  element: Pick<Element, 'getAttribute' | 'getAttributeNames'>,
): { event: EventName; props: Record<string, string> | undefined } | null {
  const event = element.getAttribute(TRACK_ATTR);
  if (event === null || !isEventName(event)) return null;
  const props: Record<string, string> = {};
  for (const name of element.getAttributeNames()) {
    if (!name.startsWith(TRACK_PROP_PREFIX)) continue;
    props[name.slice(TRACK_PROP_PREFIX.length)] = element.getAttribute(name) ?? '';
  }
  return { event, props: Object.keys(props).length > 0 ? props : undefined };
}
