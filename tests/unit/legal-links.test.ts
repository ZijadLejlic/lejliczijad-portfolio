import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PRIVACY_PATH } from '@/layouts/legal';

// P1.LEGAL.05: every form that collects personal data links to the Privacy Policy. A new form
// (estimate, newsletter) fails this test until it does, so the link cannot be forgotten.

const SRC = join(process.cwd(), 'src');
const FORM_SOURCES = /\.(astro|svelte)$/;
// Dev-only demo pages never ship (dist-dev-pages.test.ts) and collect nothing.
const IGNORED = ['pages/_dev/'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : FORM_SOURCES.test(entry.name) ? [path] : [];
  });
}

/** The component's own source plus the sibling copy module it imports its wording from. */
function readWithSiblings(file: string): string {
  const base = file.replace(FORM_SOURCES, '');
  const siblings = [`${base}.ts`, `${base.replace(/[A-Z][A-Za-z]*$/, (n) => toKebab(n))}.ts`];
  const extra = siblings.flatMap((path) => {
    try {
      return [readFileSync(path, 'utf8')];
    } catch {
      return [];
    }
  });
  return [readFileSync(file, 'utf8'), ...extra].join('\n');
}

function toKebab(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

// The calculator's steps stay in the browser: nothing personal is asked and nothing is sent. The
// form that emails the estimate (P2.EST.10) must be its own component, so it gets the full check.
const SENDS_NOTHING = 'components/sections/Estimator.astro';

describe('forms link to the Privacy Policy', () => {
  const forms = sourceFiles(SRC).filter((file) => {
    const path = relative(SRC, file).replaceAll('\\', '/');
    return (
      !IGNORED.some((prefix) => path.startsWith(prefix)) &&
      path !== SENDS_NOTHING &&
      /<form[\s>]/.test(readFileSync(file, 'utf8'))
    );
  });

  it('finds the contact form', () => {
    expect(forms.map((f) => relative(SRC, f).replaceAll('\\', '/'))).toContain(
      'components/sections/ContactForm.astro',
    );
  });

  it('exempts the calculator only while it sends nothing and asks for nothing personal', () => {
    const source = readFileSync(join(SRC, SENDS_NOTHING), 'utf8');
    expect(source).not.toMatch(/\b(method|action)=|type="(email|tel)"|name="(name|email)"/);
  });

  it.each(forms.map((f) => [relative(SRC, f).replaceAll('\\', '/'), f] as const))(
    '%s has a required consent checkbox with a Privacy link',
    (_name, file) => {
      const source = readWithSiblings(file);
      expect(source).toMatch(/<Checkbox[^>]*\brequired\b/);
      expect(source).toMatch(
        new RegExp(`href=\\{(COPY|copy)\\.privacyHref\\}|href="${PRIVACY_PATH}"`),
      );
      expect(source).toContain(`privacyHref: '${PRIVACY_PATH}'`);
    },
  );
});
