import { describe, expect, it } from 'vitest';

import { site } from '@/data/site';
import {
  absoluteUrl,
  AREA_SERVED,
  blogPosting,
  breadcrumbList,
  createGraph,
  creativeWork,
  entityId,
  faqPage,
  isoDate,
  isoDuration,
  person,
  professionalService,
  profilePage,
  ref,
  review,
  SCHEMA_IDS,
  serializeJsonLd,
  service,
  videoObject,
  webPage,
  webSite,
} from '@/lib/seo/schema';

const ORIGIN = site.url;

describe('absoluteUrl', () => {
  it('joins root-relative paths to the site origin', () => {
    expect(absoluteUrl('/')).toBe(`${ORIGIN}/`);
    expect(absoluteUrl('/work/avicena')).toBe(`${ORIGIN}/work/avicena`);
  });

  it('accepts https URLs and rejects everything else', () => {
    expect(absoluteUrl('https://i.ytimg.com/vi/abc/hq.jpg')).toBe(
      'https://i.ytimg.com/vi/abc/hq.jpg',
    );
    expect(() => absoluteUrl('http://example.com')).toThrow('https');
    // Built at runtime so the no-script-url lint rule does not flag the fixture.
    expect(() => absoluteUrl(`${'java'}script:alert(1)`)).toThrow();
    expect(() => absoluteUrl('//evil.example/x')).toThrow();
    expect(() => absoluteUrl('work')).toThrow();
  });

  it('keeps paths canonical: no trailing slash, query or fragment', () => {
    expect(() => absoluteUrl('/work/')).toThrow('slash');
    expect(() => absoluteUrl('/work?type=app')).toThrow('query');
    expect(() => absoluteUrl('/work#top')).toThrow('fragment');
  });
});

describe('ids, dates and durations', () => {
  it('builds entity ids from a page path', () => {
    expect(entityId('/work/avicena', 'project')).toBe(`${ORIGIN}/work/avicena#project`);
    expect(entityId('/', 'webpage')).toBe(`${ORIGIN}/#webpage`);
    expect(() => entityId('/x', 'Bad Name')).toThrow();
  });

  it('makes a reference node', () => {
    expect(ref(SCHEMA_IDS.person)).toEqual({ '@id': `${ORIGIN}/#person` });
  });

  it('validates ISO dates', () => {
    expect(isoDate('2026-11-28')).toBe('2026-11-28');
    expect(isoDate('2026-11-28T10:00:00Z')).toBe('2026-11-28T10:00:00Z');
    expect(isoDate(new Date('2026-11-28T10:00:00Z'))).toBe('2026-11-28T10:00:00.000Z');
    expect(() => isoDate('28 Nov 2026')).toThrow('ISO 8601');
    expect(() => isoDate(new Date('nope'))).toThrow('invalid');
  });

  it('formats ISO 8601 durations', () => {
    expect(isoDuration(45)).toBe('PT45S');
    expect(isoDuration(90)).toBe('PT1M30S');
    expect(isoDuration(3600)).toBe('PT1H');
    expect(isoDuration(3723)).toBe('PT1H2M3S');
    expect(() => isoDuration(0)).toThrow();
    expect(() => isoDuration(1.5)).toThrow();
  });
});

describe('webSite', () => {
  it('defines the site and points its publisher at the person', () => {
    expect(webSite({ description: 'Portfolio' })).toEqual({
      '@type': 'WebSite',
      '@id': SCHEMA_IDS.website,
      name: site.name,
      url: `${ORIGIN}/`,
      description: 'Portfolio',
      inLanguage: ['en-US', 'bs-BA'],
      publisher: { '@id': SCHEMA_IDS.person },
    });
  });

  it('omits the description when none is given', () => {
    expect(webSite()).not.toHaveProperty('description');
  });
});

describe('person', () => {
  it('reads name, title, email and profiles from site data', () => {
    const node = person();
    expect(node).toMatchObject({
      '@type': 'Person',
      '@id': SCHEMA_IDS.person,
      name: site.name,
      jobTitle: site.jobTitle,
      email: site.email,
      sameAs: Object.values(site.social),
    });
  });

  it('adds optional fields and resolves the image URL', () => {
    const node = person({
      image: '/images/zijad.avif',
      knowsAbout: ['Astro', 'WebGL'],
      description: 'Dev',
    });
    expect(node.image).toBe(`${ORIGIN}/images/zijad.avif`);
    expect(node.knowsAbout).toEqual(['Astro', 'WebGL']);
    expect(node.description).toBe('Dev');
  });

  it('leaves out empty optional fields', () => {
    const node = person({ knowsAbout: [] });
    expect(node).not.toHaveProperty('knowsAbout');
    expect(node).not.toHaveProperty('image');
  });
});

