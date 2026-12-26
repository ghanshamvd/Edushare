# V3.1 local checks
- Production build, TypeScript and lint passed.
- npm run test:db exercised both upgrades, duplicate views, verified likes, owner-only lists and both directions of follow relationships with local PostgreSQL-compatible fixtures.
- Chromium tested the homepage carousel, theme and navigation. Profile and resource list components used simulated API responses at 320, 360, 390, 430, 768 and 1280 CSS pixels. All five lists opened and closed, with profile link checks and pagination through 36 followers.
- No live Supabase, production deployment or physical phone tests. See START-HERE.md for the two-account verification steps.

# V3 checks
- Next.js production build, TypeScript, ESLint and npm ci dry run passed locally.
- Local PostgreSQL-compatible tests (npm run test:db) ran the V2 schema and V3 upgrade with stub Auth/Storage schemas. Checked original file protection, public thumbnail visibility, cross-user write denial, private account fields, follows, private messages, feedback and admin visibility.
- Browser component tests with local data: PDF first page and page navigation, PNG, DOCX, PPTX thumbnails and readers; synthetic legacy DOC/PPT streams for fallback extraction. Checked crop application and profile menu. Tested contact and chat submission with simulated HTTP responses. Checked viewport widths 320, 390, 768, 1280. These fixtures are not included as production routes.
- Live Supabase, real Office compatibility, OAuth/email, actual file persistence, phone hardware and deployment were not tested. Follow START-HERE.md for hosted checks.
