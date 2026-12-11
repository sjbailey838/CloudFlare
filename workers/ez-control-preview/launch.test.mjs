import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import './build-launch.mjs';
import worker from './launch-worker.mjs';
const read = name => readFile(new URL('./launch-assets/' + name, import.meta.url), 'utf8');
const html = await read('index.html');
const env = { ASSETS: { fetch: async request => {
  const name = new URL(request.url).pathname.slice(1);
  return new Response(await read(name), { headers: { 'Content-Type': name.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain' } });
} } };

test('production is indexable, canonical, and has no preview controls; preview stays excluded', async () => {
  assert.match(html, /name="robots" content="index,follow,max-image-preview:large"/);
  assert.doesNotMatch(html, /noindex|nofollow|nosnippet|noarchive|preview-bar|id="share"/);
  assert.match(html, /rel="canonical" href="https:\/\/securecntrl.com\/"/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  const source = await readFile(new URL('./assets/index.html', import.meta.url), 'utf8');
  assert.match(source, /name="robots" content="noindex/);
  assert.match(await read('sitemap.xml'), /<loc>https:\/\/securecntrl.com\/<\/loc>/);
  assert.equal((await read('sitemap.xml')).match(/<loc>/g).length, 1);
  assert.doesNotMatch(await read('sitemap.xml'), /previews|#/);
  assert.match(await read('robots.txt'), /User-agent: OAI-SearchBot\nAllow: \//);
});
test('structured facts match the page and JSON-LD is authorized by an exact CSP hash', async () => {
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(json)['@graph'];
  const org = graph.find(node => node['@type'] === 'Organization');
  assert.equal(org.email, 'kevin@securecntrl.com');
  assert.match(html, new RegExp(org.email.replaceAll('.', '\\.')));
  assert.equal(org.location.address.addressLocality, 'Denver');
  assert.equal(graph.filter(node => node['@type'] === 'Service').length, 2);
  assert.doesNotMatch(json, /aggregateRating|streetAddress|priceCurrency|openingHours/);
  const response = await worker.fetch(new Request('https://securecntrl.com/'), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), null);
  assert.match(response.headers.get('content-security-policy'), new RegExp(createHash('sha256').update(json).digest('base64').replace(/[+]/g, '\\+')));
});
test('production redirects duplicate origins and URLs; missing pages are real 404s', async () => {
  for (const url of ['http://securecntrl.com/', 'https://www.securecntrl.com/', 'https://securecntrl.com/index.html']) {
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), 'https://securecntrl.com/');
  }
  for (const url of ['https://securecntrl.com/not-a-page', 'https://kevinbailey.ai/', 'https://securecntrl.com/launch-worker.mjs']) {
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  }
  assert.equal((await worker.fetch(new Request('https://securecntrl.com/', { method: 'POST' }), env)).status, 405);
  const head = await worker.fetch(new Request('https://securecntrl.com/', { method: 'HEAD' }), env);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});
test('the quote form posts to the Worker, which emails the team', async () => {
  const sent = [];
  let resendStatus = 200;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(init.headers.Authorization, 'Bearer test-key');
    sent.push(JSON.parse(init.body));
    return new Response(resendStatus === 200 ? '{"id":"x"}' : '{"message":"bad"}', { status: resendStatus });
  };
  const mailEnv = { ...env, RESEND_API_KEY: 'test-key' };
  try {
  const post = (body, headers = {}) => worker.fetch(new Request('https://securecntrl.com/api/inquiry', { method: 'POST', headers: { Origin: 'https://securecntrl.com', 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), mailEnv);
  const good = { service: 'Trailer rental', name: 'Pat Doe', email: 'pat@example.com', zip: '80202' };

  const ok = await post(good);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true });
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, ['kevin@securecntrl.com', 'steve@securecntrl.com']);
  assert.equal(sent[0].from, 'SecureCntrl website <website@securecntrl.com>');
  assert.equal(sent[0].reply_to, 'pat@example.com');
  assert.equal(sent[0].subject, 'Site request from Pat Doe');
  assert.match(sent[0].text, /Service: Trailer rental/);

  assert.equal((await post({ ...good, email: 'nope' })).status, 400);
  assert.equal((await post('not json')).status, 400);
  assert.equal((await post(good, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(good, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post({ ...good, duration: 'x'.repeat(9000) })).status, 413);
  const honeypot = await post({ ...good, website: 'spam.example' });
  assert.equal(honeypot.status, 200);
  assert.equal(sent.length, 1, 'honeypot and invalid requests send nothing');
  assert.equal((await worker.fetch(new Request('https://securecntrl.com/api/inquiry'), mailEnv)).status, 405);

  const limited = await worker.fetch(new Request('https://securecntrl.com/api/inquiry', { method: 'POST', headers: { Origin: 'https://securecntrl.com', 'Content-Type': 'application/json' }, body: JSON.stringify(good) }), { ...mailEnv, INQUIRY_LIMIT: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);
  resendStatus = 403;
  const failing = await post(good);
  assert.equal(failing.status, 502);
  assert.match((await failing.json()).error, /could not be sent/);
  resendStatus = 200;
  const noKey = await worker.fetch(new Request('https://securecntrl.com/api/inquiry', { method: 'POST', headers: { Origin: 'https://securecntrl.com', 'Content-Type': 'application/json' }, body: JSON.stringify(good) }), env);
  assert.equal(noKey.status, 502);
  } finally { globalThis.fetch = realFetch; }

  const page = await worker.fetch(new Request('https://securecntrl.com/'), env);
  assert.match(page.headers.get('content-security-policy'), /connect-src 'self'/);
  assert.doesNotMatch(html, /mailto:kevin@securecntrl\.com,|email app/);
});
test('CSS and JS are referenced by content hash and HTML is revalidated', async () => {
  assert.match(html, /href="\.\/style\.css\?v=[0-9a-f]{10}"/);
  assert.match(html, /src="\.\/app\.js\?v=[0-9a-f]{10}"/);
  assert.match(await read('app.js'), /'\.\/email-request\.js\?v=[0-9a-f]{10}'/);
  const page = await worker.fetch(new Request('https://securecntrl.com/'), env);
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  const css = await worker.fetch(new Request('https://securecntrl.com/style.css?v=abc'), env);
  assert.equal(css.status, 200);
});
test('Google Tag Manager loads on every page and the CSP allows it', async () => {
  for (const page of [html, await read('404.html')]) {
    assert.match(page, /<script async src="https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=GTM-NB43JM52"><\/script>/);
    assert.match(page, /<script src="\.?\/analytics\.js(\?v=[0-9a-f]{10})?"><\/script>/);
  }
  assert.match(await read('analytics.js'), /'gtm\.start'/);
  const response = await worker.fetch(new Request('https://securecntrl.com/'), env);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self' 'sha256-[^']+' https:\/\/www\.googletagmanager\.com/);
  assert.match(csp, /connect-src 'self' [^;]*google-analytics\.com/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.equal((await worker.fetch(new Request('https://securecntrl.com/analytics.js'), env)).status, 200);
});