describe('breadcrumbList', () => {
  it('prepends Home and numbers the items', () => {
    const node = breadcrumbList([
      { name: 'Work', path: '/work' },
      { name: 'Avicena', path: '/work/avicena' },
    ]);
    expect(node['@id']).toBe(`${ORIGIN}/work/avicena#breadcrumb`);
    expect(node.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Work', item: `${ORIGIN}/work` },
      { '@type': 'ListItem', position: 3, name: 'Avicena', item: `${ORIGIN}/work/avicena` },
    ]);
  });

  it('needs at least one item and a name for each', () => {
    expect(() => breadcrumbList([])).toThrow('at least one');
    expect(() => breadcrumbList([{ name: ' ', path: '/work' }])).toThrow('name');
  });
});

describe('webPage and profilePage', () => {
  const base = { path: '/work', name: 'Work', description: 'Selected projects.' };

  it('belongs to the website and links its breadcrumb and main entity by id', () => {
    const node = webPage({
      ...base,
      breadcrumb: true,
      mainEntity: entityId('/work', 'project'),
      datePublished: '2026-11-01',
      dateModified: '2026-11-28',
    });
    expect(node).toMatchObject({
      '@type': 'WebPage',
      '@id': `${ORIGIN}/work#webpage`,
      url: `${ORIGIN}/work`,
      isPartOf: { '@id': SCHEMA_IDS.website },
      breadcrumb: { '@id': `${ORIGIN}/work#breadcrumb` },
      mainEntity: { '@id': `${ORIGIN}/work#project` },
      datePublished: '2026-11-01',
      dateModified: '2026-11-28',
    });
  });

  it('supports other page types and skips unset links', () => {
    const node = webPage({ ...base, type: 'CollectionPage' });
    expect(node['@type']).toBe('CollectionPage');
    expect(node).not.toHaveProperty('breadcrumb');
    expect(node).not.toHaveProperty('mainEntity');
  });

  it('makes the person the main entity of a profile page', () => {
    const node = profilePage({ path: '/about', name: 'About', description: 'About Zijad.' });
    expect(node['@type']).toBe('ProfilePage');
    expect(node.mainEntity).toEqual({ '@id': SCHEMA_IDS.person });
  });

  it('rejects an empty name or description', () => {
    expect(() => webPage({ ...base, name: '' })).toThrow('name');
    expect(() => webPage({ ...base, description: '  ' })).toThrow('description');
  });
});

describe('professionalService', () => {
  it('lists the target markets and names the person as founder', () => {
    const node = professionalService({ description: 'Web apps and websites.' });
    expect(node).toMatchObject({
      '@type': 'ProfessionalService',
      '@id': SCHEMA_IDS.service,
      founder: { '@id': SCHEMA_IDS.person },
    });
    const countries = node.areaServed as Array<{ '@type': string; name: string }>;
    expect(countries.map((country) => country.name)).toEqual([...AREA_SERVED]);
    expect(countries.every((country) => country['@type'] === 'Country')).toBe(true);
  });

  it('accepts a custom market list', () => {
    const node = professionalService({ description: 'x', areaServed: ['DE'] });
    expect(node.areaServed).toEqual([{ '@type': 'Country', name: 'DE' }]);
  });
});

describe('service', () => {
  it('names the person as provider', () => {
    expect(
      service({
        path: '/services/web-app-development',
        name: 'Web app development',
        description: 'Custom web apps.',
        serviceType: 'Web development',
      }),
    ).toEqual({
      '@type': 'Service',
      '@id': `${ORIGIN}/services/web-app-development#service`,
      name: 'Web app development',
      description: 'Custom web apps.',
      url: `${ORIGIN}/services/web-app-development`,
      serviceType: 'Web development',
      provider: { '@id': SCHEMA_IDS.person },
    });
  });
});

