// Demo posts for the Blog listing harness at /_dev/blog (P2.BLOG.01): enough of them for a second
// page of twelve, with a few shared tags. Demo content only: no real article, number or quote.
import calendar from '../case-study/images/screen-calendar.png';
import dashboard from '../case-study/images/screen-dashboard.png';

import type { ListedPost } from '@/components/blog/listing';

const TAG_SETS = [['demo', 'web-apps'], ['demo'], ['booking', 'web-apps'], ['demo', 'booking']];

export const DEMO_POSTS: ListedPost[] = Array.from({ length: 14 }, (_, index) => ({
  slug: `demo-post-${index + 1}`,
  title:
    index === 0
      ? 'Demo post with a very long title that has to wrap on a narrow screen without overflowing'
      : `Demo post ${index + 1}`,
  description: 'Demo description of the post, shown under the title on the card.',
  // One day apart, newest first.
  publishedAt: new Date(Date.UTC(2026, 11, 14 - index)),
  tags: TAG_SETS[index % TAG_SETS.length] ?? [],
  cover: index % 2 === 0 ? dashboard : calendar,
  coverAlt: 'Demo screenshot with placeholder content',
  minutes: 3 + (index % 5),
}));
