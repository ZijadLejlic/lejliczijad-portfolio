import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

// Loaded by Node itself: Vite refuses to serve cloudflare.config.ts to a test.
const { default: workerConfig } = createRequire(import.meta.url)(
  '../../../cloudflare.config.ts',
) as {
  default: unknown;
};

type Env = Record<string, { type: string; id?: string; namespace?: string }>;

// The config is a function of the build context; only `isPreview` matters here.
function workerEnv(isPreview: boolean): Env {
  const config = (workerConfig as (ctx: { isPreview: boolean; mode: string }) => unknown)({
    isPreview,
    mode: 'production',
  });
  return (config as { worker: { env: Env } }).worker.env;
}

/** Bindings that point at a counter or a store on Cloudflare, by name. */
function sharedResources(env: Env): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.entries(env)
      .filter(([, binding]) => binding.type === 'kv' || binding.type === 'rate-limit')
      .map(([name, binding]) => [name, binding.id ?? binding.namespace]),
  );
}

// ADR-016: a PR preview must never count against, or write to, production data.
describe('preview isolation (cloudflare.config.ts)', () => {
  const production = sharedResources(workerEnv(false));
  const preview = sharedResources(workerEnv(true));

  it('has the same bindings in both', () => {
    expect(Object.keys(preview)).toEqual(Object.keys(production));
    expect(Object.keys(production)).toEqual([
      'RL_DAILY',
      'RL_FORMS',
      'RL_CSP',
      'RL_DOWNLOAD',
      'RL_ESTIMATE',
    ]);
  });

  it('never shares a resource', () => {
    const ids = [...Object.values(production), ...Object.values(preview)];
    expect(ids).not.toContain(undefined);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
