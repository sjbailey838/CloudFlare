import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const output = new URL('launch-assets/', root);
const origin = 'https://ez-controlco.com';
await mkdir(output, { recursive: true });
for (const name of ['style.css', 'app.js', 'email-request.js', 'ez-mark.svg', 'trailer-product-concept.jpg', '404.html']) {
  await copyFile(new URL('assets/' + name, root), new URL(name, output));
}
await writeFile(new URL('style.css', output), (await readFile(new URL('assets/style.css', root), 'utf8')) + '\nbody{padding-bottom:0}\n');
let html = await readFile(new URL('assets/index.html', root), 'utf8');
html = html.replace(/<meta name="robots"[^>]+>/, '<meta name="robots" content="index,follow,max-image-preview:large">')
  .replace(/<aside class="preview-bar"[\s\S]*?<\/aside>/, '')
  .replace('EZ-ControlCo.com / Preview', 'EZ-ControlCo.com')
  .replace('Back to preview', 'Close');

// Only confirmed business facts. No fabricated street address, ratings,
// inventory specs, nationwide coverage guarantee, pricing, or opening hours.
const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': origin + '/#organization', name: 'EZ-ControlCo.com', url: origin + '/',
      logo: origin + '/ez-mark.svg', email: 'kevin@ez-controlco.com',
      description: 'Denver-based surveillance trailer rentals with optional managed security. Project locations, availability, delivery, and service scope are confirmed individually.',
      location: { '@type': 'Place', name: 'Denver, Colorado', address: { '@type': 'PostalAddress', addressLocality: 'Denver', addressRegion: 'CO', addressCountry: 'US' } },
      contactPoint: { '@type': 'ContactPoint', email: 'kevin@ez-controlco.com', contactType: 'Rental inquiries' } },
    { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: 'EZ-ControlCo.com', publisher: { '@id': origin + '/#organization' }, inLanguage: 'en-US' },
    { '@type': 'WebPage', '@id': origin + '/#webpage', url: origin + '/', name: 'Surveillance Trailer Rentals in Denver | EZ-ControlCo.com',
      isPartOf: { '@id': origin + '/#website' }, about: { '@id': origin + '/#organization' }, inLanguage: 'en-US',
      mainEntity: [{ '@id': origin + '/#rentals' }, { '@id': origin + '/#managed' }] },
    { '@type': 'Service', '@id': origin + '/#rentals', name: 'Surveillance trailer rentals', serviceType: 'Mobile surveillance trailer rental',
      url: origin + '/#rentals', provider: { '@id': origin + '/#organization' }, description: 'Site coverage planning and surveillance trailer rentals for construction sites, commercial properties, and storage or logistics yards. Equipment, delivery, pricing, and availability are confirmed in the proposal.' },
    { '@type': 'Service', '@id': origin + '/#managed', name: 'Optional managed security', serviceType: 'Managed security',
      url: origin + '/#managed', provider: { '@id': origin + '/#organization' }, description: 'Optional managed security alongside trailer rentals. Monitoring hours, event review, contacts, escalation, reporting, and access are defined in the proposal.' },
  ],
};
// The hash in the production CSP authorizes this exact static JSON-LD block.
const json = JSON.stringify(graph).replace(/</g, '\\u003c');
html = html.replace('</head>', `  <script type="application/ld+json">${json}</script>\n</head>`);
await writeFile(new URL('index.html', output), html);
await writeFile(new URL('robots.txt', output), `User-agent: *\nAllow: /\n\n# Search visibility; this does not require allowing model-training crawlers.\nUser-agent: OAI-SearchBot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
// One real page at launch. Fragments are not separate indexable pages.
await writeFile(new URL('sitemap.xml', output), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>\n`);
console.log('Built production launch assets at ' + fileURLToPath(output));