describe('faqPage', () => {
  it('maps questions to Question/Answer nodes', () => {
    const node = faqPage({
      path: '/faq',
      questions: [{ question: 'Do you work remotely?', answer: 'Yes, from CET.' }],
    });
    expect(node).toEqual({
      '@type': 'FAQPage',
      '@id': `${ORIGIN}/faq#faq`,
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Do you work remotely?',
          acceptedAnswer: { '@type': 'Answer', text: 'Yes, from CET.' },
        },
      ],
    });
  });

  it('rejects an empty list and empty answers', () => {
    expect(() => faqPage({ path: '/faq', questions: [] })).toThrow('at least one');
    expect(() => faqPage({ path: '/faq', questions: [{ question: 'Q?', answer: '' }] })).toThrow(
      'answer',
    );
  });
});

describe('blogPosting', () => {
  const options = {
    path: '/blog/web-app-cost',
    headline: 'How much does a web app cost?',
    description: 'A practical breakdown.',
    image: '/og/blog/web-app-cost.png',
    datePublished: '2026-12-01',
  };

  it('links author and publisher to the person and wraps the image in an array', () => {
    const node = blogPosting({ ...options, keywords: ['pricing', 'web apps'] });
    expect(node).toMatchObject({
      '@type': 'BlogPosting',
      '@id': `${ORIGIN}/blog/web-app-cost#post`,
      image: [`${ORIGIN}/og/blog/web-app-cost.png`],
      author: { '@id': SCHEMA_IDS.person },
      publisher: { '@id': SCHEMA_IDS.person },
      keywords: 'pricing, web apps',
    });
  });

  it('points at its own page as the main entity and sits in the website', () => {
    expect(blogPosting(options)).toMatchObject({
      mainEntityOfPage: { '@id': `${ORIGIN}/blog/web-app-cost#webpage` },
      isPartOf: { '@id': SCHEMA_IDS.website },
    });
  });

  it('uses the publish date as the modified date when none is given', () => {
    expect(blogPosting(options).dateModified).toBe('2026-12-01');
    expect(blogPosting({ ...options, dateModified: '2027-01-05' }).dateModified).toBe('2027-01-05');
  });

  it('rejects a bad date', () => {
    expect(() => blogPosting({ ...options, datePublished: 'yesterday' })).toThrow('ISO 8601');
  });
});

describe('creativeWork', () => {
  const options = {
    path: '/work/avicena',
    name: 'Avicena',
    description: 'Polyclinic management system.',
    image: '/images/avicena.avif',
    datePublished: '2026-11-01',
  };

  it('defaults to CreativeWork with the person as creator', () => {
    expect(creativeWork(options)).toMatchObject({
      '@type': 'CreativeWork',
      '@id': `${ORIGIN}/work/avicena#project`,
      url: `${ORIGIN}/work/avicena`,
      creator: { '@id': SCHEMA_IDS.person },
    });
  });

  it('points url at the live site when there is one', () => {
    expect(creativeWork({ ...options, liveUrl: 'https://example.com/app' }).url).toBe(
      'https://example.com/app',
    );
  });

  it('allows an application category only on a SoftwareApplication', () => {
    const app = creativeWork({
      ...options,
      type: 'SoftwareApplication',
      applicationCategory: 'BusinessApplication',
    });
    expect(app['@type']).toBe('SoftwareApplication');
    expect(app.applicationCategory).toBe('BusinessApplication');
    expect(() => creativeWork({ ...options, applicationCategory: 'BusinessApplication' })).toThrow(
      'SoftwareApplication',
    );
  });
});

describe('videoObject', () => {
  const options = {
    path: '/work/avicena',
    source: { youtubeId: 'dQw4w9WgXcQ' },
    name: 'Avicena walkthrough',
    description: 'A tour of the system.',
    thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    uploadDate: '2026-11-10',
  };

  it('builds the privacy-friendly embed URL and an ISO duration', () => {
    const node = videoObject({ ...options, durationSeconds: 95 });
    expect(node).toMatchObject({
      '@type': 'VideoObject',
      '@id': `${ORIGIN}/work/avicena#video-dqw4w9wgxcq`,
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      contentUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnailUrl: ['https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'],
      duration: 'PT1M35S',
    });
  });

  it('omits the duration when unknown and rejects a malformed id', () => {
    expect(videoObject(options)).not.toHaveProperty('duration');
    expect(() => videoObject({ ...options, source: { youtubeId: 'short' } })).toThrow('YouTube id');
    expect(() => videoObject({ ...options, source: { youtubeId: '"><script>x<' } })).toThrow(
      'YouTube id',
    );
  });

  it('points at the file for a video hosted here, without an embed URL', () => {
    const node = videoObject({ ...options, source: { url: '/media/kp-bau.mp4' } });
    expect(node).toMatchObject({
      '@id': `${ORIGIN}/work/avicena#video-kp-bau`,
      contentUrl: `${ORIGIN}/media/kp-bau.mp4`,
    });
    expect(node).not.toHaveProperty('embedUrl');
  });
});

