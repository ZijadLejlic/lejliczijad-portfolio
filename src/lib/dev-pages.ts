// Dev-only pages: the component gallery at /_dev/ui (P1.DS.08, P1.DS.26) and the renderer harness
// at /_dev/fx (P1.FX.05), the cursor harness at /_dev/cursor (P1.FX.16) and the View Transitions
// harness at /_dev/transitions/one|two (P1.LAY.07) and the lifecycle harness at
// /_dev/lifecycle/one|two (P1.LAY.08), the placeholder head at /_dev/face (P1.FACE.02) and the
// text shield harness at /_dev/shield (P1.FX.12), the full case study harness at /_dev/case-study
// (P1.WORK.03), the short case study harness at /_dev/case-study-short/site|video (P1.WORK.04), the Blog listing harness at /_dev/blog/[view] (P2.BLOG.01), the article harness at /_dev/post (P2.BLOG.02), the service page harness at /_dev/service (P2.SRV.02), the Work listing harness at /_dev/work (P1.WORK.01) and the smooth scroll harness
// at /_dev/smooth-scroll/one|two (P1.LAY.10).
//
// Astro never routes files whose name starts with `_`, so `src/pages/_dev/*.astro` produce no page
// on their own. astro.config.ts injects them as routes only when `shouldServeDevPages()` says so,
// which keeps them out of the production build entirely (nothing to hide, nothing in dist/).

export interface DevPage {
  pattern: string;
  entrypoint: string;
}

export const DEV_PAGES: readonly DevPage[] = [
  { pattern: '/_dev/ui', entrypoint: './src/pages/_dev/ui.astro' },
  { pattern: '/_dev/fx', entrypoint: './src/pages/_dev/fx.astro' },
  { pattern: '/_dev/face', entrypoint: './src/pages/_dev/face.astro' },
  { pattern: '/_dev/shield', entrypoint: './src/pages/_dev/shield.astro' },
  { pattern: '/_dev/cursor', entrypoint: './src/pages/_dev/cursor.astro' },
  { pattern: '/_dev/transitions/[page]', entrypoint: './src/pages/_dev/transitions.astro' },
  { pattern: '/_dev/lifecycle/[page]', entrypoint: './src/pages/_dev/lifecycle.astro' },
  { pattern: '/_dev/case-study', entrypoint: './src/pages/_dev/case-study.astro' },
  {
    pattern: '/_dev/case-study-short/[variant]',
    entrypoint: './src/pages/_dev/case-study-short.astro',
  },
  { pattern: '/_dev/blog/[view]', entrypoint: './src/pages/_dev/blog.astro' },
  { pattern: '/_dev/post', entrypoint: './src/pages/_dev/post.astro' },
  { pattern: '/_dev/service', entrypoint: './src/pages/_dev/service.astro' },
  { pattern: '/_dev/work', entrypoint: './src/pages/_dev/work.astro' },
  // Not published yet (P2.LEAD.03): the real URL, but only in dev and previews until /api/lead can
  // send the guide. The page says how to publish it.
  { pattern: '/guide/web-app-cost', entrypoint: './src/pages/_guide/web-app-cost.astro' },
  // Not published yet (P2.EST): only the first step of the calculator is built.
  { pattern: '/estimate', entrypoint: './src/pages/_estimate/index.astro' },
  { pattern: '/_dev/smooth-scroll/[page]', entrypoint: './src/pages/_dev/smooth-scroll.astro' },
];

type AstroCommand = 'dev' | 'build' | 'preview' | 'sync';

/**
 * Dev pages are served by `astro dev` and built into preview deploys (so PR previews show the
 * gallery), never into production. Fails closed: an unknown or missing deploy env is treated as
 * production.
 */
export function shouldServeDevPages(command: AstroCommand, deployEnv: string | undefined): boolean {
  if (command === 'dev') return true;
  return deployEnv === 'development' || deployEnv === 'preview';
}
