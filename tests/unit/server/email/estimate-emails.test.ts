import { describe, expect, it } from 'vitest';

import type { EstimateInput } from '@/data/pricing';
import { site } from '@/data/site';
import {
  ESTIMATE_CALL_URL,
  ESTIMATE_CLIENT_COPY,
  estimateClient,
} from '@/server/email/templates/estimate-client';
import { estimateNotify } from '@/server/email/templates/estimate-notify';

const ANSWERS: EstimateInput = { type: 'promo-video', videos: 3, fastTrack: true };
const RANGE = {
  kind: 'range',
  priceLow: 4500,
  priceHigh: 7000,
  weeksLow: 4,
  weeksHigh: 7,
} as const;
const SCOPE = { kind: 'scope', priceFrom: 9999 } as const;

describe('estimate-client', () => {
  const mail = estimateClient(ANSWERS, RANGE);

  it('has a fixed subject and no Reply-To, so replies reach the support inbox', () => {
    expect(mail.subject).toBe(ESTIMATE_CLIENT_COPY.subject);
    expect(mail.subject.length).toBeLessThanOrEqual(78);
    expect(mail.replyTo).toBeUndefined();
  });

  it('carries the range, the choices and the disclaimer in both parts', () => {
    const expected = [
      '€4,500 – €7,000',
      '4–7 weeks',
      'Promo video',
      '3 videos',
      'Fast-track timeline',
      ESTIMATE_CLIENT_COPY.disclaimer,
    ];
    for (const part of [mail.html, mail.text]) {
      for (const text of expected) expect(part).toContain(text);
    }
  });

  it('shows a starting price for a project that needs scoping', () => {
    expect(estimateClient(ANSWERS, SCOPE).text).toContain('From €9,999\nLet’s scope it together.');
  });

  it('has no scripts, remote resources or other links', () => {
    expect(mail.html).not.toMatch(/<(script|img|link|style)\b|src=/iu);
    const hrefs = [...mail.html.matchAll(/href="([^"]+)"/gu)].map((match) => match[1]);
    expect(new Set(hrefs)).toEqual(new Set([ESTIMATE_CALL_URL, site.url]));
  });
});

describe('estimate-notify', () => {
  const receivedAt = new Date('2027-01-10T12:34:56Z');
  const notify = (name: string, email = 'ada@example.com') =>
    estimateNotify({ name, email, answers: ANSWERS }, RANGE, { receivedAt });

  it('names the visitor, the estimate, the choices and the time', () => {
    const mail = notify('Ada Lovelace');
    expect(mail.subject).toBe('New estimate request from Ada Lovelace');
    expect(mail.replyTo).toBe('ada@example.com');
    for (const line of [
      'Email: ada@example.com',
      'Estimate: €4,500 – €7,000',
      'Timeline: 4–7 weeks',
      'Received: 2027-01-10 12:34 UTC',
      '- 3 videos',
    ]) {
      expect(mail.text).toContain(line);
    }
  });

  it('shows no weeks for a project that needs scoping', () => {
    const data = { name: 'Ada', email: 'ada@example.com', answers: ANSWERS };
    const mail = estimateNotify(data, SCOPE, { receivedAt });
    expect(mail.text).toContain('Estimate: From €9,999');
    expect(mail.text).not.toContain('Timeline:');
  });

  it('escapes HTML and keeps line breaks out of the subject', () => {
    const mail = notify('<img src=x>\r\nBcc: a@b.co');
    expect(mail.html).not.toContain('<img');
    expect(mail.subject).not.toMatch(/[\r\n]/u);
  });

  it('leaves Reply-To out for a value that is not one plain address', () => {
    expect(notify('Ada', 'a@x.com,b@x.com').replyTo).toBeUndefined();
  });
});
