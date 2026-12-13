import { describe, expect, it } from 'vitest';

import { site } from '@/data/site';
import {
  AUTOREPLY_COPY,
  AUTOREPLY_LINKS,
  contactAutoreply,
} from '@/server/email/templates/contact-autoreply';
import { EMAIL_COLOR } from '@/server/email/templates/brand';

const BANNED = ['cutting-edge', 'world-class', 'seamless', 'revolutionary', 'passionate about'];

describe('contactAutoreply', () => {
  const email = contactAutoreply();

  it('has a fixed subject with no visitor input and no line breaks', () => {
    expect(email.subject).toBe(AUTOREPLY_COPY.subject);
    expect(email.subject).not.toMatch(/[\r\n]/u);
    expect(email.subject.length).toBeLessThanOrEqual(78);
  });

  it('has no Reply-To, so replies reach the support inbox in From', () => {
    expect(email.replyTo).toBeUndefined();
  });

  it('links to the intro call on Cal.com and to the work page', () => {
    expect(AUTOREPLY_LINKS.call).toBe(site.cal.intro);
    expect(AUTOREPLY_LINKS.work).toBe('https://lejliczijad.com/work');
    for (const href of Object.values(AUTOREPLY_LINKS)) {
      expect(href).toMatch(/^https:\/\//u);
      expect(email.html).toContain(`href="${href}"`);
      expect(email.text).toContain(href);
    }
  });

  it('carries the same copy in the HTML and the text part', () => {
    for (const line of [AUTOREPLY_COPY.heading, AUTOREPLY_COPY.intro, AUTOREPLY_COPY.notYou]) {
      expect(email.text).toContain(line);
      expect(email.html).toContain(line);
    }
  });

  it('is a branded, standalone HTML document without remote resources or scripts', () => {
    expect(email.html.startsWith('<!doctype html>')).toBe(true);
    expect(email.html).toContain('<html lang="en">');
    expect(email.html).toContain(`background:${EMAIL_COLOR.headerBg}`);
    expect(email.html).not.toMatch(/<(script|img|link|style)\b/iu);
    expect(email.html).not.toMatch(/src=/iu);
    // Every link is one of the known, absolute ones (no tracking redirects).
    const hrefs = [...email.html.matchAll(/href="([^"]+)"/gu)].map((match) => match[1]);
    expect(new Set(hrefs)).toEqual(new Set([...Object.values(AUTOREPLY_LINKS), site.url]));
  });

  it('avoids banned buzzwords and placeholders', () => {
    const all = `${email.subject}\n${email.text}`.toLowerCase();
    for (const word of BANNED) expect(all).not.toContain(word);
    expect(all).not.toContain('todo');
  });

  it('is the same for every call, since it takes no input', () => {
    expect(contactAutoreply()).toEqual(email);
  });
});