describe('review', () => {
  const options = {
    path: '/work/avicena',
    itemReviewed: entityId('/work/avicena', 'project'),
    authorName: 'Jane Doe',
    authorRole: 'Clinic director',
    quote: 'Great work.',
  };

  it('reviews the project, never itself', () => {
    const node = review({ ...options, rating: 5, datePublished: '2026-11-20' });
    expect(node).toMatchObject({
      '@type': 'Review',
      '@id': `${ORIGIN}/work/avicena#review`,
      itemReviewed: { '@id': `${ORIGIN}/work/avicena#project` },
      author: { '@type': 'Person', name: 'Jane Doe', jobTitle: 'Clinic director' },
      reviewBody: 'Great work.',
      reviewRating: { '@type': 'Rating', ratingValue: 5, bestRating: 5, worstRating: 1 },
    });
    expect(node.itemReviewed).not.toEqual({ '@id': node['@id'] });
  });

  it('leaves out the rating and role when not given', () => {
    const { authorRole: _role, ...rest } = options;
    const node = review(rest);
    expect(node).not.toHaveProperty('reviewRating');
    expect(node.author).not.toHaveProperty('jobTitle');
  });

  it('rejects ratings outside 1–5', () => {
    expect(() => review({ ...options, rating: 0 })).toThrow('rating');
    expect(() => review({ ...options, rating: 6 })).toThrow('rating');
    expect(() => review({ ...options, rating: 4.5 })).toThrow('rating');
  });
});

describe('createGraph', () => {
  it('wraps nodes in one schema.org graph', () => {
    const graph = createGraph([webSite(), person()]);
    expect(graph['@context']).toBe('https://schema.org');
    expect(graph['@graph']).toHaveLength(2);
  });

  it('accepts a full case-study page graph', () => {
    const project = creativeWork({
      path: '/work/avicena',
      name: 'Avicena',
      description: 'Polyclinic system.',
      image: '/images/avicena.avif',
      datePublished: '2026-11-01',
    });
    expect(() =>
      createGraph([
        webSite(),
        person(),
        breadcrumbList([
          { name: 'Work', path: '/work' },
          { name: 'Avicena', path: '/work/avicena' },
        ]),
        webPage({
          path: '/work/avicena',
          name: 'Avicena',
          description: 'Case study.',
          breadcrumb: true,
          mainEntity: project['@id'] ?? '',
        }),
        project,
        review({
          path: '/work/avicena',
          itemReviewed: project['@id'] ?? '',
          authorName: 'Jane Doe',
          quote: 'Great work.',
        }),
      ]),
    ).not.toThrow();
  });

  it('rejects duplicate ids', () => {
    expect(() => createGraph([person(), person()])).toThrow('Duplicate JSON-LD @id');
  });

  it('rejects a top-level node without an id', () => {
    expect(() => createGraph([{ '@type': 'Thing' }])).toThrow('@id');
  });

  it('rejects references that no node defines', () => {
    expect(() => createGraph([webSite()])).toThrow(SCHEMA_IDS.person);
    expect(() =>
      createGraph([
        webPage({ path: '/work', name: 'W', description: 'D', breadcrumb: true }),
        webSite(),
        person(),
      ]),
    ).toThrow('/work#breadcrumb');
  });
});

describe('serializeJsonLd', () => {
  it('round-trips through JSON.parse', () => {
    const graph = createGraph([webSite(), person()]);
    expect(JSON.parse(serializeJsonLd(graph))).toEqual(graph);
  });

  it('cannot close the script tag or inject markup', () => {
    const graph = createGraph([
      webSite(),
      person({ description: '</script><img src=x onerror=alert(1)> & \u2028\u2029' }),
    ]);
    const json = serializeJsonLd(graph);
    expect(json).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(json)['@graph'][1].description).toBe(
      '</script><img src=x onerror=alert(1)> & \u2028\u2029',
    );
  });
});
