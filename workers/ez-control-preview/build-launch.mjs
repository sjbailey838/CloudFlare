import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { CONTACT_EMAIL } from './assets/email-request.js';

const root = new URL('./', import.meta.url);
const output = new URL('launch-assets/', root);
const origin = 'https://securecntrl.com';
await mkdir(output, { recursive: true });
for (const name of ['noscript.css', 'app.js', 'email-request.js', 'analytics.js', 'securecntrl-mark.svg', '404.html']) {
  await copyFile(new URL('assets/' + name, root), new URL(name, output));
}
await writeFile(new URL('style.css', output), (await readFile(new URL('assets/style.css', root), 'utf8')) + '\nbody{padding-bottom:0}\n');
let html = await readFile(new URL('assets/index.html', root), 'utf8');
html = html.replace(/<meta name="robots"[^>]+>/, '<meta name="robots" content="index,follow,max-image-preview:large">')
  .replace(/<aside class="preview-bar"[\s\S]*?<\/aside>/, '')
  .replace('SecureCntrl / Preview', 'SecureCntrl')
  .replace('Back to preview', 'Close');

// Only confirmed business facts. No fabricated street address, ratings,
// inventory specs, coverage guarantees, pricing, or opening hours.
const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': origin + '/#organization', name: 'SecureCntrl', url: origin + '/',
      logo: origin + '/securecntrl-mark.svg', email: CONTACT_EMAIL,
      description: 'Denver-based live security camera monitoring and surveillance trailer rentals. Project locations, availability, delivery, and service scope are confirmed individually.',
      location: { '@type': 'Place', name: 'Denver, Colorado', address: { '@type': 'PostalAddress', addressLocality: 'Denver', addressRegion: 'CO', addressCountry: 'US' } },
      contactPoint: { '@type': 'ContactPoint', email: CONTACT_EMAIL, contactType: 'Sales inquiries' } },
    { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: 'SecureCntrl', publisher: { '@id': origin + '/#organization' }, inLanguage: 'en-US' },
    { '@type': 'WebPage', '@id': origin + '/#webpage', url: origin + '/', name: 'Live Security Monitoring & Surveillance Trailer Rentals | SecureCntrl',
      isPartOf: { '@id': origin + '/#website' }, about: { '@id': origin + '/#organization' }, inLanguage: 'en-US',
      mainEntity: [{ '@id': origin + '/#monitoring' }, { '@id': origin + '/#rentals' }] },
    { '@type': 'Service', '@id': origin + '/#monitoring', name: 'Live security monitoring', serviceType: 'Live video surveillance monitoring',
      url: origin + '/#monitoring', provider: { '@id': origin + '/#organization' }, description: 'Live, human monitoring of security cameras during agreed hours, with verification and escalation to customer contacts or law enforcement according to a written plan.' },
    { '@type': 'Service', '@id': origin + '/#rentals', name: 'Surveillance trailer rental', serviceType: 'Mobile surveillance trailer rental',
      url: origin + '/#rentals', provider: { '@id': origin + '/#organization' }, description: 'Self-contained solar surveillance trailer rentals for construction sites, vacant property, and yards, with optional live monitoring. Equipment, delivery, pricing, and availability are confirmed in the proposal.' },
  ],
};
// The hash in the production CSP authorizes this exact static JSON-LD block.
const json = JSON.stringify(graph).replace(/</g, '\\u003c');
html = html.replace('</head>', `  <script type="application/ld+json">${json}</script>\n</head>`);
// Cache-busting: each deploy references CSS/JS by content hash, so browsers
// never pair new HTML with a stale stylesheet or script.
const version = async name => createHash('sha256').update(await readFile(new URL(name, output))).digest('hex').slice(0, 10);
const appPath = new URL('app.js', output);
await writeFile(appPath, (await readFile(appPath, 'utf8')).replaceAll("'./email-request.js'", `'./email-request.js?v=${await version('email-request.js')}'`));
for (const name of ['style.css', 'noscript.css', 'app.js', 'analytics.js']) html = html.replace(`"./${name}"`, `"./${name}?v=${await version(name)}"`);
await writeFile(new URL('index.html', output), html);
await writeFile(new URL('robots.txt', output), `User-agent: *\nAllow: /\n\n# Search visibility; this does not require allowing model-training crawlers.\nUser-agent: OAI-SearchBot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
// One real page. Tab fragments are not separate indexable pages.
await writeFile(new URL('sitemap.xml', output), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>\n`);
console.log('Built production launch assets at ' + fileURLToPath(output));
