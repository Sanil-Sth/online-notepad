/**
 * Single source of truth for notes, tabs and settings, plus the event
 * channel other modules use to react to changes.
 *
 * Events: tabs:changed, active:changed, text:changed, text:replaced,
 *         settings:changed, saved, message
 *
 * Exports: on, emit, DEFAULT_SETTINGS, createNote, createDefaultState,
 *          getState, getActiveNote, replaceState, setActiveText,
 *          replaceActiveText, addNote, selectNote, closeNote, renameNote,
 *          moveNote, updateSettings, trimHistory, addSnapshot,
 *          snapshotActive, clearHistory
 * Depends on: config.js, utils.js
 */

import {
  DEFAULT_FONT_SIZE,
  DEFAULT_TEXT,
  HISTORY_LIMIT,
  HISTORY_MAX_CHARS,
  HISTORY_MIN_INTERVAL_MS,
  SCHEMA_VERSION,
  ZOOM_DEFAULT,
} from './config.js';
import { createEmitter, createId } from './utils.js';

/**
 * @typedef {Object} Note
 * @property {string} id
 * @property {string} title
 * @property {string} text
 * @property {number} updatedAt  epoch milliseconds
 */

/**
 * @typedef {Object} Settings
 * @property {string|null} fontFamily  a name from FONT_FAMILIES, null for the default
 * @property {number} fontSize         8 to 72
 * @property {number} zoom             percentage, 50 to 300
 * @property {boolean} wrap
 * @property {boolean} spellcheck
 * @property {'system'|'light'|'dark'} theme
 */

/**
 * @typedef {Object} Snapshot
 * @property {number} t     epoch milliseconds
 * @property {string} text
 */

/**
 * @typedef {Object} AppState
 * @property {number} schemaVersion
 * @property {Note[]} notes                      in tab order
 * @property {string} activeId
 * @property {Settings} settings
 * @property {Record<string, Snapshot[]>} history  oldest first, keyed by note id
 */

const emitter = createEmitter();
export const on = emitter.on;
export const emit = emitter.emit;

/** @type {Settings} */
export const DEFAULT_SETTINGS = Object.freeze({
  fontFamily: null,
  fontSize: DEFAULT_FONT_SIZE,
  zoom: ZOOM_DEFAULT,
  wrap: true,
  spellcheck: true,
  theme: 'system',
});

/**
 * @param {string} title
 * @param {string} [text]
 * @param {number} [now]
 * @returns {Note}
 */
export function createNote(title, text = '', now = Date.now()) {
  return { id: createId(), title, text, updatedAt: now };
}

/** @returns {AppState} */
export function createDefaultState() {
  const note = createNote('Note 1', DEFAULT_TEXT);
  return {
    schemaVersion: SCHEMA_VERSION,
    notes: [note],
    activeId: note.id,
    settings: { ...DEFAULT_SETTINGS },
    history: {},
  };
}

/** @type {AppState} */
let state = createDefaultState();

/** @returns {AppState} */
export function getState() {
  return state;
}

/** @returns {Note} */
export function getActiveNote() {
  return state.notes.find((note) => note.id === state.activeId);
}

/**
 * Swap in a whole state, for example after loading from storage.
 * @param {AppState} next
 * @returns {void}
 */
export function replaceState(next) {
  state = next;
  emit('tabs:changed');
  emit('active:changed');
  emit('settings:changed');
}

/**
 * Record text typed by the user. The editor already shows it, so only
 * listeners such as autosave and the status bar need to hear about it.
 * @param {string} text
 * @returns {void}
 */
export function setActiveText(text) {
  const note = getActiveNote();
  note.text = text;
  note.updatedAt = Date.now();
  emit('text:changed', note);
}

/**
 * Replace the active note's text from outside the textarea (find and
 * replace, insert, restore). The editor records an undo step and updates
 * the textarea.
 * @param {string} text
 * @param {[number, number]} selection  caret range to set afterwards
 * @returns {void}
 */
export function replaceActiveText(text, selection) {
  const note = getActiveNote();
  note.text = text;
  note.updatedAt = Date.now();
  emit('text:replaced', { selection });
  emit('text:changed', note);
}

