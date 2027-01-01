import { describe, expect, it } from 'vitest';

import { site } from '@/data/site';
import { LEAD_GUIDE_COPY, leadGuide } from '@/server/email/templates/lead-guide';

const URL_ = 'https://lejliczijad.com/api/guide/download?token=abc.def';

describe('leadGuide', () => {
  const email = leadGuide(URL_);

  it('has a fixed subject and no Reply-To, so replies reach the support inbox', () => {
    expect(email.subject).toBe(LEAD_GUIDE_COPY.subject);
    expect(email.subject.length).toBeLessThanOrEqual(78);
    expect(email.replyTo).toBeUndefined();
  });

  it('carries the link and the expiry in both parts', () => {
    expect(email.html).toContain(`href="${URL_}"`);
    expect(email.text).toContain(URL_);
    expect(LEAD_GUIDE_COPY.expiry).toContain('7 days');
    for (const part of [email.html, email.text]) expect(part).toContain(LEAD_GUIDE_COPY.expiry);
  });

  it('escapes the link', () => {
    expect(leadGuide('https://x.test/?a="><script>').html).not.toContain('<script>');
  });

  it('has no scripts, remote resources or other links', () => {
    expect(email.html).not.toMatch(/<(script|img|link|style)\b|src=/iu);
    const hrefs = [...email.html.matchAll(/href="([^"]+)"/gu)].map((match) => match[1]);
    expect(new Set(hrefs)).toEqual(new Set([URL_, site.url]));
  });
});
