import { readdirSync, existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { CONTACT_FORM_COPY } from '@/components/sections/contact-form';
import { callTypes, contactMeta } from '@/components/sections/contact';
import { HOME_SERVICES, fromPriceLabel, homeServices } from '@/components/sections/services';
import { resultText } from '@/components/sections/work-filter';
import { availabilityLabel } from '@/data/site';
import { contactMessageBs } from '@/i18n/bs/contact-form';
import { HOME_META_BS } from '@/i18n/bs/home';
import { VIDEO_TEXTS_BS } from '@/i18n/bs/work';
import { translateProject, translateVideo } from '@/i18n/translate-project';
import { CASE_STUDY_SECTIONS, CASE_STUDY_SECTIONS_BS } from '@/layouts/case-study';
import { assertMeta } from '@/layouts/lab';
import { servicesIndexMeta } from '@/layouts/services-index';
import { workMeta } from '@/layouts/work';
import { contactSchema } from '@/server/schemas/contact';

const PROJECTS = 'src/content/projects';

describe('Bosnian texts are complete', () => {
  it('every project folder has a bs.mdx, and a diagram where the English one has it', () => {
    const slugs = readdirSync(PROJECTS, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => name);
    for (const slug of slugs) {
      expect(existsSync(`${PROJECTS}/${slug}/bs.mdx`), slug).toBe(true);
      expect(existsSync(`${PROJECTS}/${slug}/architecture.bs.svg`), slug).toBe(
        existsSync(`${PROJECTS}/${slug}/architecture.svg`),
      );
    }
  });

  it('page titles and descriptions keep the SEO limits', () => {
    expect(() => assertMeta(HOME_META_BS, 'HOME_META_BS')).not.toThrow();
    expect(() => assertMeta(contactMeta('bs'), 'contact')).not.toThrow();
    expect(() => workMeta('bs')).not.toThrow();
    expect(() => servicesIndexMeta('bs')).not.toThrow();
  });

  it('has the same case study sections in the same order', () => {
    expect(CASE_STUDY_SECTIONS_BS.map((s) => s.required)).toEqual(
      CASE_STUDY_SECTIONS.map((s) => s.required),
    );
  });

  it('keeps prices, icons and links of the services', () => {
    const facts = (services: typeof HOME_SERVICES) =>
      services.map(({ slug, tier, fromPrice, example }) => [slug, tier, fromPrice, example?.slug]);
    expect(facts(homeServices('bs'))).toEqual(facts(HOME_SERVICES));
  });

  it('keeps the calls bookable at the same links', () => {
    const links = (locale: 'en' | 'bs') => callTypes(locale).map(({ id, href }) => [id, href]);
    expect(links('bs')).toEqual(links('en'));
  });
});

describe('Bosnian formats', () => {
  it('writes prices and months the Bosnian way', () => {
    expect(fromPriceLabel(3000, 'bs')).toBe('Od 3.000 €');
    expect(fromPriceLabel(900, 'bs')).toBe('Od 900 €');
    expect(availabilityLabel({ status: 'available', from: '2027-01' }, 'bs')).toBe(
      'Dostupan za nove projekte — januar 2027.',
    );
  });

  it.each([
    [1, 'Prikazano: 1 web aplikacija.'],
    [3, 'Prikazano: 3 web aplikacije.'],
    [5, 'Prikazano: 5 web aplikacija.'],
    [12, 'Prikazano: 12 web aplikacija.'],
    [21, 'Prikazano: 21 web aplikacija.'],
    [22, 'Prikazano: 22 web aplikacije.'],
  ])('counts %i', (projects, text) => {
    expect(resultText('app', { projects, videos: 0 }, 'bs')).toBe(text);
  });

  it('counts projects and videos together', () => {
    expect(resultText('all', { projects: 8, videos: 10 }, 'bs')).toBe(
      'Prikazano sve: 8 projekata i 10 videa.',
    );
  });
});

describe('contactMessageBs', () => {
  it('knows every message of the shared schema', () => {
    const result = contactSchema.safeParse({});
    const messages = result.success ? [] : result.error.issues.map(({ message }) => message);
    expect(messages.length).toBeGreaterThan(3);
    for (const message of messages) expect(contactMessageBs(message), message).not.toBe(message);
  });

  it('knows the messages of the form script', () => {
    for (const key of ['checkFields', 'offlineError', 'networkError', 'timeoutError'] as const) {
      expect(contactMessageBs(CONTACT_FORM_COPY[key])).not.toBe(CONTACT_FORM_COPY[key]);
    }
  });
});

describe('translateProject', () => {
  const project = {
    slug: 'demo',
    title: 'Demo',
    client: { name: 'Demo', industry: 'Clinics' },
    problem: 'Paper.',
    metrics: [{ value: 50, label: 'inquiries' }],
    videos: [{ file: 'demo.mp4', title: 'Promo' }],
  };
  const bs = {
    title: 'Demo (bs)',
    heading: 'Demo',
    industry: 'Klinike',
    role: 'Developer',
    cardDescription: 'Opis',
    problem: 'Papir.',
    summary: 'Sažetak',
    outcome: 'Ishod',
    callQuestion: 'Pitanje?',
    coverAlt: 'Slika',
    thumbAlt: 'Slika',
    metrics: ['upita'],
    videos: { 'demo.mp4': { title: 'Promo video', description: 'Opis videa' } },
    seo: { title: 'Demo', description: 'Opis', keywords: [] },
  } as unknown as Parameters<typeof translateProject>[1] & object;

  it('replaces the texts and keeps the facts', () => {
    const result = translateProject(project, bs);
    expect(result).toMatchObject({
      slug: 'demo',
      title: 'Demo (bs)',
      client: { name: 'Demo', industry: 'Klinike' },
      metrics: [{ value: 50, label: 'upita' }],
      videos: [{ file: 'demo.mp4', title: 'Promo video', description: 'Opis videa' }],
    });
  });

  it('fails on anything left in English', () => {
    expect(() => translateProject(project, undefined)).toThrow('demo/bs.mdx: missing');
    expect(() => translateProject(project, { ...bs, problem: undefined })).toThrow('"problem"');
    expect(() => translateProject(project, { ...bs, metrics: [] })).toThrow('"metrics"');
    expect(() => translateProject(project, { ...bs, videos: {} })).toThrow('demo.mp4');
    expect(() => translateProject({ ...project, videos: [] }, bs)).toThrow('not in index.mdx');
  });

  it('fails on a listed video without Bosnian texts', () => {
    const [id = ''] = Object.keys(VIDEO_TEXTS_BS);
    expect(translateVideo({ id, title: 'English' }).title).toBe(VIDEO_TEXTS_BS[id]?.title);
    expect(() => translateVideo({ id: 'unknown', title: 'English' })).toThrow('unknown');
  });
});
