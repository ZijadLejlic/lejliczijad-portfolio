// Git commit the build was made from, injected by `vite.define` in astro.config.ts.
declare const __APP_VERSION__: string;

// Worker bindings (tech.md §9.7), read with `import { env } from 'cloudflare:workers'` in API routes.
// Typed as unknown on purpose: each route narrows a binding with a guard (e.g. `isRateLimiter`), so
// a binding missing from wrangler.jsonc is handled instead of assumed.
declare module 'cloudflare:workers' {
  export const env: Readonly<Record<string, unknown>>;
}
