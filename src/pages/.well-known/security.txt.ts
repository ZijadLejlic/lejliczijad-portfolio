import type { APIRoute } from 'astro';

import { site } from '@/data/site';
import { buildSecurityTxt } from '@/lib/seo/security-txt';

// Prerendered at build; the expiry date is counted from the build, so each deploy renews it.
export const GET: APIRoute = () =>
  new Response(buildSecurityTxt({ siteUrl: site.url, email: site.email, now: new Date() }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
