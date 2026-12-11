import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT_EMAIL, CONTACT_EMAILS, validateInquiry, inquiryEmail } from './assets/email-request.js';

const sample = { service: 'Live monitoring', zip: '80202', site: 'Construction site', start: '2026-12-01', duration: '3 months', name: 'Sample & Co.', email: 'sample@example.com' };

test('requests go to both team addresses', () => {
  assert.equal(CONTACT_EMAIL, 'kevin@securecntrl.com');
  assert.deepEqual(CONTACT_EMAILS, ['kevin@securecntrl.com', 'steve@securecntrl.com']);
});

test('a valid request becomes a readable notification email', () => {
  const result = validateInquiry(sample);
  assert.equal(result.ok, true);
  const { subject, text } = inquiryEmail(result.fields);
  assert.equal(subject, 'Site request from Sample & Co.');
  assert.match(text, /Service: Live monitoring/);
  assert.match(text, /Site ZIP \/ location: 80202/);
  assert.match(text, /Reply email: sample@example\.com/);
  assert.match(inquiryEmail(validateInquiry({ name: 'A', email: 'a@b.co' }).fields).text, /Site type: Not specified/);
});

test('name and a valid email are required; lengths and dates are checked', () => {
  assert.equal(validateInquiry({ ...sample, name: '  ' }).ok, false);
  assert.equal(validateInquiry({ ...sample, email: '' }).ok, false);
  for (const email of ['not-an-email', 'a@b', 'a b@c.com', 'a@b.com\nBcc: x@y.com'.replace('\n', ',')]) assert.equal(validateInquiry({ ...sample, email }).ok, false, email);
  assert.equal(validateInquiry({ ...sample, zip: 'x'.repeat(121) }).ok, false);
  assert.equal(validateInquiry({ ...sample, start: 'tomorrow' }).ok, false);
  assert.equal(validateInquiry(null).ok, false);
  assert.equal(validateInquiry([]).ok, false);
});

test('visitor text cannot add header lines or unknown fields', () => {
  const result = validateInquiry({ ...sample, name: 'Eve\r\nBcc: other@example.com', extra: 'ignored', service: 42 });
  assert.equal(result.ok, true);
  assert.equal(result.fields.name, 'Eve Bcc: other@example.com');
  assert.doesNotMatch(inquiryEmail(result.fields).subject, /[\r\n]/);
  assert.equal('extra' in result.fields, false);
  assert.equal(result.fields.service, '');
});
