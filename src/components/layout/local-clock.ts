// Client script for the live local clock (Footer, P1.LAY.06; Hero, P1.HOME.02) and the footer's
// copyright year. The server renders every clock hidden and the build year, so without JS nothing
// shows a stale time. One timer for the whole document, aimed at the next full minute; the page is
// replaced on every navigation, so each tick looks the elements up again instead of holding
// references. Importing it from several components is fine: a module script runs once.
import { site } from '@/data/site';

import { msUntilNextMinute, readClock } from './footer';

const CLOCK = '[data-local-clock]';
const TIME = '[data-local-time]';
const ZONE = '[data-local-zone]';
const YEAR = '[data-footer-year]';

let timer: ReturnType<typeof setTimeout> | undefined;

function update(): void {
  const now = new Date();
  for (const year of document.querySelectorAll<HTMLElement>(YEAR)) {
    year.textContent = String(now.getFullYear());
  }
  let reading;
  try {
    reading = readClock(now, site.timezone);
  } catch {
    // A browser without `longOffset` support: the clock stays hidden rather than showing a wrong time.
    return;
  }
  const { time, zone } = reading;
  for (const clock of document.querySelectorAll<HTMLElement>(CLOCK)) {
    const timeEl = clock.querySelector<HTMLElement>(TIME);
    const zoneEl = clock.querySelector<HTMLElement>(ZONE);
    if (!timeEl || !zoneEl) continue;
    timeEl.textContent = time;
    timeEl.setAttribute('datetime', time);
    zoneEl.textContent = zone;
    clock.hidden = false;
  }
}

function schedule(): void {
  clearTimeout(timer);
  if (document.hidden) return;
  // The small extra keeps the tick safely on the far side of the minute boundary.
  timer = setTimeout(
    () => {
      update();
      schedule();
    },
    msUntilNextMinute(new Date()) + 50,
  );
}

function refresh(): void {
  update();
  schedule();
}

document.addEventListener('astro:page-load', refresh);
document.addEventListener('visibilitychange', refresh);
refresh();
