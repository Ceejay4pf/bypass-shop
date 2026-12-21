import test from 'node:test';
import assert from 'node:assert/strict';
import { initials, hueFor, cleanText, whenLabel, checkImage } from '../src/lib/staffUpdatesCore.js';

test('initials are tidy', () => {
  assert.equal(initials('mary wanjiku njeri'), 'MN');
  assert.equal(initials('  Kamau '), 'K');
  assert.equal(initials(''), '?');
  assert.equal(hueFor('Mary'), hueFor('Mary'));
});
test('text is trimmed and capped; line endings normalised', () => {
  assert.equal(cleanText('  hi\r\nthere  '), 'hi\nthere');
  assert.equal(cleanText('x'.repeat(3000)).length, 2000);
  assert.equal(cleanText(null), '');
});
test('time labels read like a chat', () => {
  const now = new Date('2026-12-20T12:00:00');
  assert.equal(whenLabel('2026-12-20T11:59:40', now), 'Now');
  assert.equal(whenLabel('2026-12-20T11:30:00', now), '30 min ago');
  assert.match(whenLabel('2026-12-19T09:05:00', now), /^Yesterday/);
  assert.equal(whenLabel('garbage', now), '');
});
test('only pictures of sensible size pass', () => {
  assert.equal(checkImage(null), '');
  assert.equal(checkImage({ type: 'image/jpeg', size: 1000 }), '');
  assert.match(checkImage({ type: 'application/pdf', size: 10 }), /not a picture/);
  assert.match(checkImage({ type: 'image/png', size: 20 * 1024 * 1024 }), /too large/);
});
