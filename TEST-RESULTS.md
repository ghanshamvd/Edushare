# V3.3 local checks

- Next.js production build, TypeScript and ESLint passed. The Next catch-all route First Load JS estimate changed from 141 kB in V3.2 to 125 kB in V3.3. Homepage CSS files totaled 39,254 bytes before compression versus the previous single 49,149-byte stylesheet. These are build measurements, not hosted load times.
- Chromium homepage checks confirmed no lazy panel chunks or PDF.js worker requests before use. Tested the lazy contact panel, responsive controls, themes and navigation. Run tests/browser-smoke.py with a production server at localhost port 3000 and Playwright Chromium.
- In a separate browser fixture, the worker loaded only on opening a PDF after DOCX, PPTX, DOC, PPT and PNG. A simulated 307 redirect and local HTTP server exposed byte ranges on a 6,079,741-byte PDF. Three 206 responses were observed for the first page. Real storage behavior depends on headers, file structure and browser.
- Run npm run test:db to exercise PostgreSQL-compatible local schema tests, including inbox privacy, follower pages and tied timestamps. Run node tests/paging.mjs after npm run build for cursor requests and the compiled middleware matcher.
- No hosted Supabase or production Vercel measurements, OAuth login, live concurrent inbox or physical device tests. Previous results below refer only to older versions.

# V3.2 checks
- Chromium at 360px with simulated storage and sample files loaded a saved cover without requesting the original. Opening and closing PDF, DOCX, PPTX, synthetic legacy DOC/PPT and PNG triggered one original request per file. PDF next-page control was exercised.
- The homepage browser test checks the typewriter animation, automatic quote change, arrows and responsive widths from 320 to 1440 CSS pixels.
- No hosted Supabase, physical phone or production deployment test. The existing V3.1 database schema is unchanged.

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
