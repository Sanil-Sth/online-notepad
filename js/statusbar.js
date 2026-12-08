/**
 * Status bar: save state and messages on the left, live counts on the right.
 * Counting is debounced so typing in a large note stays smooth.
 *
 * Exports: initStatusBar
 * Depends on: config.js, state.js, utils.js
 */

import { MESSAGE_TIMEOUT_MS, STATUS_DELAY_MS } from './config.js';
import { getActiveNote, on } from './state.js';
import { countCharacters, countWords, cursorPosition, debounce, plural } from './utils.js';

/**
 * @param {{bar: HTMLElement, getSelection: () => {start: number, end: number}}} deps
 * @returns {void}
 */
export function initStatusBar({ bar, getSelection }) {
  const message = bar.querySelector('#status-message');
  const position = bar.querySelector('#status-position');
  const words = bar.querySelector('#status-words');
  const chars = bar.querySelector('#status-chars');
  const selection = bar.querySelector('#status-selection');

  let saved = false;
  let transient = null;
  let timer = null;

  function renderMessage() {
    message.textContent = transient ? transient.text : saved ? 'Saved' : '';
    message.classList.toggle('statusbar__message--error', transient?.kind === 'error');
  }

  const renderCounts = debounce(() => {
    const { text } = getActiveNote();
    const { start, end } = getSelection();
    const { line, column } = cursorPosition(text, start);
    position.textContent = `Ln ${line}, Col ${column}`;
    words.textContent = plural(countWords(text), 'word');
    chars.textContent = plural(countCharacters(text), 'character');
    selection.textContent = end > start ? `${end - start} selected` : '';
  }, STATUS_DELAY_MS);

  on('message', ({ text, kind = 'info' }) => {
    clearTimeout(timer);
    transient = { text, kind };
    renderMessage();
    timer = setTimeout(() => {
      transient = null;
      renderMessage();
    }, MESSAGE_TIMEOUT_MS);
  });
  on('saved', () => {
    saved = true;
    renderMessage();
  });
  on('text:changed', () => {
    saved = false;
    renderMessage();
    renderCounts();
  });
  on('selection:changed', renderCounts);
  on('active:changed', renderCounts);
}
