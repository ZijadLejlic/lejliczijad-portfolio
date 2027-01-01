// Where `astro build` writes since @astrojs/cloudflare 15 (ADR-026). The path is fixed by
// Cloudflare's Build Output layout; Astro's `outDir` does not move it.

import { join } from 'node:path';

/** Everything `cf deploy --prebuilt` uploads: the pages and the Worker bundle. */
export const BUILD_OUTPUT_DIR = join('.cloudflare', 'output', 'v1');

/** Built pages and static assets, served as they are. */
export const CLIENT_DIR = join(BUILD_OUTPUT_DIR, 'workers', 'default', 'assets');
