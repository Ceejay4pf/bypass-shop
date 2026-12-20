import test from 'node:test';
import assert from 'node:assert/strict';
import { readReplacement, copyText } from '../src/lib/bulkDescriptions.js';

const sel = [
  { code: 'HDL-TOY-FIE-1', name: 'Headlights - Toyota Fielder' },
  { code: 'HDL-TOY-FIE-2', name: 'Headlights - Toyota Fielder' },
  { code: 'HDL-TOY-PRE-9', name: 'Headlights - Toyota Premio' },
];

test('copy gives CODE, tab, description, one line per part', () => {
  assert.equal(copyText(sel).split('\n')[0], 'HDL-TOY-FIE-1\tHeadlights - Toyota Fielder');
});

test('a list pasted back with tabs is read and the code is removed from the description', () => {
  const r = readReplacement(`HDL-TOY-FIE-1\tHeadlights - Toyota Fielder LED\nHDL-TOY-FIE-2\tHeadlights - Toyota Fielder LED\nHDL-TOY-PRE-9\tHeadlights - Toyota Premio`, sel);
  assert.equal(r.ready, true);
  assert.equal(r.changes.length, 2);
  assert.equal(r.unchanged, 1);
  assert.equal(r.changes[0].description, 'Headlights - Toyota Fielder LED');
});

test('a phone that turned the tab into a space does not leak the code into the description', () => {
  const r = readReplacement(`HDL-TOY-FIE-1 Headlights - Toyota Fielder LED\nHDL-TOY-FIE-2 - New text\nHDL-TOY-PRE-9: Another`, sel);
  assert.deepEqual(r.changes.map((c) => c.description), ['Headlights - Toyota Fielder LED', 'New text', 'Another']);
});

test('plain descriptions with no codes are matched by position', () => {
  const r = readReplacement('One\nTwo\nThree', sel);
  assert.equal(r.ready, true);
  assert.equal(r.changes[1].code, 'HDL-TOY-FIE-2');
});

test('a wrong count changes nothing', () => {
  const r = readReplacement('One\nTwo', sel);
  assert.equal(r.countOk, false);
  assert.equal(r.ready, false);
});

test('a line carrying a DIFFERENT part\'s code, even without a tab, stops everything', () => {
  const r = readReplacement(`HDL-TOY-FIE-2 Swapped\nHDL-TOY-FIE-1 Swapped\nHDL-TOY-PRE-9 Fine`, sel);
  assert.equal(r.ready, false);
  assert.match(r.errors[0], /Line 1 starts with HDL-TOY-FIE-2/);
});

test('a line that is only a code has no description and is refused', () => {
  const r = readReplacement(`HDL-TOY-FIE-1\nB\nC`, sel);
  assert.equal(r.ready, false);
  assert.match(r.errors[0], /no description/);
});

test('nothing changes when every line is identical to now', () => {
  const r = readReplacement(copyText(sel), sel);
  assert.equal(r.ready, false);
  assert.equal(r.unchanged, 3);
});
