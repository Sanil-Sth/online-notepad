/**
 * localStorage persistence: reading with validation, writing with a
 * fallback when the quota is exceeded, and the debounced autosave.
 *
 * Exports: validateData, loadData, saveData, createSaver, storageChars
 * Depends on: config.js, state.js, utils.js, logger.js
 */

import {
  AUTOSAVE_DELAY_MS,
  FONT_FAMILIES,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  HISTORY_LIMIT,
  SCHEMA_VERSION,
  STORAGE_KEY,
  ZOOM_MAX,
  ZOOM_MIN,
} from './config.js';
import {
  DEFAULT_SETTINGS,
  clearHistory,
  emit,
  getState,
  snapshotActive,
  trimHistory,
} from './state.js';
import { clampInt } from './utils.js';
import { debug, error, warn } from './logger.js';

const THEMES = ['system', 'light', 'dark'];

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanSettings(raw) {
  const source = isObject(raw) ? raw : {};
  const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
  return {
    fontFamily: FONT_FAMILIES.some((font) => font.name === source.fontFamily)
      ? source.fontFamily
      : null,
    fontSize: clampInt(source.fontSize, FONT_SIZE_MIN, FONT_SIZE_MAX, DEFAULT_SETTINGS.fontSize),
    zoom: clampInt(source.zoom, ZOOM_MIN, ZOOM_MAX, DEFAULT_SETTINGS.zoom),
    wrap: bool(source.wrap, DEFAULT_SETTINGS.wrap),
    spellcheck: bool(source.spellcheck, DEFAULT_SETTINGS.spellcheck),
    theme: THEMES.includes(source.theme) ? source.theme : DEFAULT_SETTINGS.theme,
  };
}

function cleanHistory(raw, noteIds) {
  const history = {};
  if (!isObject(raw)) return history;
  for (const id of noteIds) {
    if (!Array.isArray(raw[id])) continue;
    const valid = raw[id].filter(
      (entry) => isObject(entry) && Number.isFinite(entry.t) && typeof entry.text === 'string'
    );
    if (valid.length > 0) {
      history[id] = trimHistory(valid.map(({ t, text }) => ({ t, text })), HISTORY_LIMIT);
    }
  }
  return history;
}

/**
 * Check data read from storage and return a clean AppState, or null when it
 * cannot be used. Data from a newer schema is rejected rather than guessed
 * at; when the schema changes, migrate older versions here.
 * @param {unknown} raw  parsed JSON
 * @returns {import('./state.js').AppState|null}
 */
export function validateData(raw) {
  if (!isObject(raw) || raw.schemaVersion !== SCHEMA_VERSION) return null;
  const seen = new Set();
  const notes = [];
  for (const item of Array.isArray(raw.notes) ? raw.notes : []) {
    if (!isObject(item) || typeof item.id !== 'string' || seen.has(item.id)) continue;
    if (typeof item.text !== 'string') continue;
    seen.add(item.id);
    notes.push({
      id: item.id,
      title: typeof item.title === 'string' && item.title.trim() ? item.title : `Note ${notes.length + 1}`,
      text: item.text,
      updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
    });
  }
  if (notes.length === 0) return null;
  return {
    schemaVersion: SCHEMA_VERSION,
    notes,
    activeId: seen.has(raw.activeId) ? raw.activeId : notes[0].id,
    settings: cleanSettings(raw.settings),
    history: cleanHistory(raw.history, seen),
  };
}

/**
 * Read and validate saved data.
 * @returns {import('./state.js').AppState|null} null when nothing usable is stored
 */
export function loadData() {
  try {
    const json = localStorage.getItem(STORAGE_KEY);
    if (json === null) {
      debug('no saved data');
      return null;
    }
    const data = validateData(JSON.parse(json));
    if (!data) {
      warn('saved data failed validation, starting fresh');
      emit('message', { kind: 'error', text: 'Saved notes could not be read. Starting fresh.' });
      return null;
    }
    debug('restored', data.notes.length, 'notes');
    return data;
  } catch (err) {
    error('load failed', err);
    emit('message', { kind: 'error', text: 'Saved notes could not be read. Starting fresh.' });
    return null;
  }
}

function write(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true, droppedHistory: false };
  } catch (err) {
    return { ok: false, droppedHistory: false, error: err };
  }
}

/**
 * Write data, retrying without version history if the quota is exceeded.
 * @param {import('./state.js').AppState} data
 * @returns {{ok: boolean, droppedHistory: boolean, error?: unknown}}
 */
export function saveData(data) {
  const first = write(data);
  if (first.ok) return first;
  warn('save failed, retrying without history', first.error);
  const retry = write({ ...data, history: {} });
  return retry.ok ? { ok: true, droppedHistory: true } : retry;
}

/**
 * Approximate size of the stored data in characters.
 * @returns {number}
 */
export function storageChars() {
  try {
    return (localStorage.getItem(STORAGE_KEY) ?? '').length;
  } catch {
    return 0;
  }
}

/**
 * Autosave controller.
 * @returns {{schedule: () => void, flush: () => void, reset: () => boolean}}
 */
export function createSaver() {
  let timer = null;
  let disabled = false;

  function run() {
    timer = null;
    if (disabled) return;
    snapshotActive(Date.now());
    const result = saveData(getState());
    if (!result.ok) {
      error('autosave failed', result.error);
      emit('message', { kind: 'error', text: 'Could not save. Browser storage is full or blocked.' });
      return;
    }
    if (result.droppedHistory) {
      clearHistory();
      emit('message', { kind: 'error', text: 'Storage is almost full. Version history was cleared.' });
    }
    debug('saved', storageChars(), 'chars');
    emit('saved');
  }

  return {
    schedule() {
      clearTimeout(timer);
      timer = setTimeout(run, AUTOSAVE_DELAY_MS);
    },
    flush() {
      if (timer === null) return;
      clearTimeout(timer);
      run();
    },
    /**
     * Delete all stored data and stop further saves, so a pending autosave
     * cannot write it straight back.
     * @returns {boolean} whether the data was removed
     */
    reset() {
      disabled = true;
      clearTimeout(timer);
      timer = null;
      try {
        localStorage.removeItem(STORAGE_KEY);
        return true;
      } catch (err) {
        error('reset failed', err);
        return false;
      }
    },
  };
}
