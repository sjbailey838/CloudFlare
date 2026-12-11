import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT_EMAIL, inquiryMailto } from './assets/email-request.js';

test('site request addresses Kevin at the confirmed company domain', () => {
  assert.equal(CONTACT_EMAIL, 'kevin@ez-controlco.com');
  const url = new URL(inquiryMailto({ zip: '80202', site: 'Construction site', start: '2026-12-01', duration: '3 months', name: 'Sample & Co.', email: 'sample@example.com' }));
  assert.equal(url.protocol, 'mailto:');
  assert.equal(url.pathname, 'kevin@ez-controlco.com');
  assert.equal(url.searchParams.get('subject'), 'Site coverage request — EZ-ControlCo.com');
  assert.match(url.searchParams.get('body'), /Site ZIP \/ location: 80202/);
  assert.match(url.searchParams.get('body'), /Contact name: Sample & Co\./);
  assert.match(url.searchParams.get('body'), /Reply email: sample@example.com/);
});

test('user content remains email body content and cannot change the recipient', () => {
  const url = new URL(inquiryMailto({ name: 'A&B?subject=other#fragment\nBcc: other@example.com' }));
  assert.equal(url.pathname, 'kevin@ez-controlco.com');
  assert.equal(url.searchParams.get('subject'), 'Site coverage request — EZ-ControlCo.com');
  assert.equal(url.hash, '');
  assert.equal(url.searchParams.has('bcc'), false);
  assert.match(url.searchParams.get('body'), /Site type: Not specified/);
});
