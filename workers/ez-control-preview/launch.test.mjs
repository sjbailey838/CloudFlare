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
  assert.match(html, /rel="canonical" href="https:\/\/ez-controlco.com\/"/);
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  const source = await readFile(new URL('./assets/index.html', import.meta.url), 'utf8');
  assert.match(source, /name="robots" content="noindex/);
  assert.match(await read('sitemap.xml'), /<loc>https:\/\/ez-controlco.com\/<\/loc>/);
  assert.equal((await read('sitemap.xml')).match(/<loc>/g).length, 1);
  assert.doesNotMatch(await read('sitemap.xml'), /previews|#/);
  assert.match(await read('robots.txt'), /User-agent: OAI-SearchBot\nAllow: \//);
});
test('structured facts match the page and JSON-LD is authorized by an exact CSP hash', async () => {
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(json)['@graph'];
  const org = graph.find(node => node['@type'] === 'Organization');
  assert.equal(org.email, 'kevin@ez-controlco.com');
  assert.match(html, new RegExp(org.email.replaceAll('.', '\\.')));
  assert.equal(org.location.address.addressLocality, 'Denver');
  assert.equal(graph.filter(node => node['@type'] === 'Service').length, 2);
  assert.doesNotMatch(json, /aggregateRating|streetAddress|priceCurrency|openingHours/);
  const response = await worker.fetch(new Request('https://ez-controlco.com/'), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), null);
  assert.match(response.headers.get('content-security-policy'), new RegExp(createHash('sha256').update(json).digest('base64').replace(/[+]/g, '\\+')));
});
test('production redirects duplicate origins and URLs; missing pages are real 404s', async () => {
  for (const url of ['http://ez-controlco.com/', 'https://www.ez-controlco.com/', 'https://ez-controlco.com/index.html']) {
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), 'https://ez-controlco.com/');
  }
  for (const url of ['https://ez-controlco.com/not-a-page', 'https://kevinbailey.ai/', 'https://ez-controlco.com/launch-worker.mjs']) {
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  }
  assert.equal((await worker.fetch(new Request('https://ez-controlco.com/', { method: 'POST' }), env)).status, 405);
  const head = await worker.fetch(new Request('https://ez-controlco.com/', { method: 'HEAD' }), env);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});
