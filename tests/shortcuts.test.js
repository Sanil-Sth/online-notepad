import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHORTCUTS, comboFromEvent, labelFor } from '../js/shortcuts.js';

test('comboFromEvent normalises letters, symbols and modifiers', () => {
  assert.equal(comboFromEvent({ key: 's', ctrlKey: true }), 'Ctrl+S');
  assert.equal(comboFromEvent({ key: 'F', ctrlKey: true, shiftKey: true }), 'Ctrl+Shift+F');
  assert.equal(comboFromEvent({ key: '+', ctrlKey: true, shiftKey: true }), 'Ctrl++');
  assert.equal(comboFromEvent({ key: '-', metaKey: true }), 'Ctrl+-');
  assert.equal(comboFromEvent({ key: 'F3', shiftKey: true }), 'Shift+F3');
});

test('labelFor returns the first listed key or an empty string', () => {
  assert.equal(labelFor('file.save'), 'Ctrl+S');
  assert.equal(labelFor('edit.redo'), 'Ctrl+Y');
  assert.equal(labelFor('file.new'), '');
});

test('no key combination is bound twice', () => {
  const all = SHORTCUTS.flatMap((entry) => entry.keys);
  assert.equal(new Set(all).size, all.length);
});
