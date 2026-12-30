// Only real calculator project types are promoted. SEO and AI are available as add-ons.
import type { ProjectType } from '@/data/pricing';

import { ESTIMATE_PATH } from './final-cta';

export const ESTIMATE_PROMOTION = {
  title: 'What would your project cost?',
  lead: 'Answer a few questions about your website, web app, or video to get a price range and estimated timeline, or a starting price for larger projects.',
  note: 'No email required to see your result.',
  action: 'Get an estimate',
} as const;

export function serviceEstimateHref(slug: string): string | null {
  const types: Readonly<Partial<Record<string, ProjectType>>> = {
    'web-app-development': 'web-app',
    'website-development': 'business',
    'promo-videos': 'promo-video',
    'educational-videos': 'edu-video',
  };
  const type = Object.hasOwn(types, slug) ? types[slug] : undefined;
  return type ? `${ESTIMATE_PATH}#type=${type}` : null;
}
