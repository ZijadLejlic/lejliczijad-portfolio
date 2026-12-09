// Element map for the MDX body of a case study (P1.WORK.03): `<Content components={...} />`.
// Plain Markdown elements become the site's components, so headings, paragraphs and lists get the
// type scale and the FX text shield (P1.FX.12), and links get the internal/external rules of Link.

import Link from '@/components/ui/Link.astro';

import H2 from './mdx/H2.astro';
import H3 from './mdx/H3.astro';
import Ol from './mdx/Ol.astro';
import P from './mdx/P.astro';
import Ul from './mdx/Ul.astro';

export const CASE_STUDY_MDX_COMPONENTS = { h2: H2, h3: H3, p: P, ul: Ul, ol: Ol, a: Link };
