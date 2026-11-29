// Pure helpers for Footer (P1.LAY.06): the live clock reading and the social link list. Kept out
// of the component and the client script so the rules are unit-tested without a browser.
import type { SocialLinks } from '@/data/site';

export interface ClockReading {
  /** 24-hour `HH:MM` in the given zone. */
  time: string;
  /** `CET`, `CEST`, or `UTC±H` for any other offset. */
  zone: string;
}

/**
 * Short zone name from a UTC offset. Intl has no CET/CEST abbreviation in `en-US` (it says
 * "GMT+1"), and the site's zone (Europe/Sarajevo) is Central European, so +1 is winter time and
 * +2 is daylight saving time. Any other offset falls back to a plain UTC label.
 */
export function zoneLabel(offsetMinutes: number): string {
  if (offsetMinutes === 60) return 'CET';
  if (offsetMinutes === 120) return 'CEST';
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return `UTC${sign}${hours}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`;
}

/** Minutes east of UTC from an Intl `longOffset` value: `GMT`, `GMT+01:00`, `GMT-03:30`. */
export function parseLongOffset(value: string): number {
  const match = /^(?:GMT|UTC)(?:([+−-])(\d{1,2})(?::(\d{2}))?)?$/.exec(value);
  if (!match) throw new Error(`Unrecognized time zone offset "${value}".`);
  const [, sign, hours, minutes] = match;
  if (!sign) return 0;
  const total = Number(hours) * 60 + Number(minutes ?? 0);
  return sign === '+' ? total : -total;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'longOffset',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall-clock time and zone name at `date` in `timeZone`; follows daylight saving by itself. */
export function readClock(date: Date, timeZone: string): ClockReading {
  const parts = formatterFor(timeZone).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    time: `${pick('hour')}:${pick('minute')}`,
    zone: zoneLabel(parseLongOffset(pick('timeZoneName'))),
  };
}

/** Milliseconds until the next full minute, so the clock ticks when the minute changes. */
export function msUntilNextMinute(date: Date): number {
  return 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds());
}

export const SOCIAL_LABELS: Readonly<Record<keyof SocialLinks, string>> = {
  linkedin: 'LinkedIn',
  github: 'GitHub',
  youtube: 'YouTube',
  clutch: 'Clutch',
  google: 'Google',
};

const SOCIAL_ORDER = ['linkedin', 'github', 'youtube', 'clutch', 'google'] as const;

/** Profiles that exist, in a fixed order; profiles still missing from site.ts are left out. */
export function socialLinks(social: SocialLinks): { label: string; href: string }[] {
  return SOCIAL_ORDER.flatMap((key) => {
    const href = social[key];
    return href ? [{ label: SOCIAL_LABELS[key], href }] : [];
  });
}
