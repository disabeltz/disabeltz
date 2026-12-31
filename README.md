# disabeltz.com

Static site for disabeltz sync licensing. No build step and no dependencies.

```
index.html          home page (tracks list, quote form, about)
styles.css          all styling
app.js              track list, player, quote shortlist, form submit
tracks.json         YOUR catalog (starts empty, the page shows a "new tracks" message)
tracks.sample.json  14 fake tracks for local testing only
audio/              tagged preview MP3s
license.html        license terms (draft, has [CONFIRM] items)
privacy.html        privacy page (draft, has one [CONFIRM] item)
functions/api/inquiry.js   Cloudflare Pages Function: emails each quote request via Resend
tools/make-preview.sh      makes a tagged MP3 preview and adds it to tracks.json
tools/tag.wav              your producer tag
```

## 1. Put it on GitHub and Cloudflare Pages

From this folder:

```bash
git init
git add .
git commit -m "disabeltz.com initial site"
git branch -M main
git remote add origin https://github.com/<you>/disabeltz-site.git
git push -u origin main
```

Every later change goes live with `git add . && git commit -m "message" && git push`.

In Cloudflare: Workers & Pages > Create > Pages > Connect to Git > pick the repo.
Framework preset: None. Build command: leave empty. Output directory: `/` (or leave empty).

## 2. Point disabeltz.com at it

1. In the Pages project: Custom domains > Set up a domain > `disabeltz.com` (add `www.disabeltz.com` too).
2. Cloudflare will ask you to move DNS. Add the domain to Cloudflare (free plan), then at your registrar change the nameservers to the two Cloudflare gives you. The registrar stays where it is.
3. Wait for the domain to show Active. SSL is automatic.

## 3. Turn on the quote form (email)

1. Create a free account at resend.com and add the domain `disabeltz.com`. Add the DNS records it shows in Cloudflare DNS and wait for it to verify.
2. Create an API key in Resend.
3. In the Pages project: Settings > Variables and secrets, add (Production):
   - `RESEND_API_KEY` (as a secret): the key
   - `FROM_EMAIL`: `disabeltz <quotes@disabeltz.com>`
   - `TO_EMAIL`: `disabeltz@gmail.com`
4. Redeploy (push any commit), then send yourself a test request from the live site.

Until these are set, the form shows an error. Replies go to the sender because `reply_to` is set to their email.

## 4. Add a track

Put the finished beat (wav or mp3) anywhere, then from this folder:

```bash
bash tools/make-preview.sh "/path/to/Open Road Ember.wav" "Open Road Ember" 98 Uplifting
git add . && git commit -m "Add Open Road Ember" && git push
```

That levels the beat, mixes your tag in once at the start, writes `audio/open-road-ember.mp3` and adds the entry to `tracks.json`. Needs `ffmpeg` and `node` installed. Moods become the filter buttons automatically. Re-running with the same title replaces the track.

Keep the untagged masters, instrumentals and stems out of this repo. They are sent by hand after a deal.

## 5. Test locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/?sample=1` to see the 14 sample tracks (the sample switch only works on localhost). The form needs the Cloudflare function, so it only works on the deployed site, or with `npx wrangler pages dev .`.

## Before launch checklist

- Search `license.html` and `privacy.html` for `[CONFIRM` and fill each one in. Have a music attorney review both pages.
- Delete `tracks.sample.json` (optional, it is harmless but unused in production).
- Add `og.png` (1200x630) and an `og:image` meta tag in `index.html` if you want a link preview image.

## Later

- Sanity dashboard for uploading tracks without the command line.
- Store inquiries in a list as well as email.
- Cloudflare Turnstile on the form if spam shows up.
- Privacy-friendly analytics (then update `privacy.html`).
