# EduShare 3.3

## Supabase update before deployment

Backup lo. Supabase SQL Editor mein apne current database ke hisaab se files isi order mein run karo. Har SQL file alag run karo aur error par ruk jao.

- Existing V3.1 or V3.2 → sirf supabase/upgrade-v3.3.sql
- Existing V3 → upgrade-v3.1.sql phir upgrade-v3.3.sql
- Existing V2 → upgrade-v3.sql phir upgrade-v3.1.sql phir upgrade-v3.3.sql
- Fresh empty database → schema.sql phir V2 wali teeno upgrade files

Existing database par schema.sql dobara mat chalana. V3.2 ke liye separate migration nahi thi. V3.3 adds indexes and two read functions. Old app functions remain available.

## Local setup and Vercel

Apni existing .env.local rakho. ZIP ke edushare folder mein package.json ke paas file honi chahiye. Existing Git repo mein apni custom edits preserve karo. Vercel project aur environment settings same rakho.

1. Node 22.13+ or 24 LTS recommended. From the directory containing package.json run:

       npm ci
       npm run dev

2. Open http://localhost:3000. Release check: stop dev, then npm run build and npm start. On Vercel keep existing env vars, commit source + public assets + lockfile, and redeploy. Never stage node_modules, .next or .env.local.

## Preview settings

- New uploads have a public thumbnail checkbox. A visitor can see and save this image without login. Disable it for sensitive material. The first page of a PDF or a scaled photo is rendered in your browser. DOCX/PPTX and older DOC/PPT show extracted text, not exact Office layout. Encrypted, image-only or unusual Office files can require downloading the original.
- Resource pages show a saved cover if available. For older uploads without a cover, the owner can use My uploads → resource → Open PDF (or the corresponding file type) → Publish public thumbnail. Only publish content suitable for public viewing. Reload the library to see the new cover.
- The reader fetches the original after a verified member taps Open or the cover. Close file returns to the cover. Download file remains separate. Views still count unique verified visits to the resource page.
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

## V3.3 test checklist

- Check the homepage and open a document. Browsing uses saved thumbnails. PDF.js starts on PDF open or when generating a PDF thumbnail during upload. Range reads depend on the storage response and CORS headers. The API redirects to private signed URLs with a 120 second lifetime. Avoid public caching of redirects.
- For production measurements use npm run build and npm start. In DevTools Network verify that edu-pdf.worker.min.mjs is absent on the homepage. For a large PDF inspect HTTP 206 responses from Storage. If the host lacks range support, expect a full transfer.
- Use Next and Previous on the library, profile, uploads and history pages. The order uses a timestamp or the chosen score plus a unique ID. Live rankings can change between requests.
- More chats and Older messages fetch additional pages. Search and Unread filter loaded conversations. Use More chats to include older contacts. Verify both directions with two test accounts and check that a third account cannot access them.
