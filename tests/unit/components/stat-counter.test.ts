import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import StatCounter from '@/components/ui/StatCounter.astro';
import {
  STAT_COUNT_DURATION_MS,
  countedValue,
  easeOutQuart,
  formatStatNumber,
  statParts,
  validateStat,
} from '@/components/ui/stat-counter';

const base = { value: 42, label: 'projects shipped', source: 'content/intake/stats.md' };

describe('formatStatNumber', () => {
  it('uses US grouping and a fixed number of decimals', () => {
    expect(formatStatNumber(1250, 0)).toBe('1,250');
    expect(formatStatNumber(4.8, 1)).toBe('4.8');
    expect(formatStatNumber(5, 2)).toBe('5.00');
    expect(formatStatNumber(0, 0)).toBe('0');
  });
});

describe('validateStat', () => {
  it('applies defaults and trims text', () => {
    expect(validateStat({ ...base, label: '  projects  ', suffix: ' + ' })).toMatchObject({
      label: 'projects',
      suffix: '+',
      prefix: '',
      decimals: 0,
      approximate: false,
    });
  });

  it('rejects numbers that would mislead', () => {
    expect(() => validateStat({ ...base, value: Number.NaN })).toThrow(/value/);
    expect(() => validateStat({ ...base, value: Number.POSITIVE_INFINITY })).toThrow(/value/);
    expect(() => validateStat({ ...base, value: -1 })).toThrow(/value/);
  });

  it('requires a label and a source', () => {
    expect(() => validateStat({ ...base, label: '  ' })).toThrow(/label/);
    expect(() => validateStat({ ...base, source: '' })).toThrow(/source/);
  });

  it('limits decimals and affixes', () => {
    expect(() => validateStat({ ...base, decimals: 1.5 })).toThrow(/decimals/);
    expect(() => validateStat({ ...base, decimals: -1 })).toThrow(/decimals/);
    expect(() => validateStat({ ...base, decimals: 4 })).toThrow(/decimals/);
    expect(() => validateStat({ ...base, suffix: 'projects shipped' })).toThrow(/short symbols/);
    expect(() => validateStat({ ...base, prefix: 'a long prefix' })).toThrow(/short symbols/);
  });
});

describe('statParts', () => {
  it('draws "~" for rough numbers and speaks "about"', () => {
    const parts = statParts(validateStat({ ...base, value: 40, suffix: '%', approximate: true }));
    expect(parts).toMatchObject({ before: '~', number: '40', after: '%', final: '~40%' });
    expect(parts.spoken).toBe('about 40%');
  });

  it('keeps prefix, grouping and decimals in the final figure', () => {
    const parts = statParts(validateStat({ ...base, value: 1250.5, decimals: 1, prefix: '€' }));
    expect(parts.final).toBe('€1,250.5');
    expect(parts.spoken).toBe('€1,250.5');
  });
});

describe('count curve', () => {
  it('starts at 0, ends exactly on the target and never overshoots', () => {
    expect(countedValue(1250, 0)).toBe(0);
    expect(countedValue(1250, STAT_COUNT_DURATION_MS)).toBe(1250);
    expect(countedValue(1250, STAT_COUNT_DURATION_MS * 3)).toBe(1250);
    for (let ms = 0; ms <= STAT_COUNT_DURATION_MS; ms += 50) {
      const v = countedValue(1250, ms);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1250);
    }
  });

  it('only ever rises and eases out', () => {
    let previous = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      const eased = easeOutQuart(t);
      expect(eased).toBeGreaterThanOrEqual(previous);
      previous = eased;
    }
    expect(easeOutQuart(0.5)).toBeGreaterThan(0.5);
    expect(easeOutQuart(-1)).toBe(0);
    expect(easeOutQuart(2)).toBe(1);
  });

  it('treats a zero duration as already finished', () => {
    expect(countedValue(10, 0, 0)).toBe(10);
  });
});

describe('StatCounter', () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it('ships the final number, so it is right without JavaScript', async () => {
    const html = await container.renderToString(StatCounter, {
      props: { ...base, value: 1250, prefix: '€' },
    });
    expect(html).toContain('data-stat-counter="1250"');
    expect(html).toContain('data-stat-state="idle"');
    expect(html).toMatch(/data-stat-number[^>]*>1,250</);
    expect(html).toContain('data-final="€1,250"');
  });

  it('hides the drawn figure from assistive tech and speaks the final value as text', async () => {
    const html = await container.renderToString(StatCounter, {
      props: { ...base, value: 40, suffix: '%', approximate: true },
    });
    expect(html).toMatch(/class="[^"]*stat-counter__figure[^"]*"[^>]*aria-hidden="true"/);
    expect(html).toMatch(/stat-counter__spoken[^>]*>about 40%</);
    expect(html).toContain('projects shipped');
  });

  it('never renders the source and shields the text over the canvas', async () => {
    const html = await container.renderToString(StatCounter, { props: base });
    expect(html).not.toContain('content/intake/stats.md');
    expect(html).toContain('data-fx-shield="large"');
    expect(html).toContain('data-fx-shield="muted"');
  });

  it('passes attributes and a class through to the root', async () => {
    const html = await container.renderToString(StatCounter, {
      props: { ...base, class: 'extra', 'data-x': 'y' },
    });
    expect(html).toMatch(/<div[^>]*class="[^"]*stat-counter[^"]*extra/);
    expect(html).toContain('data-x="y"');
  });

  it('fails the build without a source', async () => {
    await expect(
      container.renderToString(StatCounter, { props: { ...base, source: '' } }),
    ).rejects.toThrow(/source/);
  });
});
