/**
 * Find and replace. The matching functions are pure and exported for tests;
 * initFind wires them to the docked panel.
 *
 * Exports: buildPattern, findMatches, expandReplacement, replaceAll,
 *          replaceOne, initFind
 * Depends on: config.js, state.js, utils.js, logger.js
 */

import { FIND_DELAY_MS, MAX_MATCHES } from './config.js';
import { emit, getActiveNote, on, replaceActiveText } from './state.js';
import { debounce, escapeRegex, plural } from './utils.js';
import { debug } from './logger.js';

/**
 * @typedef {Object} FindOptions
 * @property {boolean} [matchCase]
 * @property {boolean} [wholeWord]
 * @property {boolean} [regex]
 */

/**
 * Compile the search into a global RegExp.
 *
 * Whole word on a plain query uses Unicode-aware lookarounds because \b only
 * knows ASCII letters. That needs the 'u' flag, which is why it is not used
 * in regex mode: user patterns that are fine without it (such as \_) are
 * errors with it.
 * @param {string} query
 * @param {FindOptions} [options]
 * @returns {{pattern: RegExp|null, error: string|null}}
 */
export function buildPattern(query, { matchCase = false, wholeWord = false, regex = false } = {}) {
  if (!query) return { pattern: null, error: null };
  let flags = matchCase ? 'gm' : 'gim';
  let source;
  if (regex) {
    source = wholeWord ? `\\b(?:${query})\\b` : query;
  } else {
    source = escapeRegex(query);
    if (wholeWord) {
      source = `(?<![\\p{L}\\p{N}_])${source}(?![\\p{L}\\p{N}_])`;
      flags += 'u';
    }
  }
  try {
    return { pattern: new RegExp(source, flags), error: null };
  } catch (err) {
    return { pattern: null, error: err.message };
  }
}

/**
 * All non-empty matches, in order.
 * @param {string} text
 * @param {string} query
 * @param {FindOptions} [options]
 * @param {number} [limit]
 * @returns {{matches: {start: number, end: number}[], error: string|null, truncated: boolean}}
 */
export function findMatches(text, query, options = {}, limit = MAX_MATCHES) {
  const { pattern, error } = buildPattern(query, options);
  if (!pattern) return { matches: [], error, truncated: false };
  const matches = [];
  let found;
  while ((found = pattern.exec(text)) !== null) {
    // A zero-length match (such as ^ or a*) would never advance lastIndex.
    if (found[0] === '') {
      pattern.lastIndex += 1;
      continue;
    }
    matches.push({ start: found.index, end: found.index + found[0].length });
    if (matches.length >= limit) return { matches, error: null, truncated: true };
  }
  return { matches, error: null, truncated: false };
}

/**
 * Expand $&, $1..$99 and $$ in a replacement, the way String.replace does.
 * @param {RegExpExecArray} found
 * @param {string} replacement
 * @returns {string}
 */
export function expandReplacement(found, replacement) {
  return replacement.replace(/\$(\$|&|\d{1,2})/g, (_, token) => {
    if (token === '$') return '$';
    if (token === '&') return found[0];
    return found[Number(token)] ?? '';
  });
}

/**
 * Replace every match.
 * @param {string} text
 * @param {string} query
 * @param {string} replacement
 * @param {FindOptions} [options]
 * @returns {{text: string, count: number}}
 */
export function replaceAll(text, query, replacement, options = {}) {
  const { pattern } = buildPattern(query, options);
  if (!pattern) return { text, count: 0 };
  let output = '';
  let last = 0;
  let count = 0;
  let found;
  while ((found = pattern.exec(text)) !== null) {
    if (found[0] === '') {
      pattern.lastIndex += 1;
      continue;
    }
    output += text.slice(last, found.index) + (options.regex ? expandReplacement(found, replacement) : replacement);
    last = found.index + found[0].length;
    count += 1;
  }
  return { text: count > 0 ? output + text.slice(last) : text, count };
}

/**
 * Replace one match. In regex mode the match is run again from its start
 * with a sticky pattern so capture groups, and anything the pattern looks
 * behind at, are evaluated against the full text.
 * @param {string} text
 * @param {{start: number, end: number}} match
 * @param {string} query
 * @param {string} replacement
 * @param {FindOptions} [options]
 * @returns {{text: string, end: number}}
 */
