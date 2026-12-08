import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  countCharacters,
  countWords,
  cursorPosition,
  diffRange,
  escapeRegex,
  plural,
  safeFileName,
  textToHtml,
} from '../js/utils.js';

test('countWords ignores runs of whitespace', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t '), 0);
  assert.equal(countWords('The quick  brown\nfox'), 4);
});

test('countCharacters treats a surrogate pair as one character', () => {
  assert.equal(countCharacters('abc'), 3);
  assert.equal(countCharacters('a\u{1F600}b'), 3);
});

test('cursorPosition is 1-based and handles line starts', () => {
  assert.deepEqual(cursorPosition('', 0), { line: 1, column: 1 });
  assert.deepEqual(cursorPosition('ab\ncd', 2), { line: 1, column: 3 });
  assert.deepEqual(cursorPosition('ab\ncd', 3), { line: 2, column: 1 });
  assert.deepEqual(cursorPosition('ab\ncd\n', 6), { line: 3, column: 1 });
});

test('diffRange returns the end of the changed region in the new text', () => {
  assert.equal(diffRange('hello world', 'hello brave world'), 12);
  assert.equal(diffRange('abc', 'abc'), 3);
  assert.equal(diffRange('', 'abc'), 3);
  assert.equal(diffRange('aaa', 'aa'), 2);
});

test('escapeRegex escapes syntax characters only', () => {
  assert.equal(escapeRegex('a.b*c'), 'a\\.b\\*c');
  assert.equal(escapeRegex('a-b'), 'a-b');
  assert.ok(new RegExp(escapeRegex('(x)+[y]'), 'u').test('(x)+[y]'));
});

test('safeFileName strips unsafe characters and a duplicate extension', () => {
  assert.equal(safeFileName('Note 1', 'txt'), 'Note 1.txt');
  assert.equal(safeFileName('a/b:c', 'md'), 'a-b-c.md');
  assert.equal(safeFileName('report.txt', 'txt'), 'report.txt');
  assert.equal(safeFileName('  ', 'txt'), 'note.txt');
});

test('textToHtml escapes markup and builds paragraphs', () => {
  const html = textToHtml('A & B', 'one <b>\ntwo\n\nthree');
  assert.match(html, /<title>A &amp; B<\/title>/);
  assert.match(html, /<p>one &lt;b&gt;<br>\ntwo<\/p>/);
  assert.match(html, /<p>three<\/p>/);
});

test('plural', () => {
  assert.equal(plural(1, 'word'), '1 word');
  assert.equal(plural(0, 'word'), '0 words');
});
