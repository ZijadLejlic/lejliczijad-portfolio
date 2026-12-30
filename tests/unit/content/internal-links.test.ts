import { globSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

import { describe, expect, it } from 'vitest';

import { linkedPaths } from '@/layouts/post';

// The internal linking plan (P2.SEO.04, docs/seo/internal-links.md): service ↔ case study ↔ blog.
interface Entry {
  services: string[];
  relatedProjects: string[];
  body: string;
}

/** A frontmatter list of slugs, written inline (`[a, b]`) or one per line. */
function slugList(frontmatter: string, key: string): string[] {
  const value = new RegExp(`^${key}:((?:.*)(?:\\r?\\n +- .+)*)`, 'm').exec(frontmatter)?.[1] ?? '';
  return value.match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];
}

function read(path: string): Entry {
  const [, frontmatter = '', body = ''] =
    /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(readFileSync(path, 'utf8')) ?? [];
  return {
    services: slugList(frontmatter, 'services'),
    relatedProjects: slugList(frontmatter, 'relatedProjects'),
    body,
  };
}

const projects = new Map(
  globSync('src/content/projects/*/index.mdx').map((path) => [basename(dirname(path)), read(path)]),
);
const services = new Map(
  globSync('src/content/services/*.mdx').map((path) => [basename(path, '.mdx'), read(path)]),
);
const posts = globSync('src/content/posts/*/index.mdx');

describe('internal linking plan', () => {
  it.each([...projects])('case study %s links to a service page', (_slug, project) => {
    expect(project.services.some((service) => services.has(service))).toBe(true);
  });

  it.each([...projects.keys()])('case study %s is linked from a service page', (slug) => {
    const from = [...services.values()].filter((service) => service.relatedProjects.includes(slug));
    expect(from.length).toBeGreaterThan(0);
  });

  it.each([...services])('the projects on service %s link back to it', (slug, service) => {
    expect(service.relatedProjects.length).toBeGreaterThan(0);
    const missing = service.relatedProjects.filter(
      (project) => !projects.get(project)?.services.includes(slug),
    );
    expect(missing).toEqual([]);
  });

  it('every article links to a case study and to a service in its text', () => {
    const missing = posts.filter((path) => {
      const paths = [...linkedPaths(read(path).body)];
      return !['/work/', '/services/'].every((root) => paths.some((p) => p.startsWith(root)));
    });
    expect(missing).toEqual([]);
  });
});
