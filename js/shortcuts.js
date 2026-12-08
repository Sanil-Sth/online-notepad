/**
 * The keyboard shortcut table and the handler that dispatches it.
 *
 * Entries marked `native` are listed in menus and the help dialog but are
 * left to the browser, which already handles them inside a textarea.
 *
 * Exports: SHORTCUTS, EXTRA_SHORTCUTS, labelFor, comboFromEvent, initShortcuts
 * Depends on: nothing
 */

/** @type {{command: string, label: string, keys: string[], native?: boolean}[]} */
export const SHORTCUTS = [
  { command: 'file.save', label: 'Save', keys: ['Ctrl+S'] },
  { command: 'file.open', label: 'Open', keys: ['Ctrl+O'] },
  { command: 'file.print', label: 'Print', keys: ['Ctrl+P'] },
  { command: 'edit.undo', label: 'Undo', keys: ['Ctrl+Z'] },
  { command: 'edit.redo', label: 'Redo', keys: ['Ctrl+Y', 'Ctrl+Shift+Z'] },
  { command: 'edit.cut', label: 'Cut', keys: ['Ctrl+X'], native: true },
  { command: 'edit.copy', label: 'Copy', keys: ['Ctrl+C'], native: true },
  { command: 'edit.paste', label: 'Paste', keys: ['Ctrl+V'], native: true },
  { command: 'edit.selectAll', label: 'Select all', keys: ['Ctrl+A'], native: true },
  { command: 'edit.find', label: 'Find and replace', keys: ['Ctrl+F'] },
  { command: 'find.next', label: 'Find next', keys: ['F3'] },
  { command: 'find.prev', label: 'Find previous', keys: ['Shift+F3'] },
  { command: 'view.fullscreen', label: 'Fullscreen', keys: ['Ctrl+Shift+F'] },
  { command: 'view.zoomIn', label: 'Zoom in', keys: ['Ctrl++', 'Ctrl+='] },
  { command: 'view.zoomOut', label: 'Zoom out', keys: ['Ctrl+-'] },
  { command: 'view.zoomReset', label: 'Reset zoom', keys: ['Ctrl+0'] },
];

/** Keys handled inside specific widgets rather than through the table. */
export const EXTRA_SHORTCUTS = [
  { label: 'Close menu, dialog or find panel', keys: 'Esc' },
  { label: 'Next or previous match in the find box', keys: 'Enter / Shift+Enter' },
  { label: 'Rename a tab', keys: 'Double-click' },
];

const keymap = new Map();
for (const entry of SHORTCUTS) {
  for (const keys of entry.keys) keymap.set(keys, entry);
}

// Undo and redo inside the find box should edit that box, not the document.
const LEAVE_TO_INPUTS = new Set(['edit.undo', 'edit.redo']);

/**
 * Text shown beside a command in menus.
 * @param {string} command
 * @returns {string} empty when the command has no shortcut
 */
export function labelFor(command) {
  return SHORTCUTS.find((entry) => entry.command === command)?.keys[0] ?? '';
}

/**
 * Normalise a keyboard event to a string such as "Ctrl+Shift+F". Cmd counts
 * as Ctrl. Shift is only recorded for letters and named keys: for symbols it
 * is already baked into `key` ("+" rather than Shift and "=").
 * @param {{key: string, ctrlKey?: boolean, metaKey?: boolean, shiftKey?: boolean, altKey?: boolean}} event
 * @returns {string}
 */
export function comboFromEvent({ key, ctrlKey, metaKey, shiftKey, altKey }) {
  const parts = [];
  if (ctrlKey || metaKey) parts.push('Ctrl');
  if (altKey) parts.push('Alt');
  if (shiftKey && (key.length > 1 || /[a-z]/i.test(key))) parts.push('Shift');
  parts.push(key.length === 1 ? key.toUpperCase() : key);
  return parts.join('+');
}

/**
 * @param {(command: string) => void} run
 * @returns {void}
 */
export function initShortcuts(run) {
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const entry = keymap.get(comboFromEvent(event));
    if (!entry || entry.native) return;
    if (document.querySelector('dialog[open]')) return;
    if (event.target.closest?.('input') && LEAVE_TO_INPUTS.has(entry.command)) return;
    event.preventDefault();
    run(entry.command);
  });
}
