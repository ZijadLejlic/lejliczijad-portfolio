import { describe, expect, it } from 'vitest';

import { leadNotify } from '@/server/email/templates/lead-notify';

const receivedAt = new Date('2027-01-10T12:34:56Z');

describe('lead-notify', () => {
  it('names the visitor, the address and the time', () => {
    const mail = leadNotify({ name: 'Ada Lovelace', email: 'ada@example.com' }, { receivedAt });
    expect(mail.subject).toBe('New guide request from Ada Lovelace');
    expect(mail.text).toContain('Email: ada@example.com');
    expect(mail.text).toContain('Received: 2027-01-10 12:34 UTC');
    expect(mail.replyTo).toBe('ada@example.com');
  });

  it('escapes HTML and keeps line breaks out of the subject', () => {
    const mail = leadNotify(
      { name: '<img src=x>\r\nBcc: a@b.co', email: 'ada@example.com' },
      { receivedAt },
    );
    expect(mail.html).not.toContain('<img');
    expect(mail.subject).not.toMatch(/[\r\n]/u);
  });

  it('leaves Reply-To out for a value that is not one plain address', () => {
    const mail = leadNotify({ name: 'Ada', email: 'a@x.com,b@x.com' }, { receivedAt });
    expect(mail.replyTo).toBeUndefined();
  });
});
