import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { faqSchema } from '@/content/schemas/faq';
import {
  FAQ_BREADCRUMBS,
  FAQ_GROUP_ORDER,
  FAQ_META,
  FAQ_PATH,
  assertFaqPage,
  faqGraph,
  faqItemIdForHash,
  orderFaqGroups,
  type FaqGroup,
} from '@/layouts/faq';

const FAQ_DIR = resolve(import.meta.dirname, '../../../src/content/faq');
const files = readdirSync(FAQ_DIR).filter((name) => name.endsWith('.json'));

const groups: FaqGroup[] = files.map((name) => {
  const data = faqSchema().parse(JSON.parse(readFileSync(resolve(FAQ_DIR, name), 'utf8')));
  return { id: name.replace(/\.json$/, ''), group: data.group, items: data.items };
});

const item = (id: string) => ({ id, q: `Question ${id}?`, a: `Answer ${id}.` });
const group = (id: string, ids: string[]): FaqGroup => ({
  id,
  group: id,
  items: ids.map(item),
});

describe('faq content', () => {
  it('parses against the faq schema and fills every group on the page', () => {
    expect([...files].sort()).toEqual(FAQ_GROUP_ORDER.map((id) => `${id}.json`).sort());
  });

  it('has 25–35 questions with unique anchors', () => {
    expect(() => assertFaqPage(orderFaqGroups(groups))).not.toThrow();
  });

  it('has no placeholders, buzzwords or invented prices', () => {
    const text = groups
      .flatMap((entry) => entry.items.flatMap((entry2) => [entry2.q, entry2.a]))
      .join('\n');
    expect(text).not.toMatch(/TODO/);
    expect(text).not.toMatch(
      /cutting-edge|world-class|seamless|revolutionary|synergy|best-in-class|rockstar|ninja|passionate about/i,
    );
    // The only public amounts are the approved starting prices (ADR-033, P5.UP.27).
    expect(text.match(/€\s?[\d,]*\d/g)).toEqual(['€3,000', '€1,250', '€100']);
    expect(text).not.toMatch(/\d\s?(?:EUR|USD)|\$\s?\d/);
  });

  it('writes plain text only, because the FAQPage answers are plain text', () => {
    for (const entry of groups.flatMap((entry2) => entry2.items)) {
      expect(entry.a).not.toMatch(/[<>]/);
      expect(entry.q.endsWith('?')).toBe(true);
    }
  });
});

describe('faq page rules', () => {
  it('orders the groups as in FAQ_GROUP_ORDER', () => {
    const shuffled = [...groups].reverse();
    expect(orderFaqGroups(shuffled).map((entry) => entry.id)).toEqual([...FAQ_GROUP_ORDER]);
  });

  it('fails on a group that is not in the order or has no file', () => {
    expect(() => orderFaqGroups([...groups, group('extra', ['a-one'])])).toThrow(/FAQ_GROUP_ORDER/);
    expect(() => orderFaqGroups(groups.slice(1))).toThrow(/no file/);
  });

  it('fails on the wrong number of questions and on repeated anchors', () => {
    expect(() => assertFaqPage([group('one', ['a-one', 'a-two'])])).toThrow(/needs 25–35/);
    const many = (prefix: string) => Array.from({ length: 13 }, (_, i) => `${prefix}-${i}`);
    expect(() => assertFaqPage([group('one', many('q')), group('two', many('q'))])).toThrow(
      /more than once/,
    );
    expect(() => assertFaqPage([group('q-1', many('q')), group('two', many('r'))])).toThrow(
      /"q-1"/,
    );
  });

  it('finds the question a hash points at', () => {
    expect(faqItemIdForHash('#payment-methods', groups)).toBe('payment-methods');
    expect(faqItemIdForHash('payment-methods', groups)).toBe('payment-methods');
    expect(faqItemIdForHash('#pricing-payment', groups)).toBeNull();
    expect(faqItemIdForHash('#%E0%A4%A', groups)).toBeNull();
    expect(faqItemIdForHash('', groups)).toBeNull();
  });

  it('keeps the meta inside the limits and the path canonical', () => {
    expect(FAQ_META.title.length).toBeLessThanOrEqual(60);
    expect(FAQ_META.description.length).toBeGreaterThanOrEqual(140);
    expect(FAQ_PATH).toBe('/faq');
    expect(FAQ_BREADCRUMBS).toEqual([{ name: 'FAQ', path: '/faq' }]);
  });

  it('puts every visible question into one FAQPage that is the main entity', () => {
    const ordered = orderFaqGroups(groups);
    const graph = faqGraph(ordered)['@graph'];
    const faq = graph.find((node) => node['@type'] === 'FAQPage');
    const page = graph.find((node) => node['@type'] === 'WebPage');
    const questions = ordered.flatMap((entry) => entry.items);
    expect(faq?.['@id']).toBe('https://lejliczijad.com/faq#faq');
    expect(page?.mainEntity).toEqual({ '@id': 'https://lejliczijad.com/faq#faq' });
    const entities = faq?.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(entities.map((entry) => entry.name)).toEqual(questions.map((entry) => entry.q));
    expect(entities.map((entry) => entry.acceptedAnswer.text)).toEqual(
      questions.map((entry) => entry.a),
    );
  });
});