export function replaceOne(text, match, query, replacement, options = {}) {
  let inserted = replacement;
  if (options.regex) {
    const { pattern } = buildPattern(query, options);
    if (pattern) {
      const sticky = new RegExp(pattern.source, pattern.flags.replace('g', '') + 'y');
      sticky.lastIndex = match.start;
      const found = sticky.exec(text);
      if (found) inserted = expandReplacement(found, replacement);
    }
  }
  return {
    text: text.slice(0, match.start) + inserted + text.slice(match.end),
    end: match.start + inserted.length,
  };
}

/**
 * Connect the find panel to the editor.
 * @param {{panel: HTMLElement, editor: Object}} deps
 * @returns {{open: Function, close: Function, next: Function, prev: Function}}
 */
export function initFind({ panel, editor }) {
  const findInput = panel.querySelector('[name="find"]');
  const replaceInput = panel.querySelector('[name="replace"]');
  const countLabel = panel.querySelector('.find__count');
  const options = { matchCase: false, wholeWord: false, regex: false };
  let matches = [];
  let index = -1;
  let selfEdit = false;

  const isOpen = () => !panel.hidden;

  function search(from = editor.getSelection().start) {
    const query = findInput.value;
    const result = findMatches(getActiveNote().text, query, options);
    matches = result.matches;
    index = matches.length === 0 ? -1 : Math.max(0, matches.findIndex((match) => match.start >= from));
    findInput.setAttribute('aria-invalid', String(result.error !== null));
    if (result.error) countLabel.textContent = 'Invalid expression';
    else if (!query) countLabel.textContent = '';
    else if (matches.length === 0) countLabel.textContent = 'No matches';
    else countLabel.textContent = `${index + 1} of ${matches.length}${result.truncated ? '+' : ''}`;
    debug('find', query, matches.length);
    paint(false);
  }

  function paint(reveal) {
    editor.setHighlights(getActiveNote().text, matches, index, reveal);
  }

  function go(step) {
    if (matches.length === 0) return;
    index = (index + step + matches.length) % matches.length;
    const { start, end } = matches[index];
    editor.setSelection(start, end);
    countLabel.textContent = `${index + 1} of ${matches.length}`;
    paint(true);
  }

  function edit(text, caret) {
    selfEdit = true;
    replaceActiveText(text, [caret, caret]);
    selfEdit = false;
  }

  function replaceCurrent() {
    if (index === -1) return;
    const note = getActiveNote();
    const result = replaceOne(note.text, matches[index], findInput.value, replaceInput.value, options);
    edit(result.text, result.end);
    search(result.end);
    if (matches.length > 0) go(0);
  }

  function replaceEverything() {
    const { text, count } = replaceAll(getActiveNote().text, findInput.value, replaceInput.value, options);
    if (count === 0) return;
    edit(text, 0);
    search(0);
    emit('message', { kind: 'info', text: `${plural(count, 'replacement')} made.` });
  }

  function open() {
    const selected = editor.getSelectedText();
    panel.hidden = false;
    if (selected && !selected.includes('\n')) findInput.value = selected;
    findInput.focus();
    findInput.select();
    search();
  }

  function close() {
    if (!isOpen()) return;
    panel.hidden = true;
    matches = [];
    editor.clearHighlights();
    editor.focus();
  }

  const actions = {
    next: () => go(1),
    prev: () => go(-1),
    replace: replaceCurrent,
    replaceAll: replaceEverything,
    close,
  };

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.option) {
      const pressed = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(pressed));
      options[button.dataset.option] = pressed;
      search();
    } else if (button.dataset.action) {
      actions[button.dataset.action]();
    }
  });

  findInput.addEventListener('input', debounce(() => search(), FIND_DELAY_MS));
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Enter' && event.target === findInput) {
      event.preventDefault();
      go(event.shiftKey ? -1 : 1);
    } else if (event.key === 'Enter' && event.target === replaceInput) {
      event.preventDefault();
      replaceCurrent();
    }
  });

  const refresh = debounce(() => search(), FIND_DELAY_MS);
  on('text:changed', () => {
    if (isOpen() && !selfEdit) refresh();
  });
  on('active:changed', () => {
    if (isOpen()) search(0);
  });

  return {
    open,
    close,
    next() {
      if (!isOpen()) open();
      else go(1);
    },
    prev() {
      if (!isOpen()) open();
      else go(-1);
    },
  };
}