/**
 * Pick the first "Note N" title that is not taken.
 * @returns {string}
 */
function nextNoteTitle() {
  const used = new Set(state.notes.map((note) => note.title));
  let number = state.notes.length + 1;
  while (used.has(`Note ${number}`)) number += 1;
  return `Note ${number}`;
}

/**
 * Add a note after the existing ones and make it active.
 * @param {string} [text]
 * @param {string} [title]
 * @returns {Note}
 */
export function addNote(text = '', title) {
  const note = createNote(title || nextNoteTitle(), text);
  state.notes.push(note);
  state.activeId = note.id;
  emit('tabs:changed');
  emit('active:changed');
  return note;
}

/**
 * @param {string} id
 * @returns {void}
 */
export function selectNote(id) {
  if (id === state.activeId || !state.notes.some((note) => note.id === id)) return;
  state.activeId = id;
  emit('tabs:changed');
  emit('active:changed');
}

/**
 * Close a note. Closing the last one leaves a fresh empty note behind.
 * @param {string} id
 * @returns {void}
 */
export function closeNote(id) {
  const index = state.notes.findIndex((note) => note.id === id);
  if (index === -1) return;
  const wasActive = id === state.activeId;
  state.notes.splice(index, 1);
  delete state.history[id];
  if (state.notes.length === 0) {
    const fresh = createNote(nextNoteTitle());
    state.notes.push(fresh);
    state.activeId = fresh.id;
  } else if (wasActive) {
    state.activeId = state.notes[Math.min(index, state.notes.length - 1)].id;
  }
  emit('tabs:changed');
  if (wasActive) emit('active:changed');
}

/**
 * @param {string} id
 * @param {string} title
 * @returns {boolean} whether the title changed
 */
export function renameNote(id, title) {
  const note = state.notes.find((item) => item.id === id);
  const clean = title.trim();
  if (!note || clean === '' || clean === note.title) return false;
  note.title = clean;
  emit('tabs:changed');
  return true;
}

/**
 * Move a note so it sits at an insertion index of the current tab order.
 * @param {string} id
 * @param {number} insertAt  index in the list as it is before the move
 * @returns {void}
 */
export function moveNote(id, insertAt) {
  const from = state.notes.findIndex((note) => note.id === id);
  if (from === -1) return;
  const to = from < insertAt ? insertAt - 1 : insertAt;
  if (to === from) return;
  const [note] = state.notes.splice(from, 1);
  state.notes.splice(to, 0, note);
  emit('tabs:changed');
}

/**
 * @param {Partial<Settings>} patch
 * @returns {void}
 */
export function updateSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  emit('settings:changed');
}

/**
 * Keep only the newest `limit` snapshots.
 * @param {Snapshot[]} list  oldest first
 * @param {number} [limit]
 * @returns {Snapshot[]}
 */
export function trimHistory(list, limit = HISTORY_LIMIT) {
  return list.length > limit ? list.slice(list.length - limit) : list;
}

/**
 * Add a snapshot of a note's text unless it is unchanged, too soon after the
 * previous one, or too large to be worth storing. Returns a new history
 * object when something was added, the same object otherwise.
 * @param {Record<string, Snapshot[]>} history
 * @param {string} noteId
 * @param {string} text
 * @param {number} now
 * @returns {Record<string, Snapshot[]>}
 */
export function addSnapshot(history, noteId, text, now) {
  const list = history[noteId] ?? [];
  const last = list[list.length - 1];
  if (text.length > HISTORY_MAX_CHARS) return history;
  if (last ? last.text === text : text === '') return history;
  if (last && now - last.t < HISTORY_MIN_INTERVAL_MS) return history;
  return { ...history, [noteId]: trimHistory([...list, { t: now, text }]) };
}

/**
 * Snapshot the active note. Called by the saver right before it writes.
 * @param {number} now
 * @returns {void}
 */
export function snapshotActive(now) {
  const note = getActiveNote();
  state.history = addSnapshot(state.history, note.id, note.text, now);
}

/** @returns {void} */
export function clearHistory() {
  state.history = {};
}
