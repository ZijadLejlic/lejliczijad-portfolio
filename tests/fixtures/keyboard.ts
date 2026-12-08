// Tab keys for keyboard specs. WebKit, like Safari, tabs only to form fields and buttons unless
// Option is held, so the WebKit project presses Alt+Tab to reach links. On macOS and Linux
// (CI runs ubuntu) Playwright's WebKit honours that. Playwright's Windows WebKit build does not:
// no modifier makes Tab stop on a link there, so a spec that tabs to a link cannot run on it.

export const tabKey = (browserName: string): string =>
  browserName === 'webkit' ? 'Alt+Tab' : 'Tab';

export const shiftTabKey = (browserName: string): string =>
  browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';

/** False only where the browser's Tab key can never reach a link (WebKit on Windows). */
export const tabReachesLinks = (browserName: string): boolean =>
  !(browserName === 'webkit' && process.platform === 'win32');

export const NO_TAB_TO_LINKS =
  "Playwright's Windows WebKit never tabs to links; covered by WebKit on macOS and Linux (CI)";
