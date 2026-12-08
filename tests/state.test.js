import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addNote,
  closeNote,
  createDefaultState,
  getState,
  moveNote,
  renameNote,
  replaceState,
  addSnapshot,
  trimHistory,
} from '../js/state.js';
import { HISTORY_LIMIT, HISTORY_MAX_CHARS, HISTORY_MIN_INTERVAL_MS } from '../js/config.js';

test('trimHistory keeps the newest entries', () => {
  const list = Array.from({ length: 25 }, (_, i) => ({ t: i, text: String(i) }));
  const trimmed = trimHistory(list);
  assert.equal(trimmed.length, HISTORY_LIMIT);
  assert.equal(trimmed[0].text, '5');
});

test('addSnapshot skips unchanged text, quick repeats and oversized notes', () => {
  let history = addSnapshot({}, 'a', 'first', 1000);
  assert.equal(history.a.length, 1);
  assert.equal(addSnapshot(history, 'a', 'first', 1000 + HISTORY_MIN_INTERVAL_MS), history);
  assert.equal(addSnapshot(history, 'a', 'second', 1001), history);
  history = addSnapshot(history, 'a', 'second', 1000 + HISTORY_MIN_INTERVAL_MS);
  assert.equal(history.a.length, 2);
  const big = 'x'.repeat(HISTORY_MAX_CHARS + 1);
  assert.equal(addSnapshot(history, 'a', big, 9e9), history);
});

test('addSnapshot ignores an empty first version', () => {
  const history = {};
  assert.equal(addSnapshot(history, 'a', '', 1), history);
});

test('addSnapshot never stores more than the limit', () => {
  let history = {};
  for (let i = 0; i < 40; i += 1) {
    history = addSnapshot(history, 'a', `v${i}`, i * HISTORY_MIN_INTERVAL_MS);
  }
  assert.equal(history.a.length, HISTORY_LIMIT);
  assert.equal(history.a.at(-1).text, 'v39');
});

test('tab operations keep the list and active note consistent', () => {
  replaceState(createDefaultState());
  const first = getState().notes[0];
  const second = addNote('two');
  const third = addNote('three');
  assert.equal(getState().activeId, third.id);
  assert.equal(second.title, 'Note 2');

  moveNote(third.id, 0);
  assert.deepEqual(getState().notes.map((n) => n.id), [third.id, first.id, second.id]);

  assert.equal(renameNote(first.id, '  Ideas '), true);
  assert.equal(renameNote(first.id, '   '), false);
  assert.equal(getState().notes.find((n) => n.id === first.id).title, 'Ideas');

  closeNote(third.id);
  assert.equal(getState().notes.length, 2);
  assert.equal(getState().activeId, first.id);
});

test('closing the last note leaves a fresh empty one', () => {
  replaceState(createDefaultState());
  closeNote(getState().notes[0].id);
  assert.equal(getState().notes.length, 1);
  assert.equal(getState().notes[0].text, '');
});
