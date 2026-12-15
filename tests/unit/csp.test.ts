import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  addPolicyToHeaders,
  buildPolicy,
  collectInlineHashes,
  emptyInlineHashes,
  hashSource,
  MAX_HEADER_LINE_LENGTH,
  writePagePolicy,
} from '../../scripts/security/csp';

const sha256 = (text: string): string =>
  `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

function collect(html: string) {
  const hashes = emptyInlineHashes();
  collectInlineHashes(html, hashes);
  return hashes;
}

describe('hashSource', () => {
  it('matches the CSP hash of the exact text, whitespace included', () => {
    // Known value from the CSP spec examples: sha256 of `alert('Hello, world.');`.
    expect(hashSource("alert('Hello, world.');")).toBe(
      "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='",
    );
    expect(hashSource('\n  a();\n')).toBe(sha256('\n  a();\n'));
  });
});

describe('collectInlineHashes', () => {
  it('hashes classic inline scripts and skips external scripts and data blocks', () => {
    const hashes = collect(
      [
        '<script>\n  window.a = 1;\n</script>',
        '<script type="text/javascript">b()</script>',
        '<script type="module" src="/_astro/x.js"></script>',
        '<script defer src="https://cloud.umami.is/script.js" data-website-id="x"></script>',
        '<script type="application/ld+json">{"@type":"Person"}</script>',
      ].join(''),
    );

    expect([...hashes.scripts].sort()).toStrictEqual(
      [sha256('\n  window.a = 1;\n'), sha256('b()')].sort(),
    );
  });

  it('finds end tags with whitespace or attributes, as browsers accept them', () => {
    const hashes = collect('<script>a()</script\t\n foo><style>.a{}</style >');

    expect([...hashes.scripts]).toStrictEqual([sha256('a()')]);
    expect([...hashes.styles]).toStrictEqual([sha256('.a{}')]);
  });

  it('refuses an inline module script, which the ClientRouter follows with a data: script', () => {
    expect(() => collect('<script type="module">a()</script>')).toThrow(/inline module script/);
  });

  it('refuses inline event handlers', () => {
    expect(() => collect('<button onclick="a()">x</button>')).toThrow(/onclick/);
  });

  it('hashes <style> elements and decoded style attribute values', () => {
    const hashes = collect(
      '<style>.a{color:red}</style>' +
        '<pre class="astro-code" style="background-color:var(--bg);overflow-x:auto">' +
        '<span style="color:var(--astro-code-token-keyword)">const</span>' +
        "<span style='font-family:&quot;Mono&quot;'>x</span></pre>",
    );

    expect([...hashes.styles]).toStrictEqual([sha256('.a{color:red}')]);
    expect([...hashes.styleAttributes].sort()).toStrictEqual(
      [
        sha256('background-color:var(--bg);overflow-x:auto'),
        sha256('color:var(--astro-code-token-keyword)'),
        sha256('font-family:"Mono"'),
      ].sort(),
    );
  });

  it('does not read attributes out of script text or data-style attributes', () => {
    const hashes = collect(
      '<div data-style="x"></div><script>const t = \'<b style="x" onclick="y">\';</script>',
    );

    expect(hashes.styleAttributes.size).toBe(0);
    expect(hashes.scripts.size).toBe(1);
  });
});

describe('buildPolicy', () => {
  it('adds hashes to script-src and style-src and never unsafe-inline or unsafe-eval', () => {
    const hashes = emptyInlineHashes();
    hashes.scripts.add(sha256('a()'));
    hashes.styles.add(sha256('.a{}'));

    const policy = buildPolicy(hashes);

    expect(policy).toContain(
      `script-src 'self' https://challenges.cloudflare.com https://cloud.umami.is https://static.cloudflareinsights.com ${sha256('a()')};`,
    );
    expect(policy).toContain(`style-src 'self' ${sha256('.a{}')};`);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain('upgrade-insecure-requests');
    expect(policy).not.toContain('unsafe-inline');
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).not.toContain('style-src-attr');
  });

  it('sends violations to /api/csp-report through report-to and report-uri (P3.SEC.03)', () => {
    const policy = buildPolicy(emptyInlineHashes());

    expect(policy).toContain('report-uri /api/csp-report');
    expect(policy).toContain('report-to csp-endpoint');
  });

  it('allows static style attributes only by hash through style-src-attr', () => {
    const hashes = emptyInlineHashes();
    hashes.styleAttributes.add(sha256('color:red'));

    expect(buildPolicy(hashes)).toContain(`style-src-attr 'unsafe-hashes' ${sha256('color:red')}`);
  });

  it('is stable: the same hashes in any order give the same policy', () => {
    const one = emptyInlineHashes();
    const two = emptyInlineHashes();
    one.scripts.add(sha256('a')).add(sha256('b'));
    two.scripts.add(sha256('b')).add(sha256('a'));

    expect(buildPolicy(one)).toBe(buildPolicy(two));
  });
});

describe('addPolicyToHeaders', () => {
  const file = '# comment\n/*\n  X-Frame-Options: DENY\n\n/_astro/*\n  Cache-Control: immutable\n';

  it('puts the policy first in the /* block and leaves the rest alone', () => {
    expect(addPolicyToHeaders(file, "default-src 'self'")).toBe(
      '# comment\n/*\n  Content-Security-Policy: default-src \'self\'\n  Reporting-Endpoints: csp-endpoint="/api/csp-report"\n  X-Frame-Options: DENY\n\n/_astro/*\n  Cache-Control: immutable\n',
    );
  });

  it('fails without a /* block, with an existing policy or past the Cloudflare line limit', () => {
    expect(() => addPolicyToHeaders('/_astro/*\n  A: b\n', 'x')).toThrow(/no "\/\*" block/);
    expect(() => addPolicyToHeaders(addPolicyToHeaders(file, 'x'), 'x')).toThrow(/already/);
    expect(() => addPolicyToHeaders(file, 'x'.repeat(MAX_HEADER_LINE_LENGTH))).toThrow(/2000/);
  });
});

describe('writePagePolicy', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it('writes the union of hashes of every page into _headers', () => {
    const dir = mkdtempSync(join(tmpdir(), 'csp-'));
    dirs.push(dir);
    writeFileSync(join(dir, '_headers'), '/*\n  X-Frame-Options: DENY\n');
    writeFileSync(join(dir, 'index.html'), '<script>a()</script>');
    writeFileSync(join(dir, 'about.html'), '<script>b()</script><script>a()</script>');

    const result = writePagePolicy(dir);
    const headers = readFileSync(join(dir, '_headers'), 'utf8');

    expect(result.pages).toBe(2);
    expect(headers).toContain(`Content-Security-Policy: ${result.policy}`);
    expect(result.policy).toContain(sha256('a()'));
    expect(result.policy).toContain(sha256('b()'));
  });
});
