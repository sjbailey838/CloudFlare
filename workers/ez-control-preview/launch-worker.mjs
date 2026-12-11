// Separate Worker: production routing cannot expose the opaque preview prefix.
const HOSTS = new Set(["securecntrl.com","www.securecntrl.com"]);
const FILES = new Set(['index.html', '404.html', 'style.css', 'app.js', 'email-request.js', 'ez-mark.svg', 'trailer-product-concept.jpg', 'robots.txt', 'sitemap.xml']);
const BASE_CSP = "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'";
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
  headers.set('Cache-Control', 'public, max-age=300');
  headers.delete('X-Robots-Tag');
  if (response.status >= 400) headers.set('X-Robots-Tag', 'noindex');
  return new Response(method === 'HEAD' ? null : body, { status: response.status, headers });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!HOSTS.has(url.hostname)) return secure(new Response('Not found', { status: 404 }), request.method);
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
