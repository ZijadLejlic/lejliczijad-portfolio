// Brand values shared by the email templates (tech.md §10). Email clients ignore stylesheets and
// custom properties, so the colors are inlined. They mirror tokens.css: a dark header with the
// wordmark and a light body for readability.

export const EMAIL_COLOR = {
  headerBg: '#050507',
  headerText: '#F4F4F6',
  bodyBg: '#FFFFFF',
  pageBg: '#F4F4F6',
  text: '#13131A',
  muted: '#52525B',
  border: '#E4E4E7',
  /** Darker than --color-accent: #4D7CFF on white is 3.72:1, this is 6.52:1 (AA for body text). */
  link: '#2350D9',
} as const;

export const EMAIL_FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
