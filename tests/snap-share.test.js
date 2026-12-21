import test from 'node:test';
import assert from 'node:assert/strict';
import { looksLikePhone, whatsappChatLink, addClip, togglePin, capRecent, ordered, clearRecent, MAX_RECENT } from '../src/lib/snapShare.js';

test('Kenyan numbers are recognised however they are typed', () => {
  for (const n of ['0722123456', '0722 123 456', '+254 722 123456', '722123456', '0110-123456']) assert.equal(looksLikePhone(n), true, n);
  for (const n of ['', 'abc', '12345', '0622123456', 'KES 4500', '2026-12-19']) assert.equal(looksLikePhone(n), false, n);
});

test('the WhatsApp link uses the international form', () => {
  assert.equal(whatsappChatLink('0722 123 456'), 'https://wa.me/254722123456');
  assert.equal(whatsappChatLink(''), '');
});

test('copying the same text again moves it up and keeps its pin', () => {
  let l = addClip([], 'alpha', 1);
  l = addClip(l, 'beta', 2);
  l = togglePin(l, l.find((c) => c.text === 'alpha').id);
  l = addClip(l, 'alpha', 3);
  assert.equal(l.length, 2);
  assert.equal(l[0].text, 'alpha');
  assert.equal(l[0].pinned, true);
});

test('only unpinned clips are capped; pins are never dropped', () => {
  let l = [];
  for (let i = 0; i < MAX_RECENT + 10; i++) l = addClip(l, `c${i}`, i + 1);
  assert.equal(l.length, MAX_RECENT);
  l = togglePin(l, l[l.length - 1].id);
  l = addClip(l, 'new', 9999);
  assert.ok(l.some((c) => c.pinned));
  assert.equal(l.filter((c) => !c.pinned).length, MAX_RECENT);
  assert.equal(capRecent(l).length, l.length);
});

test('pinned show first and Clear unpinned keeps them', () => {
  let l = addClip(addClip(addClip([], 'a', 1), 'b', 2), 'c', 3);
  l = togglePin(l, l.find((c) => c.text === 'a').id);
  assert.deepEqual(ordered(l).map((c) => c.text), ['a', 'c', 'b']);
  assert.deepEqual(clearRecent(l).map((c) => c.text), ['a']);
});

test('receipt WhatsApp link opens the keyed customer, or a blank chat when none', async () => {
  const { lastPhoneLink } = await import('../src/lib/snapShare.js');
  globalThis.localStorage = { getItem: () => '0722 123 456' };
  assert.equal(lastPhoneLink('Receipt'), 'https://wa.me/254722123456?text=Receipt');
  globalThis.localStorage = { getItem: () => '' };
  assert.equal(lastPhoneLink('Receipt'), 'https://wa.me/?text=Receipt');
});
