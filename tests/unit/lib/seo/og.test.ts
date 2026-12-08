import { describe, expect, it } from 'vitest';

import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  defaultOgImage,
  ogEyebrow,
  ogHeadline,
  ogImagePath,
  ogTemplate,
} from '@/lib/seo/og';

describe('ogImagePath', () => {
  it('maps the canonical path to a PNG under /og', () => {
    expect(ogImagePath('/')).toBe('/og/index.png');
    expect(ogImagePath('/index.html')).toBe('/og/index.png');
    expect(ogImagePath('/contact.html')).toBe('/og/contact.png');
    expect(ogImagePath('/work/avicena/')).toBe('/og/work/avicena.png');
    expect(ogImagePath('/work?type=app#top')).toBe('/og/work.png');
  });
});

describe('ogTemplate', () => {
  it('picks the template from the page type', () => {
    expect(ogTemplate('/')).toBe('home');
    expect(ogTemplate('/work')).toBe('page');
    expect(ogTemplate('/work/avicena')).toBe('case-study');
    expect(ogTemplate('/blog/web-app-cost')).toBe('article');
    expect(ogTemplate('/contact')).toBe('page');
    expect(ogTemplate('/services/seo')).toBe('page');
  });

  it('labels each template', () => {
    expect(ogEyebrow('case-study')).toBe('Case study');
    expect(ogEyebrow('article')).toBe('Insights');
    expect(ogEyebrow('page')).toBe('Full-Stack Developer');
  });
});

describe('ogHeadline', () => {
  it('drops the name the card already shows', () => {
    expect(ogHeadline('Contact & Book a Call — Zijad Lejlić', 'page')).toBe(
      'Contact & Book a Call',
    );
    expect(ogHeadline('Zijad Lejlić — About', 'page')).toBe('About');
    expect(ogHeadline('Zijad Lejlić — Full-Stack Developer', 'home')).toBe('Zijad Lejlić');
  });

  it('drops the case study suffix only for case studies', () => {
    expect(ogHeadline('Avicena: Less paperwork — Case Study', 'case-study')).toBe(
      'Avicena: Less paperwork',
    );
    expect(ogHeadline('Notes — Case Study', 'article')).toBe('Notes — Case Study');
  });
});

describe('defaultOgImage', () => {
  it('gives the path, size and a descriptive alt', () => {
    expect(defaultOgImage('/contact', 'Contact — Zijad Lejlić')).toEqual({
      src: '/og/contact.png',
      alt: 'Contact · Zijad Lejlić, Full-Stack Developer',
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
    });
    expect(defaultOgImage('/', 'Zijad Lejlić — Full-Stack Developer').alt).toBe(
      'Zijad Lejlić, Full-Stack Developer',
    );
  });
});
