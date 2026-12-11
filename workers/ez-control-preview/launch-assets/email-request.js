export const CONTACT_EMAIL = 'kevin@ez-controlco.com';

export function inquiryMailto(fields) {
  const read = key => String(fields[key] ?? '').trim() || 'Not specified';
  const body = [
    'Hello Kevin,',
    '',
    'I would like to discuss surveillance trailer rental and site coverage.',
    '',
    `Site ZIP / location: ${read('zip')}`,
    `Site type: ${read('site')}`,
    `Desired start: ${read('start')}`,
    `Expected duration: ${read('duration')}`,
    `Contact name: ${read('name')}`,
    `Reply email: ${read('email')}`,
    '',
    'Please contact me to discuss equipment, delivery, rental scope, and optional managed security.',
  ].join('\r\n');
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Site coverage request — EZ-ControlCo.com')}&body=${encodeURIComponent(body)}`;
}
