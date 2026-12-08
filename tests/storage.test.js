import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateData } from '../js/storage.js';
import { SCHEMA_VERSION } from '../js/config.js';

const note = (id, text = 'x') => ({ id, title: `Note ${id}`, text, updatedAt: 1 });

test('rejects non-objects and wrong schema versions', () => {
  assert.equal(validateData(null), null);
  assert.equal(validateData([]), null);
  assert.equal(validateData({ schemaVersion: SCHEMA_VERSION + 1, notes: [note('a')] }), null);
});

test('rejects data with no usable notes', () => {
  assert.equal(validateData({ schemaVersion: SCHEMA_VERSION, notes: [] }), null);
  assert.equal(validateData({ schemaVersion: SCHEMA_VERSION, notes: [{ id: 1 }] }), null);
});

test('keeps valid notes, drops duplicates and fixes the active id', () => {
  const data = validateData({
    schemaVersion: SCHEMA_VERSION,
    notes: [note('a'), note('a', 'dupe'), note('b'), { id: 'c', text: 5 }],
    activeId: 'missing',
  });
  assert.deepEqual(data.notes.map((n) => n.id), ['a', 'b']);
  assert.equal(data.notes[0].text, 'x');
  assert.equal(data.activeId, 'a');
});

test('fills in settings defaults and clamps bad values', () => {
  const data = validateData({
    schemaVersion: SCHEMA_VERSION,
    notes: [note('a')],
    settings: { fontSize: 500, zoom: 'big', wrap: 'yes', theme: 'neon', fontFamily: 'Nope' },
  });
  assert.equal(data.settings.fontSize, 72);
  assert.equal(data.settings.zoom, 100);
  assert.equal(data.settings.wrap, true);
  assert.equal(data.settings.theme, 'system');
  assert.equal(data.settings.fontFamily, null);
});

test('history is limited to known notes, valid entries and 20 snapshots', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ t: i, text: `v${i}` }));
  const data = validateData({
    schemaVersion: SCHEMA_VERSION,
    notes: [note('a')],
    history: { a: [...many, { t: 'bad', text: 'x' }, { t: 1 }], ghost: many },
  });
  assert.equal(data.history.a.length, 20);
  assert.equal(data.history.a.at(-1).text, 'v29');
  assert.equal(data.history.ghost, undefined);
});
