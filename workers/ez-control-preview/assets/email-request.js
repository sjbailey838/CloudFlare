// Shared by the browser (endpoint, contact addresses) and the Worker
// (validation and the notification email sent to the team).
export const CONTACT_EMAILS = ['kevin@securecntrl.com', 'steve@securecntrl.com'];
export const CONTACT_EMAIL = CONTACT_EMAILS[0];
export const SENDER_EMAIL = 'website@securecntrl.com';
export const ENDPOINT = '/api/inquiry';

const FIELDS = {
  service: { label: 'Service', max: 80 },
  site: { label: 'Site type', max: 80 },
  zip: { label: 'Site ZIP / location', max: 120 },
  start: { label: 'Desired start', max: 10, pattern: /^\d{4}-\d{2}-\d{2}$/ },
  duration: { label: 'Expected duration', max: 120 },
  name: { label: 'Contact name', max: 100, required: true },
  email: { label: 'Reply email', max: 254, required: true, pattern: /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\].]+$/ },
};

// Returns { ok: true, fields } with every known field as a clean single-line
// string, or { ok: false, error } with a message safe to show the visitor.
export function validateInquiry(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok: false, error: 'Your request could not be read.' };
  const fields = {};
  for (const [key, rule] of Object.entries(FIELDS)) {
    const value = typeof input[key] === 'string' ? input[key].replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : '';
    if (rule.required && !value) return { ok: false, error: `Please enter your ${key === 'email' ? 'email address' : 'name'}.` };
    if (value.length > rule.max) return { ok: false, error: `${rule.label} is too long.` };
    if (value && rule.pattern && !rule.pattern.test(value)) return { ok: false, error: key === 'email' ? 'Please enter a valid email address.' : `${rule.label} is not valid.` };
    fields[key] = value;
  }
  return { ok: true, fields };
}

export function inquiryEmail(fields) {
  const show = key => fields[key] || 'Not specified';
  const text = [
    'New site review request from securecntrl.com',
    '',
    ...Object.entries(FIELDS).map(([key, rule]) => `${rule.label}: ${show(key)}`),
    '',
    'Reply to this email to respond to the customer directly.',
  ].join('\r\n');
  return { subject: `Site request from ${fields.name}`, text };
}
