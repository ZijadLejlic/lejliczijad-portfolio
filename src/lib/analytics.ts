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
  /** A link to a case study was clicked, wherever it sits (P5.UP.21). */
  project_open: { slug: string };
  /** A client quote scrolled into view; once per page view (P5.UP.21). */
  testimonial_view: { page: 'home' | 'case-study' };
  /** The booking calendar was opened, from any "Book a call" button or call type card. */
  cal_booking_opened: { call: 'intro' | 'consultation' };
  contact_submit_success: Record<never, never>;
  estimate_started: Record<never, never>;
  /** A calculator step opened with Continue; the step is a fixed label, never an answer. */
  estimate_step: { step: 'type' | 'scope' | 'features' | 'timeline' | 'result' };
  estimate_completed: Record<never, never>;
  /** The result CTA leads to contact; it does not imply a booking. */
  estimate_contact_click: Record<never, never>;
  estimate_email_sent: Record<never, never>;
  lead_magnet_submit: Record<never, never>;
  resume_download: Record<never, never>;
  video_play: { id: string };
  /** A self-hosted video reached its end, not necessarily watched without seeking. */
  video_completed: { id: string };
  profile_link_click: { platform: 'github' | 'linkedin' };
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
  'project_open',
  'testimonial_view',
  'cal_booking_opened',
  'contact_submit_success',
  'estimate_started',
  'estimate_step',
  'estimate_completed',
  'estimate_contact_click',
  'estimate_email_sent',
  'lead_magnet_submit',
  'resume_download',
  'video_play',
  'video_completed',
  'profile_link_click',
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

/**
 * The project a link leads to, or `null` when it is not a case study. Links to the page the visitor
 * is already on (anchors) do not count. Reading the address covers every place a project is linked.
 */
export function projectSlugFromLink(href: string, pageUrl: string): string | null {
  try {
    const page = new URL(pageUrl);
    const url = new URL(href, page);
    if (url.origin !== page.origin) return null;
    const caseStudy = /^(?:\/bs)?\/work\/([a-z0-9-]+)\/?$/;
    const slug = caseStudy.exec(url.pathname)?.[1] ?? null;
    return slug === caseStudy.exec(page.pathname)?.[1] ? null : slug;
  } catch {
    return null;
  }
}

/** Only the owner's configured public profiles count, not arbitrary outbound links. */
export function profilePlatformFromLink(
  href: string,
  profiles: { github?: string; linkedin?: string },
): 'github' | 'linkedin' | null {
  for (const platform of ['github', 'linkedin'] as const) {
    const profile = profiles[platform];
    if (profile && href.replace(/\/$/, '') === profile.replace(/\/$/, '')) return platform;
  }
  return null;
}

/** One start and one end per public video id during this page view, even for repeated players. */
export function createVideoAnalytics(): { played(id: string): void; ended(id: string): void } {
  const started = new Set<string>();
  const completed = new Set<string>();
  return {
    played(id) {
      if (!id || started.has(id)) return;
      started.add(id);
      track('video_play', { id });
    },
    ended(id) {
      if (!started.has(id) || completed.has(id)) return;
      completed.add(id);
      track('video_completed', { id });
    },
  };
}

/** Attribute that marks an element whose first appearance on screen is an event. */
export const TRACK_VIEW_ATTR = 'data-track-view';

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

/** Dispatches delegated click events without sending hrefs or duplicating an explicitly marked link. */
export function trackClick(
  href: string | null,
  pageUrl: string,
  declared: ReturnType<typeof readTrackAttributes>,
  profiles: { github?: string; linkedin?: string },
): void {
  if (href !== null) {
    const slug = projectSlugFromLink(href, pageUrl);
    if (slug && declared?.event !== 'project_open') track('project_open', { slug });
    const platform = profilePlatformFromLink(href, profiles);
    if (platform && declared?.event !== 'profile_link_click') {
      track('profile_link_click', { platform });
    }
  }
  if (!declared) return;
  sendEvent(declared.event, declared.props);
  // Preserve the existing CTA event while giving the estimate funnel its own step.
  if (declared.event === 'cta_book_call_click' && declared.props?.['location'] === 'estimate') {
    track('estimate_contact_click');
  }
}
