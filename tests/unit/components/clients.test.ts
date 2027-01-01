import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CLIENT_ORDER,
  CLIENT_PLACES,
  clientLogoShape,
  clientLogoSize,
  ringClients,
  type ClientLogo,
} from '@/components/sections/clients';

// Home Clients (P1.HOME.04): the logos on the ring.
const logo = { src: '/logo.png', width: 400, height: 200, format: 'png' } as const;
const clients: ClientLogo[] = [...CLIENT_ORDER].sort().map((id) => ({ id, name: id, logo }));

describe('ringClients', () => {
  it('puts the clients in ring order and links only published case studies', () => {
    const ring = ringClients(clients, new Set(['limont']));
    expect(ring.map((client) => client.id)).toEqual([...CLIENT_ORDER]);
    expect(ring.filter((client) => client.href).map((client) => client.href)).toEqual([
      '/work/limont',
    ]);
  });

  it('fails the build when a client has no place on the ring, or a place no client', () => {
    expect(() => ringClients(clients.slice(1), new Set())).toThrow(/expects exactly/);
    const extra = { id: 'new-client', name: 'New', logo };
    expect(() => ringClients([...clients, extra], new Set())).toThrow(/new-client/);
  });
});

describe('clientLogoSize', () => {
  it('gives a badge and a wordmark about the same area', () => {
    const badge = clientLogoSize({ width: 320, height: 320 });
    const wordmark = clientLogoSize({ width: 480, height: 160 });
    expect(badge.width * badge.height).toBeCloseTo(5600, -3);
    expect(wordmark.width * wordmark.height).toBeCloseTo(5600, -3);
  });

  it('never exceeds the place or the source', () => {
    expect(clientLogoSize({ width: 1000, height: 100 })).toEqual({ width: 160, height: 16 });
    expect(clientLogoSize({ width: 61, height: 61 })).toEqual({ width: 61, height: 61 });
  });
});

describe('clientLogoShape', () => {
  it('tells badges, compact logos and wordmarks apart', () => {
    expect(clientLogoShape({ width: 76, height: 74 })).toBe('square');
    expect(clientLogoShape({ width: 87, height: 64 })).toBe('landscape');
    expect(clientLogoShape({ width: 115, height: 49 })).toBe('wide');
  });
});

describe('client data', () => {
  const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');

  it('has one entry with a case study for every place', () => {
    const ids = readdirSync('src/content/clients')
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.replace('.json', ''));
    expect(ids.sort()).toEqual([...CLIENT_ORDER].sort());
    for (const id of ids) expect(existsSync(`src/content/projects/${id}/index.mdx`)).toBe(true);
  });

  it('has a CSS place for every logo', () => {
    const css = read('src/components/sections/Clients.astro');
    const places = [...css.matchAll(/li:nth-child\((\d+)\) \{\s+--place: (\d+);/g)];
    expect(places.map(([, child, place]) => Number(child) - Number(place))).toEqual(
      Array(CLIENT_PLACES).fill(1),
    );
    expect(css).toContain(`var(--place) / -${CLIENT_PLACES} *`);
  });
});
