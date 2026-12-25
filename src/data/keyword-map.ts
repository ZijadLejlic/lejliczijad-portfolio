// Keyword map (P2.SEO.02, docs/seo/keyword-map.md): one primary keyword per page and no keyword on
// two pages, so no two pages compete for the same query. The service rows mirror
// docs/seo/keywords.md §3; a unit test checks the map for duplicates and the case study rows
// against the `seo.keywords` in src/content/projects.

export interface PageKeywords {
  /** Root-relative path of the page, as in the site map. */
  path: string;
  /** Page type, to read the map by group. */
  kind: 'home' | 'about' | 'listing' | 'service' | 'case-study' | 'lab' | 'contact';
  /** The one query this page is meant to win. */
  primary: string;
  /** Supporting queries, at most 5 per page. */
  secondary: readonly string[];
  /** The page has no file yet; its row only reserves the keywords. */
  reserved?: true;
}

export const KEYWORD_MAP: readonly PageKeywords[] = [
  {
    path: '/',
    kind: 'home',
    primary: 'full-stack developer',
    secondary: ['hire freelance web app developer', 'Zijad Lejlić'],
  },
  {
    path: '/about',
    kind: 'about',
    primary: 'web developer from Bosnia and Herzegovina',
    secondary: ['remote web developer in CET timezone'],
    reserved: true,
  },
  {
    path: '/work',
    kind: 'listing',
    primary: 'web development case studies',
    secondary: ['web developer portfolio', 'website case studies'],
  },
  {
    path: '/work/avicena',
    kind: 'case-study',
    primary: 'dental clinic management software',
    secondary: [
      'clinic management software developer',
      'patient records web app',
      'dental clinic website',
      'PZU Avicena',
    ],
  },
  {
    path: '/work/aps-aluminium',
    kind: 'case-study',
    primary: 'aluminum manufacturer website',
    secondary: [
      'PVC windows and doors company website',
      'fence and gate manufacturer website',
      'APS Aluminium',
    ],
  },
  {
    path: '/work/promax-home',
    kind: 'case-study',
    primary: 'chair manufacturer website',
    secondary: ['website with product catalog', 'Webflow product catalog website', 'Promax Home'],
  },
  {
    path: '/work/aligner',
    kind: 'case-study',
    primary: 'clear aligner website',
    secondary: ['clear aligner landing page', 'orthodontic landing page design', 'Avicena Aligner'],
  },
  {
    path: '/work/karamujic-petrol',
    kind: 'case-study',
    primary: 'gas station management software',
    secondary: [
      'fuel station management system',
      'fuel stock and debt tracking software',
      'Karamujić Petrol',
    ],
    reserved: true,
  },
  {
    path: '/work/limont',
    kind: 'case-study',
    primary: 'sheet metal company website',
    secondary: [
      'invoicing system for small business',
      'delivery note and invoice PDF generator',
      'Limont',
    ],
    reserved: true,
  },
  {
    path: '/work/kp-bau',
    kind: 'case-study',
    primary: 'construction company management software',
    secondary: ['construction company website', 'fleet and material stock tracking app', 'KP Bau'],
    reserved: true,
  },
  {
    path: '/work/rezervacija',
    kind: 'case-study',
    primary: 'salon booking web app',
    secondary: [
      'salon appointment booking platform',
      'web version of a mobile booking app',
      'Rezervacija',
    ],
    reserved: true,
  },
  {
    path: '/blog',
    kind: 'listing',
    primary: 'web development blog',
    secondary: ['custom web software costs', 'booking system development'],
  },
  {
    path: '/lab',
    kind: 'listing',
    primary: 'WebGL experiments',
    secondary: ['interactive WebGL demos'],
  },
  {
    path: '/lab/face-scan-explained',
    kind: 'lab',
    primary: 'face scan to point cloud',
    secondary: ['three.js point cloud shader', 'Polycam scan to WebGL'],
  },
  {
    path: '/contact',
    kind: 'contact',
    primary: 'book a call with Zijad Lejlić',
    secondary: ['web developer consultation call'],
  },
  // Services (docs/seo/keywords.md §3). A row stays reserved until its page exists (P2.SRV.*).
  {
    path: '/services/web-app-development',
    kind: 'service',
    primary: 'custom web application development',
    secondary: [
      'MVP web app development',
      'SaaS web application developer',
      'custom business software development',
      'web app development for startups',
    ],
  },
  {
    path: '/services/website-development',
    kind: 'service',
    primary: 'freelance web developer',
    secondary: [
      'business website development',
      'website developer for small business',
      'custom website design and development',
      'english speaking web developer Germany',
      'freelance web developer UK',
    ],
  },
  {
    path: '/services/promo-videos',
    kind: 'service',
    primary: 'promo video production',
    secondary: [
      'product promo video for software',
      'SaaS explainer video',
      'app promo video',
      'startup product launch video',
      'website promo video',
    ],
    reserved: true,
  },
  {
    path: '/services/educational-videos',
    kind: 'service',
    primary: 'educational video production',
    secondary: [
      'e-learning video production',
      'online course video production',
      'training video production for companies',
      'instructional video series',
      'screencast tutorial video production',
    ],
    reserved: true,
  },
  {
    path: '/services/seo',
    kind: 'service',
    primary: 'technical SEO services',
    secondary: [
      'freelance SEO consultant',
      'technical SEO audit',
      'SEO for small business websites',
      'Core Web Vitals optimization',
      'structured data schema markup service',
    ],
  },
  {
    path: '/services/ai-integration',
    kind: 'service',
    primary: 'AI integration services',
    secondary: [
      'LLM integration services',
      'OpenAI API integration',
      'RAG chatbot development',
      'add AI to existing web app',
      'AI automation for small business',
    ],
    reserved: true,
  },
];
