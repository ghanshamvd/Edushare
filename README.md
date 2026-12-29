# EduShare 3.3
Read START-HERE.md before deploying. Existing V3.1 or V3.2 installations must apply supabase/upgrade-v3.3.sql. Follow the ordered migrations there for earlier versions or fresh setups. The release notes take priority over historical setup details.

# EduShare 2.0
A fresh Next.js / React / TypeScript / Tailwind CSS project for a student and research resource library. PostgreSQL, Auth and file storage use Supabase. No previous EduShare code or fake live data is included.

## Start locally (Windows)

Install Node.js **22.13+ or 24 LTS**, then extract the ZIP and open the `edushare` folder in VS Code. From its terminal:

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. The UI loads even before Supabase is connected and displays a database setup notice instead of invented resources. Real signup, upload and other database functions need the steps below.

### 1. Only for a fresh installation, create a NEW Supabase project
Go to https://supabase.com/dashboard and create a free project near your users. **Do not run this schema against your old EduShare database**; it creates new tables and is not a migration for the old ZIP. If you need the old data, back up and migrate it separately.

In SQL Editor open a new query, paste the whole `supabase/schema.sql` file, and click Run once. Next run supabase/upgrade-v3.sql, supabase/upgrade-v3.1.sql and supabase/upgrade-v3.3.sql once each. It creates the tables, indexes, automatic profiles, grants, RLS, private resource and public avatar buckets. Check the result for errors. No service-role key is required.

### 2. Connect the application

In VS Code copy `.env.example` to `.env.local` (PowerShell: `Copy-Item .env.example .env.local`). Set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-public-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Copy the exact project URL and public **publishable** key from Supabase Connect or Project Settings / API Keys. The legacy anon key works too. Never use a secret/service-role key or database password in this file. Restart the development server after editing environment variables.

### 3. Configure email and Google authentication

In Supabase Authentication:
- Enable Email provider and email confirmation. Set Site URL to `http://localhost:3000` while developing.
- In URL Configuration add `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/callback?next=**`, and the exact production equivalents later. The application only accepts internal next paths.
- Under Email Templates, update **Confirm signup** to contain this link:
  `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/">Confirm my email</a>`
- Update **Reset password** to contain:
  `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Reset password</a>`
  These token-hash routes allow verification even from another browser. Use a Site URL matching your active environment. See https://supabase.com/docs/guides/auth/auth-email-templates and https://supabase.com/docs/guides/auth/redirect-urls.
- Google: create a Google Cloud OAuth web application (configure consent screen and test users if in testing mode). Set the authorized redirect URI to the exact Supabase callback URI displayed in Authentication > Providers > Google (typically `https://PROJECT_REF.supabase.co/auth/v1/callback`). Put the Google client ID and secret only into the Supabase Google provider settings; enable provider. Login to the application via Continue with Google. For an external production audience use the appropriate Google OAuth publishing configuration. https://supabase.com/docs/guides/auth/social-login/auth-google
- Hosted default Supabase email delivery is restricted/rate-limited; configure compatible custom SMTP for public email verification or start with Google OAuth. Never assume default email delivery is production-ready. See https://supabase.com/docs/guides/auth/auth-smtp.

### 4. Local acceptance checks (requires your live project)
Create two accounts using different emails.
1. Browse public resource metadata logged out. Visit upload/download -> sign in.
2. Verify signup email, log in, toggle light/dark, sign out; test Google and password recovery.
3. As account A upload a small PDF, DOCX, PPTX and JPG. Check the list/search, preview (PDF/images), download, and edit metadata.
4. As account B download, bookmark, like, comment and message A. Try editing A's resource via direct URL; it must be denied.
5. As A reply, edit the profile/photo and inspect notifications. Confirm a logged-out user cannot access the private original file.
6. As account B report A's resource. Set up an admin account as below, dismiss or unpublish the resource, check guest access disappears.
7. Delete a resource as its owner and ensure the private file is removed. Test mobile layout.

### 5. Optional moderation admin

After your own account is verified, copy your **user UUID** from Supabase Authentication > Users. In SQL Editor run:

```sql
insert into public.admins(user_id) values ('YOUR-USER-UUID');
```

