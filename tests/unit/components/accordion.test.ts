import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';

import { requireSummary, validateItemId } from '@/components/ui/accordion';
import Accordion from '@/components/ui/Accordion.astro';
import AccordionItem from '@/components/ui/AccordionItem.astro';

describe('accordion helpers', () => {
  it('trims the summary and rejects an empty one', () => {
    expect(requireSummary('  Why?  ')).toBe('Why?');
    expect(() => requireSummary('')).toThrow(/summary/);
    expect(() => requireSummary('   ')).toThrow(/summary/);
    expect(() => requireSummary(undefined)).toThrow(/summary/);
  });

  it('accepts anchor ids that start with a letter only', () => {
    expect(validateItemId(undefined)).toBeUndefined();
    expect(validateItemId('faq-timeline_1')).toBe('faq-timeline_1');
    expect(() => validateItemId('1abc')).toThrow(/start with a letter/);
    expect(() => validateItemId('a b')).toThrow(/start with a letter/);
  });
});

describe('AccordionItem', () => {
  it('renders a native details with a summary control and no script', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(AccordionItem, {
      props: { summary: 'How long?', name: 'faq', id: 'faq-how-long' },
      slots: { default: '<p>Weeks.</p>' },
    });

    expect(html).toMatch(/<details[^>]*class="[^"]*accordion__item/);
    expect(html).toContain('name="faq"');
    expect(html).toContain('id="faq-how-long"');
    expect(html).toMatch(/<summary[^>]*class="accordion__summary/);
    expect(html).toContain('How long?');
    expect(html).toContain('<p>Weeks.</p>');
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    expect(html).not.toContain('<script');
  });

  it('opens when asked and escapes the summary text', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(AccordionItem, {
      props: { summary: '<img src=x onerror=alert(1)>', open: true },
    });

    expect(html).toMatch(/<details[^>]*\sopen/);
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img');
  });

  it('fails the build without a summary', async () => {
    const container = await AstroContainer.create();
    await expect(
      container.renderToString(AccordionItem, { props: { summary: '' } }),
    ).rejects.toThrow(/summary/);
  });
});

describe('Accordion', () => {
  it('wraps its items and forwards attributes', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Accordion, {
      props: { 'data-x': '1' },
      slots: { default: '<i>kid</i>' },
    });
    expect(html).toMatch(/<div[^>]*class="accordion"/);
    expect(html).toContain('data-x="1"');
    expect(html).toContain('<i>kid</i>');
  });
});
