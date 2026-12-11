// Separate Worker: production routing cannot expose the opaque preview prefix.
import { CONTACT_EMAILS, SENDER_EMAIL, ENDPOINT, validateInquiry, inquiryEmail } from './assets/email-request.js';
const ORIGIN = 'https://securecntrl.com';
const MAX_BODY = 8192;
const RESEND_URL = 'https://api.resend.com/emails';
// Sends through Resend (securecntrl.com mailboxes stay on Microsoft 365; Resend
// only needs DKIM/SPF records on its own subdomain). Throws on any failure.
async function sendWithResend(env, message) {
  if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY secret is not set');
  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}: ${(await response.text()).slice(0, 300)}`);
}
const HOSTS = new Set(["securecntrl.com","www.securecntrl.com"]);
const FILES = new Set(['index.html', '404.html', 'style.css', 'noscript.css', 'app.js', 'email-request.js', 'analytics.js', 'securecntrl-mark.svg', 'robots.txt', 'sitemap.xml']);
// Google Tag Manager / Analytics / Ads hosts, per Google's CSP guidance. GTM
// "Custom HTML" tags need 'unsafe-inline' and are intentionally not allowed.
const GOOGLE_SCRIPT = 'https://www.googletagmanager.com https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com';
const GOOGLE_CONNECT = 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.google.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com';
const GOOGLE_IMG = 'https://*.google-analytics.com https://*.googletagmanager.com https://www.google.com https://*.google.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com';
const BASE_CSP = `default-src 'self'; script-src 'self' ${GOOGLE_SCRIPT}; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' ${GOOGLE_IMG}; connect-src 'self' ${GOOGLE_CONNECT}; frame-src https://www.googletagmanager.com https://td.doubleclick.net; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'`;
async function secure(response, method) {
  const headers = new Headers(response.headers);
  let body = response.body;
  let csp = BASE_CSP;
  // Known, bounded, deployment-owned HTML; hash allows JSON-LD without unsafe-inline.
  if (method !== 'HEAD' && headers.get('Content-Type')?.includes('text/html')) {
    const html = await response.text();
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    if (json) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
      const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
      csp = csp.replace("script-src 'self'", `script-src 'self' 'sha256-${hash}'`);
    }
    body = html;
    headers.delete('Content-Length');
    headers.delete('ETag');
  }
  headers.set('Content-Security-Policy', csp);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // HTML is always revalidated so a deploy shows up at once; it points at hashed CSS/JS URLs.
  headers.set('Cache-Control', headers.get('Content-Type')?.includes('text/html') ? 'no-cache' : 'public, max-age=300');
  headers.delete('X-Robots-Tag');
  if (response.status >= 400) headers.set('X-Robots-Tag', 'noindex');
  return new Response(method === 'HEAD' ? null : body, { status: response.status, headers });
}
const json = (status, data, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
async function handleInquiry(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' }, { Allow: 'POST' });
  if (request.headers.get('Origin') !== ORIGIN) return json(403, { error: 'Forbidden' });
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json(415, { error: 'Your request could not be read.' });
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return json(413, { error: 'Your request is too long.' });
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'Your request is too long.' });
  let input;
  try { input = JSON.parse(raw); } catch { return json(400, { error: 'Your request could not be read.' }); }
  // Hidden honeypot field: bots that fill it get a normal-looking success and no email.
  if (input && typeof input === 'object' && input.website) return json(200, { ok: true });
  if (env.INQUIRY_LIMIT) {
    const { success } = await env.INQUIRY_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
    if (!success) return json(429, { error: 'Too many requests. Please wait a minute and try again.' });
  }
  const result = validateInquiry(input);
  if (!result.ok) return json(400, { error: result.error });
  const { subject, text } = inquiryEmail(result.fields);
  try {
    await sendWithResend(env, { from: `SecureCntrl website <${SENDER_EMAIL}>`, to: CONTACT_EMAILS, reply_to: result.fields.email, subject, text });
  } catch (error) {
    console.error('Inquiry email failed:', error?.message ?? error);
    return json(502, { error: 'Your request could not be sent right now.' });
  }
  return json(200, { ok: true });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!HOSTS.has(url.hostname)) return secure(new Response('Not found', { status: 404 }), request.method);
    if (url.pathname === ENDPOINT) {
      if (url.protocol !== 'https:' || url.hostname !== 'securecntrl.com') return secure(new Response('Not found', { status: 404 }), request.method);
      const response = await secure(await handleInquiry(request, env), request.method);
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }
    if (!['GET', 'HEAD'].includes(request.method)) return secure(new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } }), request.method);
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!FILES.has(name)) return secure(new Response('Not found', { status: 404 }), request.method);
    if (url.protocol !== 'https:' || url.hostname !== 'securecntrl.com' || url.pathname === '/index.html') {
      url.protocol = 'https:';
      url.hostname = 'securecntrl.com';
      url.port = '';
      if (url.pathname === '/index.html') url.pathname = '/';
      return secure(new Response(null, { status: 308, headers: { Location: url.href } }), request.method);
    }
    url.pathname = '/' + name;
    url.search = '';
    return secure(await env.ASSETS.fetch(new Request(url, { method: request.method })), request.method);
  },
};
