import { CONTACT_EMAILS, ENDPOINT } from './email-request.js?v=b20e149390';

const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() { menu.setAttribute('aria-expanded', 'false'); navigation.classList.remove('open'); }
menu.addEventListener('click', () => {
  const expanded = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(expanded));
  navigation.classList.toggle('open', expanded);
});
navigation.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) { closeMenu(); menu.focus(); }
});

// Tabs: each top-level panel fades in when its tab (or any link into it) is chosen.
// Without JavaScript, noscript.css shows every panel as one long page.
const panels = [...document.querySelectorAll('.panel')];
const tabs = [...document.querySelectorAll('[data-tab]')];
const titles = { home: '', monitoring: 'Live Monitoring', rentals: 'Trailer Rental', contact: 'Contact' };
const baseTitle = document.title;
function targetFor(hash) {
  if (!hash || hash === '#') return null;
  try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
}
function show(hash, { scroll = true } = {}) {
  const target = targetFor(hash);
  const panel = target?.closest('.panel') || panels[0];
  for (const p of panels) p.classList.toggle('is-active', p === panel);
  document.body.dataset.panel = panel.id;
  for (const tab of tabs) {
    if (tab.dataset.tab === panel.id) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  document.title = titles[panel.id] ? `${titles[panel.id]} | SecureCntrl` : baseTitle;
  if (target?.tagName === 'DETAILS') target.open = true;
  if (!scroll) return;
  if (target && target !== panel) target.scrollIntoView();
  else window.scrollTo(0, 0);
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const hash = link.getAttribute('href');
  if (!targetFor(hash)?.closest('.panel')) return;
  event.preventDefault();
  if (location.hash !== hash) history.pushState(null, '', hash);
  show(hash);
});
window.addEventListener('popstate', () => show(location.hash));
// Typing a new #tab in the address bar: undo the browser's fragment jump.
window.addEventListener('hashchange', () => {
  if (targetFor(location.hash)?.classList.contains('panel')) requestAnimationFrame(() => window.scrollTo(0, 0));
});
show(location.hash, { scroll: Boolean(location.hash) });
// A deep link to a whole tab (e.g. /#rentals) should open at the top with the
// header visible, not where the browser's own fragment jump lands after load.
if (targetFor(location.hash)?.classList.contains('panel')) {
  history.scrollRestoration = 'manual';
  window.addEventListener('load', () => requestAnimationFrame(() => window.scrollTo(0, 0)), { once: true });
}

const dialog = document.querySelector('#info-dialog');
const messages = {
  areas: ['Service areas', 'SecureCntrl is based in Denver, Colorado. Tell us your site location so we can confirm delivery logistics, availability, and monitoring scope for your project.'],
  about: ['SecureCntrl', `Live security camera monitoring and self-contained surveillance trailer rentals, based in Denver, Colorado. Email ${CONTACT_EMAILS.join(' or ')} to discuss your site.`],
  privacy: ['Contact and privacy', `When you send the request form, the details you enter are emailed to our team (${CONTACT_EMAILS.join(' and ')}) so we can reply. This website does not keep a copy. This site uses Google Tag Manager and Google Analytics/Ads tags, which may set cookies, to measure visits and ad performance. Hosting infrastructure may record request logs, fonts load from Google Fonts, and reference links take you to third-party websites.`],
  terms: ['Inquiries and terms', 'Sending a request is not a reservation or a monitoring agreement. Equipment, pricing, delivery logistics, monitoring scope, and availability must be confirmed in writing first. Monitoring does not guarantee incident prevention. Third-party resources illustrate industry products and practices; they are not SecureCntrl equipment, endorsements, or performance guarantees.'],
};
function showMessage(title, copy) { document.querySelector('#dialog-title').textContent = title; document.querySelector('#dialog-copy').textContent = copy; dialog.showModal(); }
const form = document.querySelector('#assessment-form');
const submitButton = form.querySelector('button[type="submit"]');
const sentStatus = document.querySelector('#email-status');
const errorStatus = document.querySelector('#email-error');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const label = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = 'Sending…';
  sentStatus.hidden = true;
  errorStatus.hidden = true;
  try {
    const response = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(), { userMessage: result.error });
    form.reset();
    sentStatus.hidden = false;
    // Conversion signal for Google Tag Manager / Ads (no form contents are sent).
    window.dataLayer?.push({ event: 'generate_lead', form_id: 'site_review' });
  } catch (error) {
    document.querySelector('#email-error-text').textContent = error.userMessage || 'Your request could not be sent right now.';
    errorStatus.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = label;
  }
});
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
for (const button of document.querySelectorAll('[data-info]')) button.addEventListener('click', () => showMessage(...messages[button.dataset.info]));
document.querySelector('#share')?.addEventListener('click', async () => {
  const status = document.querySelector('#share-status');
  try { await navigator.clipboard.writeText(location.origin + location.pathname); status.textContent = 'Copied'; }
  catch { status.textContent = 'Copy the URL from your address bar.'; }
});

// Floating new-customer offer: hidden on the Contact tab (via CSS) and, once
// dismissed, for the rest of the visit.
const offer = document.querySelector('#offer');
const hideOffer = () => { offer.hidden = true; };
try { if (sessionStorage.getItem('offer-dismissed')) hideOffer(); } catch {}
offer.querySelector('.offer-close').addEventListener('click', () => {
  hideOffer();
  try { sessionStorage.setItem('offer-dismissed', '1'); } catch {}
});
