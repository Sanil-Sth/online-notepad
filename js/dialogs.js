/**
 * Modal dialogs: shortcuts, version history, special characters and a
 * promise-based confirmation. Built on <dialog>, so focus trapping and Esc
 * come from the browser.
 *
 * Exports: initDialogs
 * Depends on: config.js, state.js, shortcuts.js
 */

import { SPECIAL_CHARS } from './config.js';
import { getActiveNote, getState, replaceActiveText } from './state.js';
import { EXTRA_SHORTCUTS, SHORTCUTS } from './shortcuts.js';

function row(...cells) {
  const tr = document.createElement('tr');
  for (const text of cells) {
    const td = document.createElement('td');
    td.textContent = text;
    tr.append(td);
  }
  return tr;
}

/**
 * @param {{insertText: (text: string) => void}} editor
 * @returns {{showShortcuts: Function, showHistory: Function, showSpecialChars: Function, confirm: Function}}
 */
export function initDialogs(editor) {
  const byId = (id) => document.getElementById(id);
  const shortcuts = byId('dialog-shortcuts');
  const history = byId('dialog-history');
  const chars = byId('dialog-chars');
  const confirmDialog = byId('dialog-confirm');

  for (const dialog of document.querySelectorAll('.dialog')) {
    dialog.addEventListener('click', (event) => {
      // A click on the backdrop lands on the dialog element itself.
      if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
    });
  }

  function showShortcuts() {
    const rows = SHORTCUTS.map((entry) => row(entry.label, entry.keys.join('  or  ')));
    rows.push(...EXTRA_SHORTCUTS.map((entry) => row(entry.label, entry.keys)));
    byId('shortcuts-body').replaceChildren(...rows);
    shortcuts.showModal();
  }

  function showHistory() {
    const note = getActiveNote();
    const snapshots = [...(getState().history[note.id] ?? [])].reverse();
    const items = snapshots.map((snapshot) => {
      const item = document.createElement('li');
      const meta = document.createElement('div');
      meta.className = 'history-list__meta';
      const when = document.createElement('div');
      when.textContent = new Date(snapshot.t).toLocaleString();
      const preview = document.createElement('div');
      preview.className = 'history-list__preview';
      preview.textContent = snapshot.text.slice(0, 80) || '(empty)';
      meta.append(when, preview);
      const restore = document.createElement('button');
      restore.type = 'button';
      restore.className = 'button';
      restore.textContent = 'Restore';
      restore.addEventListener('click', () => {
        replaceActiveText(snapshot.text, [0, 0]);
        history.close();
      });
      item.append(meta, restore);
      return item;
    });
    if (items.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No saved versions yet.';
      items.push(empty);
    }
    byId('history-list').replaceChildren(...items);
    history.showModal();
  }

  function showSpecialChars() {
    const grid = byId('char-grid');
    if (grid.children.length === 0) {
      for (const char of SPECIAL_CHARS) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = char;
        button.setAttribute('aria-label', `Insert ${char}`);
        grid.append(button);
      }
      grid.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        chars.close();
        editor.insertText(button.textContent);
      });
    }
    chars.showModal();
  }

  /**
   * @param {{title: string, message: string, confirmLabel?: string}} options
   * @returns {Promise<boolean>}
   */
  function confirm({ title, message, confirmLabel = 'OK' }) {
    byId('dialog-confirm-title').textContent = title;
    byId('dialog-confirm-message').textContent = message;
    byId('dialog-confirm-ok').textContent = confirmLabel;
    confirmDialog.returnValue = 'cancel';
    return new Promise((resolve) => {
      confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'ok'), { once: true });
      confirmDialog.showModal();
    });
  }

  return { showShortcuts, showHistory, showSpecialChars, confirm };
}
