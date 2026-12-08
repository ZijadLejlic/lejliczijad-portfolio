// security.txt body (P1.SEO.08, RFC 9116). Pure so the fields are unit-testable; the route in
// src/pages/.well-known/security.txt.ts supplies the build time and the site facts.

export interface SecurityTxtInput {
  /** Origin without a trailing slash, e.g. `https://lejliczijad.com`. */
  siteUrl: string;
  /** Mailbox that receives vulnerability reports. */
  email: string;
  /** Build time; the expiry is counted from it, so every deploy renews the file. */
  now: Date;
}

/** Private vulnerability reporting is enabled on the public repo (P1.ENV.20). */
export const SECURITY_ADVISORY_URL =
  'https://github.com/ZijadLejlic/lejliczijad-portfolio/security/advisories/new';

/** RFC 9116 asks for an expiry less than a year ahead; 364 days stays inside that with margin. */
export const SECURITY_TXT_VALID_DAYS = 364;

export const SECURITY_TXT_PATH = '/.well-known/security.txt';

const DAY_MS = 86_400_000;

export function buildSecurityTxt({ siteUrl, email, now }: SecurityTxtInput): string {
  const expires = new Date(now.getTime() + SECURITY_TXT_VALID_DAYS * DAY_MS);
  return [
    `Contact: mailto:${email}`,
    `Contact: ${SECURITY_ADVISORY_URL}`,
    // RFC 9116 wants ISO 8601 in UTC; drop the milliseconds.
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, 'Z')}`,
    'Preferred-Languages: en',
    `Canonical: ${siteUrl}${SECURITY_TXT_PATH}`,
    '',
  ].join('\n');
}
