# ez-controlco.com SEO and AI-search launch

Prepared November 10, 2026. Production is built separately from the unlisted kevinbailey.ai preview. Preparing this build does not change DNS, email, or the public domain. Do not deploy the portfolio Worker.

## Included

- Server-served semantic HTML with one H1, descriptive title, description, absolute canonical, social cards, and a responsive, explicitly labeled AI concept image.
- Visible answers for rental inclusions, managed security, power/connectivity, geographic scope, quote factors, and inquiry requirements. Core facts are readable without JavaScript.
- Organization, WebSite, WebPage, and Service JSON-LD based on confirmed facts. No fabricated street address, reviews, pricing, customer results, inventory specs, or guaranteed nationwide fulfillment. Organization schema is intentional until a complete public business address and local-business details are verified. FAQ text helps readers; no promise of FAQ rich results.
- Production robots.txt permits crawling including OAI-SearchBot; the XML sitemap lists the one genuine page. No fragment URLs masquerading as pages. Preview retains noindex headers and meta.
- HTTPS and non-www normalization, /index.html redirect, true 404s, and security headers. JSON-LD uses an exact CSP hash. Google Tag Manager (GTM-NB43JM52) loads on every page via `analytics.js`; the CSP allows Google tag/Analytics/Ads hosts but not GTM Custom HTML tags. A successful quote-form send pushes `generate_lead` to the dataLayer.

## Validate and launch

From the repository root:

```powershell
node --test workers/ez-control-preview/worker.test.mjs workers/ez-control-preview/email-request.test.mjs workers/ez-control-preview/launch.test.mjs
npm run build
node node_modules/wrangler/bin/wrangler.js deploy --dry-run --config workers/ez-control-preview/wrangler.launch.jsonc
```

`build-launch.mjs` creates ignored launch-assets from tracked source. Wrangler invokes it automatically for the production config. The public homepage has no preview bar. Preview deploys continue using wrangler.jsonc.

At actual launch, integrator/owner verifies ez-controlco.com is an active Cloudflare zone in the configured account and checks existing apex/www DNS before attaching custom domains. Preserve all MX, SPF, DKIM, and DMARC records. The quote form posts to `/api/inquiry` on the Worker, which emails the request to kevin@securecntrl.com and steve@securecntrl.com (Reply-To is the customer) through the Resend API. securecntrl.com mailboxes are on Microsoft 365 (MX: securecntrl-com.mail.protection.outlook.com); do not change or remove the apex MX or SPF records. Before the first deploy that includes the form:

1. Create a Resend account, go to Domains > Add domain, and enter securecntrl.com.
2. Add the DNS records Resend shows (a DKIM TXT record at resend._domainkey, plus an MX and SPF TXT record on the `send` subdomain) in Cloudflare DNS for securecntrl.com, set to DNS only (grey cloud). These do not affect Microsoft 365 mail. Wait until Resend shows the domain as Verified.
3. In Resend, create an API key with Sending access, restricted to securecntrl.com. Store it on the Worker: `npx wrangler secret put RESEND_API_KEY --config workers/ez-control-preview/wrangler.launch.jsonc`. Never commit the key.
4. The sender is website@securecntrl.com; it does not need a mailbox. Recipients and sender live in `assets/email-request.js`.
5. After deploying, submit the live form once and confirm both inboxes receive it (check Junk the first time) and that replying goes to the customer. Failed sends are logged in Workers observability as "Inquiry email failed" (no form contents are logged) and show in the Resend dashboard.

The endpoint accepts only same-origin JSON up to 8 KB, requires name and a valid email, drops submissions that fill the hidden honeypot field, and is limited to 5 requests per minute per IP by the `INQUIRY_LIMIT` rate limit binding. If spam gets through, add Cloudflare Turnstile.

Only after domain readiness is confirmed, from main:

```powershell
npm run deploy -- --config workers/ez-control-preview/wrangler.launch.jsonc
```

Then verify apex HTTPS200; www and HTTP redirect once to apex; canonical, social image, sitemap and robots return200; indexable HTML has no X-Robots-Tag exclusions; unknown URL returns404. Use Google Rich Results Test / Schema.org validator and Search Console live URL inspection. Check mobile PageSpeed Insights and actual Core Web Vitals after traffic exists. Local tests/dry run do not establish DNS, TLS, crawler access through Cloudflare WAF, indexing, rankings, or performance scores.

Verify Google Search Console and Bing Webmaster Tools as domain properties using account-owned access, submit https://ez-controlco.com/sitemap.xml, and request homepage indexing. Check WAF/bot controls allow verified search crawlers and ChatGPT search; robots permission alone cannot override a firewall challenge. OAI-SearchBot controls search and is distinct from GPTBot training. This build keeps the existing permissive training default; revisit training preferences separately if desired.

Create/verify a Google Business Profile only when eligible, with the real business identity and service area. Hide a home address for a service-area business if appropriate. Do not create locations or city landing pages for offices that do not exist.

Record actual production version after launch. Rollback only ez-controlco-site to its prior version; first launch rollback must restore prior apex/www configuration recorded before launch. Never modify the portfolio or preview routes for production rollback.

## Content expansion and measurement

First launch intentionally has one substantive page. Next, publish distinct useful pages when verified inventory and operations can support them: /surveillance-trailer-rentals/, /managed-security/, /construction-site-security/, /denver-surveillance-trailer-rentals/, and /guides/site-coverage-planning/. Each needs unique content, self-canonical, internal links, and a sitemap entry; none are represented as existing pages today. Avoid thin city duplicates. Add real equipment photos/specifications, deployment case studies with permission, and clear quote examples before expanding geographic claims.

Measure search impressions/clicks and qualified rental inquiries, then review Bing AI citations and AI referral traffic where available. Use a stable query set such as “surveillance trailer rental Denver,” “construction security trailer rental,” and “mobile surveillance trailer rental.” Baseline at launch; review after 30/60/90 days. No ranking or AI-citation guarantee.

## Primary guidance

- Google: https://developers.google.com/search/docs/appearance/ai-features — ordinary SEO foundations apply; no special AI schema or AI text file required.
- Bing: https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a — useful, trustworthy content and crawlability; avoid model manipulation.
- OpenAI: https://developers.openai.com/api/docs/bots — OAI-SearchBot is for search visibility; training controls are separate.
- Cloudflare: https://developers.cloudflare.com/workers/static-assets/binding/ — assets binding and Worker-first routing.

No hidden prompts, keyword stuffing, fake testimonials, FAQ-rich-result promises, or claimed ranking benefit from llms.txt.
