# disabeltz.com

Static site on a Cloudflare Worker. No build step and no dependencies.

```
wrangler.jsonc        Worker config (name must match the Worker in Cloudflare: "disabeltz")
src/index.js          Worker code: only handles POST /api/inquiry (emails quote requests via Resend)
public/               the website itself, served directly by Cloudflare
  index.html            home page (tracks list, quote form, about)
  styles.css, app.js    styling and behavior
  tracks.json           YOUR catalog (starts empty, the page shows a "new tracks" message)
  tracks.sample.json    14 fake tracks for local testing only
  audio/                tagged preview MP3s
  license.html          license terms (draft, has [CONFIRM] items)
  privacy.html          privacy page (draft, has one [CONFIRM] item)
tools/make-preview.sh   makes a tagged MP3 preview and adds it to public/tracks.json
tools/tag.wav           your producer tag (not published, only used by the script)
```

## Deploy (Cloudflare Workers + GitHub)

1. Push this folder to your GitHub repo (commands below). Cloudflare rebuilds on every push.
2. Cloudflare dashboard > Workers & Pages > your `disabeltz` Worker > **Settings > Build**: deploy command `npx wrangler deploy`, build command empty.
3. Open `https://disabeltz.disabeltz.workers.dev` to confirm it is up.
4. **Settings > Domains & Routes > Add > Custom domain**: add `disabeltz.com`, then `www.disabeltz.com`. A hostname cannot have an old A, AAAA or CNAME record in Cloudflare DNS, so delete those first (keep MX, TXT and NS records).
5. Quote form (Resend): add and verify `disabeltz.com` in Resend (put its DNS records in Cloudflare DNS), create an API key, then in the Worker **Settings > Variables and secrets** add:
   - `RESEND_API_KEY` (secret): the key
   - `FROM_EMAIL`: `disabeltz <quotes@disabeltz.com>`
   - `TO_EMAIL`: `disabeltz@gmail.com`
6. Push any commit (or click Retry build) so the new settings are picked up, then send a test request from the live site.

### Replacing the files in your repo with this version

From your local repo folder (the one with the hidden `.git` folder):

1. Delete everything in it **except** the `.git` folder.
2. Copy the contents of this folder into it.
3. Then:

```bash
git add -A
git commit -m "Restructure for Cloudflare Workers"
git push
```

`git add -A` also records the deleted old files.

## Add a track

```bash
bash tools/make-preview.sh "/path/to/Open Road Ember.wav" "Open Road Ember" 98 Uplifting
git add -A && git commit -m "Add Open Road Ember" && git push
```

That levels the beat, mixes your tag in once at the start, writes `public/audio/open-road-ember.mp3` and adds the entry to `public/tracks.json`. Needs `ffmpeg` and `node` installed. Moods become the filter buttons automatically. Re-running with the same title replaces the track. Keep untagged masters, instrumentals and stems out of this repo.

## Test locally

```bash
cd public && python3 -m http.server 8000
```

Open `http://localhost:8000/?sample=1` to see the 14 sample tracks (the sample switch only works on localhost). The form needs the Worker, so test it on the live site, or run `npx wrangler dev` from this folder.

## Before launch

- Search `public/license.html` and `public/privacy.html` for `[CONFIRM` and fill each one in. Have a music attorney review both pages.
- Optional: add a 1200x630 `og.png` and an `og:image` meta tag in `public/index.html` for link previews.

## Later

- Sanity dashboard for uploading tracks without the command line.
- Store inquiries in a list as well as email.
- Cloudflare Turnstile on the form if spam shows up.
- Privacy-friendly analytics (then update `privacy.html`).
