# EduShare 3.1

## Existing V3
1. Backup lo. Naya ZIP extract karo, edushare folder mein apni existing .env.local copy karo. Git repo mein merge karte waqt .git aur apni local changes preserve karo.
2. Supabase SQL Editor mein sirf supabase/upgrade-v3.1.sql ek baar run karo. Existing database par schema.sql dobara mat chalao.
3. Neeche steps 4 aur 5 follow karo.

## Existing V2 or empty project

1. Apne current project ka backup lo. GitHub repo mein existing .git aur .env.local ko preserve karo. ZIP extract karke edushare folder open karo. Existing project mein custom changes nahi hain to src, public, supabase, tests, package.json, package-lock.json aur eslint.config.mjs copy karo. Custom edits hain to pehle diff/merge karo.
2. V2 par pehle supabase/upgrade-v3.sql aur phir supabase/upgrade-v3.1.sql run karo. Fresh EMPTY project par pehle supabase/schema.sql aur phir dono upgrades isi order mein run karo.
3. Same Supabase URL, publishable key aur site URL wali .env.local rakho. Google login settings same rahengi. No secret keys in GitHub.
4. Node 22.13+ or 24 LTS recommended. From the directory containing package.json run:

       npm ci
       npm run dev

5. Open http://localhost:3000. Release check: stop dev, then npm run build and npm start. On Vercel keep existing env vars, commit source + public assets + lockfile, and redeploy. Never stage node_modules, .next or .env.local.

## Preview settings

- New uploads have a public thumbnail checkbox. A visitor can see and save this image without login. Disable it for sensitive material. The first page of a PDF or a scaled photo is rendered in your browser. DOCX/PPTX and older DOC/PPT show extracted text, not exact Office layout. Encrypted, image-only or unusual Office files can require downloading the original.
- Previously uploaded files are preserved. For existing files, open My uploads → open the resource → Publish public thumbnail. Only the owner can publish. Until then, verified viewers get local previews for files up to 2 MB when scrolled into view. Larger files open on their own page. Downloads and full previews require verified accounts. A preview and a download both consume bandwidth.
- Keep public/edu-pdf.worker.min.mjs paired with the locked pdfjs-dist version. If upgrading pdfjs-dist, copy its matching build/pdf.worker.min.mjs into this public filename. The bundled worker license is public/pdfjs-LICENSE.txt.

## Accounts, contact and chat

- Tap your top-right avatar → My profile, Personal info & settings or Logout. Choose photo, adjust position, zoom/rotate, apply crop, then Save changes. Re-cropping an existing photo uses the saved version. Choose the original again for a wider crop.
- Public profiles show uploads, bio, institution, education and social counts. The follow graph is public. Private phone, birthday, language and gender are in account_details under owner-only policies. Login email stays in Supabase Auth.
- Messages are text-only with last-message snippets, search, All/Unread, timestamps and read status. Active tabs check every 8 seconds. The inbox uses the latest 250 messages and each open thread shows the latest 150. If you need older conversations, they remain stored. No calling or attachment service is included.
- Contact us → WhatsApp/email open direct links. The grievance, question and suggestion form saves to Supabase public.feedback. It does not send email. Review the latest 100 in /admin using the admin instructions in README.md, or use Supabase Table Editor → feedback. Only admins can read submitted messages via the app. The form is publicly writable. Add anti-spam controls before a large public rollout.
- Confirm the footer LinkedIn URL and public support details before publishing. The footer and contact page live in src/components/Shell.tsx and src/components/Community.tsx.

## Final live checks

Test two verified accounts. Confirm profile photo visibility, follow/unfollow, message privacy, read status, and thumbnail visibility in an incognito window. Submit a test suggestion and check the admin inbox. The packaged tests use local data and cannot confirm your hosted Supabase policies or email setup.

## Check the upgrade
Use two verified accounts. Open, like and request a download of account A's resource as B. Follow A. Reload as A, tap each count and check B's profile. As B, verify that viewer and downloader lists are locked. Check the two profiles for reciprocal follower and following links. A download records the request, not successful file transfer. Repeated opens and downloads by one account count once. Anonymous activity has no name. Existing activity rows are included, so tell members about the visibility change before rollout. No private contact fields are returned.
