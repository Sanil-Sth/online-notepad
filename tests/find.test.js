import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPattern, expandReplacement, findMatches, replaceAll, replaceOne } from '../js/find.js';

test('plain search is case-insensitive by default', () => {
  const { matches } = findMatches('Fox fox FOX', 'fox');
  assert.deepEqual(matches.map((m) => m.start), [0, 4, 8]);
});

test('match case narrows the results', () => {
  const { matches } = findMatches('Fox fox FOX', 'fox', { matchCase: true });
  assert.equal(matches.length, 1);
});

test('plain queries treat regex characters literally', () => {
  const { matches } = findMatches('a.b axb', 'a.b');
  assert.equal(matches.length, 1);
});

test('whole word does not match inside longer words', () => {
  const { matches } = findMatches('cat concat cat.', 'cat', { wholeWord: true });
  assert.deepEqual(matches.map((m) => m.start), [0, 11]);
});

test('whole word understands non-ASCII letters', () => {
  const { matches } = findMatches('café cafés', 'café', { wholeWord: true });
  assert.equal(matches.length, 1);
});

test('regex mode and invalid patterns', () => {
  assert.equal(findMatches('a1 b22', '\\d+', { regex: true }).matches.length, 2);
  const result = findMatches('abc', '(', { regex: true });
  assert.equal(result.matches.length, 0);
  assert.ok(result.error);
});

test('empty query and zero-length matches do not loop', () => {
  assert.deepEqual(buildPattern(''), { pattern: null, error: null });
  assert.equal(findMatches('abc', 'x*', { regex: true }).matches.length, 0);
});

test('findMatches stops at the limit', () => {
  const result = findMatches('aaaa', 'a', {}, 2);
  assert.equal(result.matches.length, 2);
  assert.equal(result.truncated, true);
});

test('expandReplacement handles groups, $& and $$', () => {
  const found = /(\w+) (\w+)/.exec('hello world');
  assert.equal(expandReplacement(found, '$2 $1'), 'world hello');
  assert.equal(expandReplacement(found, '[$&] $$'), '[hello world] $');
});

test('replaceAll counts and replaces literally in plain mode', () => {
  assert.deepEqual(replaceAll('a.b a.b', 'a.b', '$1'), { text: '$1 $1', count: 2 });
  assert.deepEqual(replaceAll('abc', 'x', 'y'), { text: 'abc', count: 0 });
});

test('replaceAll uses capture groups in regex mode', () => {
  const result = replaceAll('2024-05-01', '(\\d+)-(\\d+)-(\\d+)', '$3/$2/$1', { regex: true });
  assert.equal(result.text, '01/05/2024');
});

test('replaceOne replaces a single match and reports the new caret', () => {
  const text = 'one two one';
  const result = replaceOne(text, { start: 8, end: 11 }, 'one', 'three');
  assert.deepEqual(result, { text: 'one two three', end: 13 });
});

test('replaceOne evaluates regex groups against the full text', () => {
  const result = replaceOne('ab ab', { start: 3, end: 5 }, '(a)(b)', '$2$1', { regex: true });
  assert.equal(result.text, 'ab ba');
});