Refresh. The moderation navigation appears only for admins. Reports can be dismissed or the resource unpublished; an audit entry is recorded. Unpublishing preserves the file for investigation; periodically clean up storage using authorized admin tooling. Do not add untrusted users to admins.

## GitHub + Vercel

Run:

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```

Then create a GitHub repository and push from this folder:

```bash
git init
git add .
git commit -m "EduShare fresh launch"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

Import the repository at https://vercel.com/new. Select Next.js and set the three variables from .env.example (use your actual production Vercel URL for NEXT_PUBLIC_SITE_URL). Do not commit .env.local. Deploy, then update the Supabase Site URL and allowed redirects to your deployed URL; keep localhost in the allowlist if still developing. Set the production email templates as above. Google OAuth's redirect URI is the Supabase callback, not your Vercel domain.

## Features and decisions
- Public searchable resource metadata and public profile; verified login for original file preview/download, posting, likes and bookmarks.
- Direct upload to Supabase, avoiding Vercel request-body limits. The form displays upload stages, not byte-level percentage; large uploads may benefit from resumable upload support. Documents up to 20 MB; images up to 5 MB. Edit metadata and delete by owner only. PDF and image previews, Word/PPT text extraction and downloadable originals.
- SQL full-text search across title/description/subject/category/course/university/language/tags, filtering, pagination, ordering, resource cards and grid/list view.
- Profile photo, name, username, bio and institution. Email is kept in Supabase Auth; not in public profile tables.
- Private one-to-one messages and automatic refresh, comments/replies, notifications, bookmarks, download history, like/view/download counts.
- Download and view counters count unique verified accounts, not every request. Downloads made directly through permitted Storage APIs can bypass counting; these counts are not billing-grade analytics.
- Admin report moderation and logs; unpublishes rather than permanently deleting a reported resource.
- SSR and server-side filters; no mock resources, external fonts or heavy animation framework. Theme icons are both rendered on server and client; CSS controls visibility so the previous hydration mismatch is avoided.

## Limits and known remaining work
This is a functional launch candidate, not a production security audit. Test real Supabase and Google on your own accounts before public use. The SQL harness uses local PostgreSQL-compatible stubs for Auth/Storage; it does not test real Supabase APIs, OAuth, email or storage validation. The browser smoke tests use an unconfigured local application. No production performance score is claimed.
- File extensions and Storage MIME limits are checked, but content malware scanning / antivirus and scalable anti-spam/rate limiting are not implemented. Do not allow untrusted public uploads until these are added and tested. Add CAPTCHA and provider rate limits as appropriate.
- Message UI polls every eight seconds for visible chats and supports read status. No user blocking, account suspension, advanced admin analytics, or automatic copyright detection.
- Resource edit changes metadata only; to replace the actual attached file, delete and upload a corrected resource.
- Public posts/photos are visible to guests; users should not place personal contact information in public text fields.
- Free plans are not unlimited: Supabase free plan currently includes 1 GB of file storage and 500 MB database; see https://supabase.com/pricing for current egress/auth quotas and inactivity terms. Vercel Hobby is restricted to personal/non-commercial use: https://vercel.com/legal/terms. Public usage may require a paid plan or different hosting.
- Signed links temporarily grant file access. Preview is not DRM; a user who can access a file can save it.

## Troubleshooting
- 400 on password token endpoint: inspect the actual Network response; wrong password, unconfirmed email or provider configuration can cause errors.
- No rows: verify the new schema ran successfully, confirm users and upload a resource.
- 403 upload: verify the email, check the profile trigger and Storage bucket policies.
- OAuth redirect error: compare the Supabase provider callback, Google console redirect, Supabase URL allowlist and current origin exactly.
- Restart after .env.local edits. If compilation cache is corrupted, stop dev and run `Remove-Item -Recurse -Force .next` in PowerShell, then `npm run dev`.

## Local test commands
`npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:db` (local SQL smoke test).

Optional browser smoke test: install Python Playwright and Chromium (`pip install playwright`, `python -m playwright install chromium`), run the app with **no .env.local** on port 3000, then `python tests/browser-smoke.py`. It checks public UI, theme persistence, grid/list navigation, protected upload redirect and responsive menu; it is intentionally not an end-to-end live Supabase test.
