import { inquiryMailto } from './email-request.js';

const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
menu.addEventListener('click', () => {
  const expanded = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(expanded));
  navigation.classList.toggle('open', expanded);
});
navigation.addEventListener('click', event => {
  if (event.target.closest('a')) { menu.setAttribute('aria-expanded', 'false'); navigation.classList.remove('open'); }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) { menu.setAttribute('aria-expanded', 'false'); navigation.classList.remove('open'); menu.focus(); }
});
for (const link of document.querySelectorAll('a[href^="#"]')) link.addEventListener('click', () => {
  const target = document.querySelector(link.getAttribute('href'));
  if (target?.tagName === 'DETAILS') target.open = true;
});
const dialog = document.querySelector('#info-dialog');
const messages = {
  areas: ['Denver-based. Open to projects anywhere.', 'EZ-ControlCo.com is based in Denver, Colorado, and is willing to work on projects anywhere. Tell us your site location so we can confirm delivery logistics, availability, and service scope.'],
  about: ['EZ-ControlCo.com', 'Denver-based surveillance trailer rentals, with optional managed security and a willingness to work on projects anywhere. Email Kevin at kevin@ez-controlco.com to discuss your site.'],
  privacy: ['Contact and privacy', 'This website does not submit or store the details you enter. The request button opens a draft in your email app addressed to kevin@ez-controlco.com; you decide whether to send it. Information you send will be handled through email. There is no advertising or analytics code. Hosting infrastructure may record request logs, fonts load from Google Fonts, and reference links take you to third-party websites.'],
  terms: ['Rental inquiries and terms', 'Sending an email is not a rental reservation. Equipment, pricing, delivery logistics, monitoring scope, and availability must be confirmed before a rental. Third-party resources illustrate industry products and practices; they are not EZ-Control equipment, installations, endorsements, or performance guarantees.'],
};
function showMessage(title, copy) { document.querySelector('#dialog-title').textContent = title; document.querySelector('#dialog-copy').textContent = copy; dialog.showModal(); }
document.querySelector('#assessment-form').addEventListener('submit', event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  const mailto = inquiryMailto(fields);
  document.querySelector('#email-fallback').href = mailto;
  document.querySelector('#email-status').hidden = false;
  window.location.href = mailto;
});
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
for (const button of document.querySelectorAll('[data-info]')) button.addEventListener('click', () => showMessage(...messages[button.dataset.info]));
document.querySelector('#share')?.addEventListener('click', async () => {
  const status = document.querySelector('#share-status');
  try { await navigator.clipboard.writeText(location.origin + location.pathname); status.textContent = 'Copied'; }
  catch { status.textContent = 'Copy the URL from your address bar.'; }
});
