# Changelog

All notable changes to lejliczijad.com are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Task IDs in the Git history point to `prd.md`.

## [Unreleased]

### Added

- Project estimate calculator at `/estimate`: a price range computed on the server, an emailed copy,
  shareable URL state and a fallback without JavaScript.
- Web app cost guide at `/guide/web-app-cost`: a PDF sent through a signed download link.
- About and Impressum pages.
- Case studies for Rezervacija, Karamujić Petrol, KP Bau and Limont.
- Promo and educational video service pages, with sample videos.
- Self-hosted client videos, a video player and a Videos filter on `/work`.
- Testimonials and a client logo ring on the home page.
- Links between services, case studies and articles in both directions.
- IndexNow ping after a production deploy.
- Daily limit on form submissions.
- Weekly OWASP ZAP scan of the live site.

### Changed

- Shorter, simpler copy across the portfolio and a refined home page layout.
- Structured data on About now lists areas of expertise, and `/work` describes videos that have no
  project.

### Fixed

- Accessibility, HTML validation and layout shift problems found after launch.
- The hero head still stays within the loading budget, including for touch screens and reduced
  motion.

### Security

- Forms reject invisible and malformed text.
- Rate limits count IPv6 visitors by their /64 network.
- A guide download link signature is accepted in one spelling only.

## [1.0.0] - 2026-12-25

First public release. The domain went live on 2026-12-24.

### Added

- Home page with a WebGL particle vortex and face, quality tiers and support for reduced motion.
- Work index and case studies for Avicena, Aligner, APS Aluminium and Promax Home.
- Service pages for web app development, website development and SEO.
- Contact page with a protected form, email notification and auto-reply, and Cal.com booking.
- Process, FAQ and Lab pages, plus Privacy Policy and Terms.
- Blog templates and RSS feed, ready for the first article.
- Sitemap, canonical URLs, Open Graph images and structured data.
- Analytics, a Content Security Policy and other security headers, and uptime monitoring.

[Unreleased]: https://github.com/ZijadLejlic/lejliczijad-portfolio/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/ZijadLejlic/lejliczijad-portfolio/releases/tag/v1.0.0
