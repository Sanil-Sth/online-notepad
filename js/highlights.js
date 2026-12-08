/**
 * Paints find matches on a layer that sits behind the transparent textarea.
 * The layer repeats the text with <mark> around each match, so the browser
 * lays it out exactly like the textarea does.
 *
 * Exports: createHighlighter
 * Depends on: config.js, utils.js
 */

import { MAX_HIGHLIGHTS } from './config.js';
import { clamp, escapeHtml } from './utils.js';

/**
 * @param {HTMLElement} layer
 * @returns {{render: Function, clear: () => void}}
 */
export function createHighlighter(layer) {
  return {
    /**
     * Rebuild the layer with one innerHTML write. Only a window of
     * MAX_HIGHLIGHTS matches around the current one gets marked, which keeps
     * the DOM small on a note with a hundred thousand hits.
     * @param {string} text
     * @param {{start: number, end: number}[]} ranges
     * @param {number} current  index of the current match, -1 for none
     * @returns {HTMLElement|null} the current match's <mark>
     */
    render(text, ranges, current) {
      const total = ranges.length;
      const from = total > MAX_HIGHLIGHTS ? clamp(current - (MAX_HIGHLIGHTS >> 1), 0, total - MAX_HIGHLIGHTS) : 0;
      const to = Math.min(total, from + MAX_HIGHLIGHTS);
      const parts = [];
      let position = 0;
      for (let i = from; i < to; i += 1) {
        const { start, end } = ranges[i];
        parts.push(escapeHtml(text.slice(position, start)));
        parts.push(i === current ? '<mark class="is-current">' : '<mark>');
        parts.push(escapeHtml(text.slice(start, end)), '</mark>');
        position = end;
      }
      // A trailing newline keeps the last empty line the same height as in
      // the textarea, which otherwise drifts the scroll sync.
      parts.push(escapeHtml(text.slice(position)), '\n');
      layer.innerHTML = parts.join('');
      return layer.querySelector('.is-current');
    },
    clear() {
      layer.textContent = '';
    },
  };
}
