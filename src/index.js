// Cloudflare Worker entry.
// Static files in /public are served by Cloudflare directly. Only /api/* runs this code
// (see run_worker_first in wrangler.jsonc).
//
// POST /api/inquiry emails each quote request to you through Resend.
// Required settings (Worker > Settings > Variables and secrets):
//   RESEND_API_KEY  (secret)  API key from resend.com
//   FROM_EMAIL                e.g.  disabeltz <quotes@disabeltz.com>   (domain must be verified in Resend)
//   TO_EMAIL                  the inbox that receives inquiries

const LIMITS = { name: 120, email: 160, company: 160, project: 60, term: 120, territory: 120, budget: 120, usage: 3000 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const clean = (v, max) => String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s+/g, ' ');
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function handleInquiry(request, env) {
  // Same-site requests only.
  const origin = request.headers.get('Origin');
  if (origin) {
    let ok = false;
    try { ok = new URL(origin).host === new URL(request.url).host; } catch (e) { /* ignore */ }
    if (!ok) return json({ error: 'Request not allowed.' }, 403);
  }

  let data;
  try { data = await request.json(); } catch (e) { return json({ error: 'Invalid request.' }, 400); }
  if (!data || typeof data !== 'object') return json({ error: 'Invalid request.' }, 400);

  // Spam traps: hidden field filled in, or form submitted implausibly fast. Pretend success.
  if (data.website || (typeof data.t === 'number' && data.t < 2500)) return json({ ok: true });

  const f = {
    name: oneLine(data.name, LIMITS.name),
    email: oneLine(data.email, LIMITS.email),
    company: oneLine(data.company, LIMITS.company),
    project: oneLine(data.project, LIMITS.project),
    term: oneLine(data.term, LIMITS.term),
    territory: oneLine(data.territory, LIMITS.territory),
    budget: oneLine(data.budget, LIMITS.budget),
    usage: clean(data.usage, LIMITS.usage),
  };
  const tracks = (Array.isArray(data.tracks) ? data.tracks : []).slice(0, 40).map((t) => oneLine(t, 120)).filter(Boolean);

  if (!f.name) return json({ error: 'Please add your name.' }, 400);
  if (!EMAIL_RE.test(f.email)) return json({ error: 'Please add a valid email.' }, 400);

  if (!env.RESEND_API_KEY || !env.FROM_EMAIL || !env.TO_EMAIL) {
    return json({ error: 'The form is not configured yet.' }, 500);
  }

  const lines = [
    ['Name', f.name], ['Email', f.email], ['Company', f.company], ['Project type', f.project],
    ['Term', f.term], ['Territory', f.territory], ['Budget', f.budget],
    ['Tracks', tracks.length ? tracks.join(', ') : 'General inquiry'],
  ];
  const text = lines.map(([k, v]) => `${k}: ${v || '-'}`).join('\n') + `\n\nUsage and media:\n${f.usage || '-'}\n`;
  const html =
    '<table style="font-family:system-ui,sans-serif;font-size:15px;border-collapse:collapse">' +
    lines.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#666">${esc(k)}</td><td style="padding:4px 0">${esc(v || '-')}</td></tr>`).join('') +
    '</table>' +
    `<p style="font-family:system-ui,sans-serif;font-size:15px;white-space:pre-wrap"><strong>Usage and media</strong>\n${esc(f.usage || '-')}</p>`;

  const subject = `Quote request: ${tracks.length ? tracks.length + (tracks.length === 1 ? ' track' : ' tracks') : 'general'} from ${f.name}`.slice(0, 150);

  let res;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.FROM_EMAIL, to: [env.TO_EMAIL], reply_to: f.email, subject, text, html }),
    });
  } catch (e) {
    return json({ error: 'Could not send right now.' }, 502);
  }
  if (!res.ok) return json({ error: 'Could not send right now.' }, 502);
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/inquiry') {
      if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
      return handleInquiry(request, env);
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    // Everything else is a static file.
    return env.ASSETS.fetch(request);
  },
};
