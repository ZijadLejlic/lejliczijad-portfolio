import { describe, expect, it } from 'vitest';

import { escapeHtml, escapeMultiline, headerText, safeReplyTo } from '@/server/email/escape';
import { contactNotify } from '@/server/email/templates/contact-notify';
import { contactSchema, type ContactData } from '@/server/schemas/contact';

const receivedAt = new Date('2027-01-15T09:30:00Z');

function data(overrides: Partial<Record<string, unknown>> = {}): ContactData {
  return contactSchema.parse({
    name: 'Ana Müller',
    email: 'ana@example.com',
    company: 'Clinic GmbH',
    projectType: 'web-app',
    budget: '10-25k',
    timeline: '1-3-months',
    message: 'We need a booking system for three clinics.\nCan we talk next week?',
    consent: true,
    website: '',
    elapsedMs: 12_000,
    turnstileToken: 'token',
    ...overrides,
  });
}

describe('escapeHtml', () => {
  it('escapes every HTML-significant character', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;',
    );
  });

  it('keeps line breaks as <br> after escaping', () => {
    expect(escapeMultiline('a<b\nc')).toBe('a&lt;b<br>\nc');
  });
});

describe('headerText', () => {
  it('turns CR, LF and other controls into spaces', () => {
    expect(headerText('Ana\r\nBcc: evil@example.com')).toBe('Ana Bcc: evil@example.com');
    expect(headerText('A\u0000B\u2028C\u202ED')).toBe('A B C D');
  });

  it('cuts long text to 60 characters without splitting an emoji', () => {
    const cut = headerText(`${'a'.repeat(58)}😀😀😀`);
    expect(Array.from(cut)).toHaveLength(60);
    expect(cut).toBe(`${'a'.repeat(58)}\u{1F600}…`);
  });
});

describe('safeReplyTo', () => {
  it('accepts one plain address', () => {
    expect(safeReplyTo('ana@example.com')).toBe('ana@example.com');
  });

  it.each([
    'ana@example.com\r\nBcc: evil@example.com',
    'ana@example.com, evil@example.com',
    'ana@example.com;evil@example.com',
    'Ana <ana@example.com>',
    '"ana"@example.com',
    'not-an-email',
    'аna@example.com', // Cyrillic "а"
    '',
  ])('rejects %j', (value) => {
    expect(safeReplyTo(value)).toBeUndefined();
  });
});

describe('contactNotify', () => {
  it('shows a <script> in the message as text, never as markup', () => {
    const email = contactNotify(
      data({ message: 'Hello <script>alert("x")</script> & <img src=x onerror=alert(1)>' }),
      { receivedAt },
    );
    expect(email.html).not.toContain('<script');
    expect(email.html).not.toContain('<img');
    expect(email.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(email.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    // The plain-text part carries the message as typed.
    expect(email.text).toContain('<script>alert("x")</script>');
  });

  it('escapes every visitor field in the HTML', () => {
    const email = contactNotify(data({ name: '<b>Ana</b>', company: '"Evil" & <i>Co</i>' }), {
      receivedAt,
    });
    expect(email.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
    expect(email.html).toContain('&quot;Evil&quot; &amp; &lt;i&gt;Co&lt;/i&gt;');
    expect(email.html).not.toMatch(/<(b|i)>/u);
  });

  it('uses only the validated email as Reply-To', () => {
    const email = contactNotify(data(), { receivedAt });
    expect(email.replyTo).toBe('ana@example.com');
    expect(Object.keys(email).sort()).toEqual(['html', 'replyTo', 'subject', 'text']);
  });

  it('puts only the sanitized name in the subject', () => {
    const email = contactNotify(data({ name: 'A'.repeat(100) }), { receivedAt });
    expect(email.subject).toBe(`New project inquiry from ${'A'.repeat(59)}…`);
    expect(email.subject).not.toMatch(/[\r\n]/u);
  });

  it('renders labels, missing optional fields and the UTC time', () => {
    const email = contactNotify(data({ company: '', timeline: undefined }), { receivedAt });
    expect(email.text).toContain('Project type: Web app');
    expect(email.text).toContain('Budget: €10k–25k');
    expect(email.text).toContain('Company: Not given');
    expect(email.text).toContain('Timeline: Not given');
    expect(email.text).toContain('Received: 2027-01-15 09:30 UTC');
    expect(email.html).toContain('three clinics.<br>\nCan we talk');
  });

  it('builds no link from visitor input', () => {
    const email = contactNotify(data(), { receivedAt });
    expect(email.html).not.toContain('href=');
  });
});
