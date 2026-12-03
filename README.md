# HBDYWI Digital Companion · Volume One

Installable web app (PWA) for *How Bad Do You Want It? Volume One*: Journey · Today (reflection + action
assignment) · MOVE Log · Prayer journal (optional voice-to-text) · Victory Record (print/PDF) · Day 25+.

- `public/`: the app (static, no build step). Serve it anywhere (GitHub Pages, Cloudflare Pages).
- `build_content.py`: regenerates `public/js/content.js` from the published PDF (`~/Downloads/imani/HBDYWI vol 1.pdf`).
  Text is verbatim; input fields per assignment are defined in `FIELDS` there.
- `public/js/config.js`: theme colours, cover, and Supabase keys.
- Without Supabase keys the app runs in "this device only" mode (localStorage).
- With keys: run `supabase/schema.sql`, paste URL + anon key into config.js. That turns on sign-in, cross-device
  sync and row-level security (each reader sees only their own row; TLS in transit, Supabase encryption at rest).

Local test: `cd public && python3 -m http.server 8796` then open http://localhost:8796/

## Notes for Imani
- Day 15 and Day 19 chapters carry the running head "DAY FOURTEEN" / "DAY EIGHTEEN" in the print PDF.
- Day 22 Step 4 refers to a tracker table and an example ("like this:") that are blank in the PDF. The app uses
  Task · Phase · Who · Start · Due · Status columns until she supplies the intended ones.
- Day 3 has no Prayer Journal section in the book, so that day's Prayer tab has no guidance text.

## Access-code lock
The workbook text is published only in encrypted form (`public/js/content.enc.json`). Readers type the
access code once on each device; `?code=HBD-XXXX-XXXX` in a link opens it directly.
- The code lives in `access-code.txt` (not committed). `public/js/content.js` (plain text) is not committed either.
- After `python3 build_content.py`, run `node lock.mjs` to re-encrypt.
- To change the code: edit `access-code.txt`, run `node lock.mjs`, publish. Old codes stop working on every device.
