/**
 * Small pure helpers shared by several modules. Nothing here touches the DOM
 * so everything can be unit tested under Node.
 *
 * Exports: debounce, createEmitter, createId, clamp, clampInt, escapeRegex,
 *          escapeHtml, countWords, countCharacters, cursorPosition,
 *          diffRange, safeFileName, textToHtml, plural
 * Depends on: nothing
 */

/**
 * Delay a function until calls have stopped for `wait` milliseconds.
 * @param {Function} fn
 * @param {number} wait
 * @returns {Function & {cancel: () => void}}
 */
export function debounce(fn, wait) {
  let timer = null;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, wait);
  };
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return debounced;
}

/**
 * Minimal publish/subscribe channel.
 * @returns {{on: (event: string, fn: Function) => () => void, emit: (event: string, payload?: unknown) => void}}
 */
export function createEmitter() {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event).delete(fn);
    },
    emit(event, payload) {
      listeners.get(event)?.forEach((fn) => fn(payload));
    },
  };
}

/**
 * Short unique id. crypto.randomUUID needs a secure context, which a page
 * opened from disk may not have.
 * @returns {string}
 */
export function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Round to an integer within range, or return the fallback for non-numbers.
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
export function clampInt(value, min, max, fallback) {
  return Number.isFinite(value) ? clamp(Math.round(value), min, max) : fallback;
}

/**
 * Escape text so it can be placed in a RegExp as a literal. The '-' is left
 * alone on purpose: escaping it is a syntax error under the 'u' flag.
 * @param {string} text
 * @returns {string}
 */
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @param {string} text
 * @returns {string}
 */
export function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Count whitespace-separated words without allocating an array, which
 * matters for megabyte-sized notes.
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  const word = /\S+/g;
  let count = 0;
  while (word.exec(text) !== null) count += 1;
  return count;
}

/**
 * Count characters as a person sees them: a surrogate pair is one character.
 * @param {string} text
 * @returns {number}
 */
export function countCharacters(text) {
  const pairs = text.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g);
  return text.length - (pairs ? pairs.length : 0);
}

/**
 * Line and column (both 1-based) for a character offset.
 * @param {string} text
 * @param {number} index
 * @returns {{line: number, column: number}}
 */
export function cursorPosition(text, index) {
  let line = 1;
  let lineStart = 0;
  let newline = text.indexOf('\n');
  while (newline !== -1 && newline < index) {
    line += 1;
    lineStart = newline + 1;
    newline = text.indexOf('\n', lineStart);
  }
  return { line, column: index - lineStart + 1 };
}

/**
 * Where the edit that turned `before` into `after` ends, measured in `after`.
 * Used to put the caret somewhere sensible after an undo or redo.
 * @param {string} before
 * @param {string} after
 * @returns {number}
 */
export function diffRange(before, after) {
  const shortest = Math.min(before.length, after.length);
  let prefix = 0;
  while (prefix < shortest && before[prefix] === after[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < shortest - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  return after.length - suffix;
}

/**
 * Turn a note title into a file name for the given extension.
 * @param {string} title
 * @param {string} extension
 * @returns {string}
 */
export function safeFileName(title, extension) {
  const base = title
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.(txt|md|html)$/i, '');
  return `${base || 'note'}.${extension}`;
}

/**
 * Wrap plain text in a minimal HTML page. Blank lines separate paragraphs,
 * single newlines become line breaks.
 * @param {string} title
 * @param {string} text
 * @returns {string}
 */
export function textToHtml(title, text) {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .filter((part) => part.trim() !== '')
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>\n')}</p>`)
    .join('\n');
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${escapeHtml(title)}</title>`,
    '<style>body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1rem/1.6 Georgia,serif}</style>',
    '</head>',
    '<body>',
    paragraphs,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * @param {number} count
 * @param {string} singular
 * @returns {string} e.g. "1 word", "2 words"
 */
export function plural(count, singular) {
  return `${count} ${singular}${count === 1 ? '' : 's'}`;
}
