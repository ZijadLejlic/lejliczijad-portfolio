// Element map for the MDX body of a post (P2.BLOG.02). Everything else is plain Markdown inside
// <Prose> (headings, lists, quotes, code); only links get the internal/external rules of Link,
// as tech.md §5 suggests.

import Link from '@/components/ui/Link.astro';

export const POST_MDX_COMPONENTS = { a: Link };
