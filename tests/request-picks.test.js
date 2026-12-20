import test from 'node:test';
import assert from 'node:assert/strict';
import { pickFor, toggleChoice, buildRequestLines } from '../src/lib/requestPicks.js';
import { matchStock } from '../src/lib/requests.js';

const stock = [
  { code: 'FBM-1', cat: 'FBM', name: 'Front Bumpers - Toyota Premio', brand: 'Toyota', model: 'Premio', side: 'Front', qty: 2 },
  { code: 'HDL-1', cat: 'HDL', name: 'Headlights - Toyota Premio', brand: 'Toyota', model: 'Premio', side: 'Left', qty: 1 },
  { code: 'DOR-1', cat: 'DOR', name: 'Doors - Toyota Premio', brand: 'Toyota', model: 'Premio', side: 'Front Left', qty: 1 },
];
const have = (line) => matchStock(line, stock).some((m) => m.qty > 0);

test('typing a part word offers its choices', () => {
  assert.equal(pickFor('toyota premio bumper').key, 'bumper');
  assert.equal(pickFor('fielder headlights').key, 'headlight');
  assert.equal(pickFor('oil filter').key, 'filter');
  assert.equal(pickFor('premio doors').key, 'door');
  assert.equal(pickFor('premio gearbox'), null);
});

test('nothing chosen records exactly what was typed', () => {
  assert.deepEqual(buildRequestLines('Premio bumper', pickFor('premio bumper')), ['Premio bumper']);
});

test('Both on a bumper is TWO requests, front and rear', () => {
  const p = pickFor('premio bumper');
  const chosen = toggleChoice(p, [], '__both__');
  assert.deepEqual(buildRequestLines('Premio bumper', p, chosen), ['Premio bumper — Front', 'Premio bumper — Rear']);
  assert.deepEqual(toggleChoice(p, chosen, '__both__'), []);          // tap again clears
});

test('a single tick can be un-ticked', () => {
  const p = pickFor('premio bumper');
  assert.deepEqual(toggleChoice(p, toggleChoice(p, [], 'Rear'), 'Rear'), []);
});

test('Other takes a typed label and is its own line', () => {
  const p = pickFor('premio bumper');
  assert.deepEqual(buildRequestLines('Premio bumper', p, ['Front'], true, 'Bumper support'), ['Premio bumper — Front', 'Premio bumper — Bumper support']);
  assert.deepEqual(buildRequestLines('Premio bumper', p, [], true, '   '), ['Premio bumper']);   // blank Other adds nothing
});

test('a filter type replaces the word "filter" instead of repeating it', () => {
  const p = pickFor('premio filter');
  assert.deepEqual(buildRequestLines('Premio filter', p, ['Oil filter']), ['Premio — Oil filter']);
});

test('the lines saved are checked against stock as saved (rear is NOT in stock)', () => {
  const p = pickFor('premio bumper');
  const [front, rear] = buildRequestLines('premio bumper', p, ['Front', 'Rear']);
  assert.equal(have(front), true);
  assert.equal(have(rear), false);
});

test('headlight and door choices use the words the shelf uses, so they match stock', () => {
  const hp = pickFor('premio headlight');
  assert.deepEqual(hp.options, ['Left', 'Right']);
  assert.equal(have(buildRequestLines('premio headlight', hp, ['Left'])[0]), true);
  const dp = pickFor('premio door');
  assert.equal(have(buildRequestLines('premio door', dp, ['Front Left'])[0]), true);
  assert.ok(!dp.options.some((o) => /\(/.test(o)), 'no bracketed abbreviations that never match stock');
});
