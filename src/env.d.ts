// Git commit the build was made from, injected by `vite.define` in astro.config.ts.
declare const __APP_VERSION__: string;

// Worker bindings (tech.md §9.7), read with `import { env } from 'cloudflare:workers'` in API routes.
// Typed as unknown on purpose: each route narrows a binding with a guard (e.g. `isRateLimiter`), so
// a binding missing from cloudflare.config.ts is handled instead of assumed.
declare module 'cloudflare:workers' {
  export const env: Readonly<Record<string, unknown>>;
}

// workerd global (src/server/media.ts): a TransformStream that keeps the response's Content-Length.
declare class FixedLengthStream extends TransformStream<Uint8Array, Uint8Array> {
  constructor(expectedLength: number);
}

// Set by @astrojs/cloudflare on every Worker request (`createLocals`). Optional, because `astro dev`
// and unit tests run without a Worker; code falls back to awaiting the work instead.
declare namespace App {
  interface Locals {
    cfContext?: { waitUntil(promise: Promise<unknown>): void };
  }
}
