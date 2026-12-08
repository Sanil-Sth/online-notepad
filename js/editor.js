/**
 * The text area: input handling, its own undo/redo stack, clipboard
 * commands, zoom and applying display settings.
 *
 * Plain-text editor, so there is no bold/italic/underline.
 *
 * Exports: createEditor
 * Depends on: config.js, state.js, utils.js, highlights.js, logger.js
 */

import {
  DEFAULT_FONT_STACK,
  FONT_FAMILIES,
  UNDO_COALESCE_MS,
  UNDO_LIMIT,
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from './config.js';
import {
  emit,
  getActiveNote,
  getState,
  on,
  replaceActiveText,
  setActiveText,
  updateSettings,
} from './state.js';
import { clamp, diffRange } from './utils.js';
import { createHighlighter } from './highlights.js';
import { debug, warn } from './logger.js';

/**
 * @param {{root: HTMLElement, textarea: HTMLTextAreaElement, layer: HTMLElement}} elements
 * @returns {Object} editor commands and accessors
 */
export function createEditor({ root, textarea, layer }) {
  const highlighter = createHighlighter(layer);
  // Undo history lives in memory only, one stack per note.
  const stacks = new Map();
  let activeId = null;
  let scrollQueued = false;

  const current = () => stacks.get(activeId);

  function stackFor(note) {
    if (!stacks.has(note.id)) {
      stacks.set(note.id, { past: [], future: [], lastText: note.text, open: false, timer: null, selection: null });
    }
    return stacks.get(note.id);
  }

  function announceHistory() {
    const stack = current();
    emit('history:changed', { canUndo: stack.past.length > 0, canRedo: stack.future.length > 0 });
  }

  function pushPast(stack, text) {
    stack.past.push(text);
    if (stack.past.length > UNDO_LIMIT) stack.past.shift();
  }

  function closeBatch(stack) {
    clearTimeout(stack.timer);
    stack.open = false;
  }

  function loadActiveNote() {
    const previous = current();
    if (previous) previous.selection = [textarea.selectionStart, textarea.selectionEnd];
    const note = getActiveNote();
    activeId = note.id;
    const stack = stackFor(note);
    textarea.value = note.text;
    const [start, end] = stack.selection ?? [note.text.length, note.text.length];
    textarea.setSelectionRange(start, end);
    announceHistory();
    emit('selection:changed');
    debug('editor loaded', note.title);
  }

  function onInput() {
    const stack = current();
    if (!stack.open) {
      pushPast(stack, stack.lastText);
      stack.open = true;
    }
    stack.future.length = 0;
    clearTimeout(stack.timer);
    stack.timer = setTimeout(() => {
      stack.open = false;
    }, UNDO_COALESCE_MS);
    stack.lastText = textarea.value;
    setActiveText(textarea.value);
    announceHistory();
  }

  function restoreText(text) {
    const caret = diffRange(textarea.value, text);
    textarea.value = text;
    textarea.setSelectionRange(caret, caret);
    current().lastText = text;
    setActiveText(text);
    announceHistory();
  }

  function undo() {
    const stack = current();
    closeBatch(stack);
    textarea.focus();
    if (stack.past.length === 0) return;
    stack.future.push(textarea.value);
    restoreText(stack.past.pop());
  }

  function redo() {
    const stack = current();
    closeBatch(stack);
    textarea.focus();
    if (stack.future.length === 0) return;
    pushPast(stack, textarea.value);
    restoreText(stack.future.pop());
  }

  function replaceSelection(text) {
    const { value, selectionStart: start, selectionEnd: end } = textarea;
    const caret = start + text.length;
    replaceActiveText(value.slice(0, start) + text + value.slice(end), [caret, caret]);
  }

  function selectedText() {
    return textarea.value.slice(textarea.selectionStart, textarea.selectionEnd);
  }

  async function writeClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      warn('clipboard write failed, trying execCommand', err);
    }
    try {
      textarea.focus();
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }

  async function copy() {
    const text = selectedText();
    if (text === '') return;
    if (!(await writeClipboard(text))) {
      emit('message', { kind: 'error', text: 'Copy was blocked by the browser.' });
    }
    textarea.focus();
  }

  async function cut() {
    const text = selectedText();
    if (text === '') return;
    if (await writeClipboard(text)) {
      textarea.focus();
      replaceSelection('');
    } else {
      emit('message', { kind: 'error', text: 'Cut was blocked by the browser.' });
    }
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      textarea.focus();
      replaceSelection(text);
    } catch (err) {
      warn('clipboard read failed', err);
      emit('message', { kind: 'error', text: 'Paste was blocked by the browser. Press Ctrl+V instead.' });
    }
  }

  function applySettings() {
    const { fontFamily, fontSize, zoom, wrap, spellcheck } = getState().settings;
    const family = FONT_FAMILIES.find((font) => font.name === fontFamily);
    const style = document.documentElement.style;
    style.setProperty('--editor-font', family ? family.stack : DEFAULT_FONT_STACK);
    style.setProperty('--editor-size', `${(fontSize * zoom) / 100}px`);
    textarea.wrap = wrap ? 'soft' : 'off';
    textarea.spellcheck = spellcheck;
    root.classList.toggle('editor--nowrap', !wrap);
  }

  function zoomBy(delta) {
    updateSettings({ zoom: clamp(getState().settings.zoom + delta, ZOOM_MIN, ZOOM_MAX) });
  }

  // The layer scrolls with the textarea; batched so a fling does one write per frame.
  function syncScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      layer.scrollTop = textarea.scrollTop;
      layer.scrollLeft = textarea.scrollLeft;
    });
  }

  function revealMark(mark) {
    const top = mark.offsetTop;
    const left = mark.offsetLeft;
    const lineHeight = mark.offsetHeight;
    const { scrollTop, scrollLeft, clientHeight, clientWidth } = textarea;
    if (top < scrollTop || top + lineHeight > scrollTop + clientHeight) {
      textarea.scrollTop = Math.max(0, top - clientHeight / 3);
    }
    if (left < scrollLeft || left > scrollLeft + clientWidth - 40) {
      textarea.scrollLeft = Math.max(0, left - clientWidth / 3);
    }
    layer.scrollTop = textarea.scrollTop;
    layer.scrollLeft = textarea.scrollLeft;
  }

  textarea.addEventListener('input', onInput);
  textarea.addEventListener('beforeinput', (event) => {
    // Route the browser's own undo (context menu, mobile shake) to our stack.
    if (event.inputType === 'historyUndo') {
      event.preventDefault();
      undo();
    } else if (event.inputType === 'historyRedo') {
      event.preventDefault();
      redo();
    }
  });
  textarea.addEventListener('scroll', syncScroll, { passive: true });
  for (const type of ['keyup', 'mouseup', 'select', 'focus']) {
    textarea.addEventListener(type, () => emit('selection:changed'), { passive: true });
  }

  on('active:changed', loadActiveNote);
  on('tabs:changed', () => {
    const ids = new Set(getState().notes.map((note) => note.id));
    for (const id of stacks.keys()) if (!ids.has(id)) stacks.delete(id);
  });
  on('text:replaced', ({ selection }) => {
    const stack = current();
    closeBatch(stack);
    pushPast(stack, textarea.value);
    stack.future.length = 0;
    const { text } = getActiveNote();
    textarea.value = text;
    textarea.setSelectionRange(selection[0], selection[1]);
    stack.lastText = text;
    announceHistory();
  });
  on('settings:changed', applySettings);
  on('editor:focus', () => textarea.focus());

  loadActiveNote();
  applySettings();

  return {
    undo,
    redo,
    cut,
    copy,
    paste,
    selectAll() {
      textarea.focus();
      textarea.select();
    },
    insertText(text) {
      textarea.focus();
      replaceSelection(text);
    },
    focus: () => textarea.focus(),
    zoomIn: () => zoomBy(ZOOM_STEP),
    zoomOut: () => zoomBy(-ZOOM_STEP),
    zoomReset: () => updateSettings({ zoom: ZOOM_DEFAULT }),
    getSelection: () => ({ start: textarea.selectionStart, end: textarea.selectionEnd }),
    getSelectedText: selectedText,
    setSelection: (start, end) => textarea.setSelectionRange(start, end),
    /**
     * @param {string} text
     * @param {{start: number, end: number}[]} ranges
     * @param {number} currentIndex
     * @param {boolean} reveal  scroll the current match into view
     */
    setHighlights(text, ranges, currentIndex, reveal) {
      const mark = highlighter.render(text, ranges, currentIndex);
      layer.scrollTop = textarea.scrollTop;
      layer.scrollLeft = textarea.scrollLeft;
      if (reveal && mark) revealMark(mark);
    },
    clearHighlights: () => highlighter.clear(),
  };
}
