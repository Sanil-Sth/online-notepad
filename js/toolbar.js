/**
 * Toolbar: command buttons and the two font dropdowns.
 *
 * Exports: initToolbar
 * Depends on: config.js, state.js
 */

import { FONT_FAMILIES, FONT_SIZES } from './config.js';
import { getState, on, updateSettings } from './state.js';

/**
 * Build a listbox-style dropdown inside `root`.
 * @param {HTMLElement} root
 * @param {{value: string|number, label: string, fontFamily?: string}[]} items
 * @param {(value: string) => void} onPick
 * @returns {{select: (value: string|number|null) => void}}
 */
function createDropdown(root, items, onPick) {
  const button = root.querySelector('.dropdown__button');
  const list = root.querySelector('.dropdown__list');

  for (const item of items) {
    const option = document.createElement('li');
    option.className = 'dropdown__option';
    option.setAttribute('role', 'option');
    option.tabIndex = -1;
    option.dataset.value = String(item.value);
    option.textContent = item.label;
    // Each font name is drawn in its own typeface, so this one value varies per row.
    if (item.fontFamily) option.style.fontFamily = item.fontFamily;
    list.append(option);
  }

  const options = () => [...list.children];
  const isOpen = () => list.classList.contains('is-open');

  function open() {
    list.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
    const target = list.querySelector('[aria-selected="true"]') ?? list.firstElementChild;
    target.focus();
    target.scrollIntoView({ block: 'nearest' });
  }

  function close(restoreFocus = false) {
    if (!isOpen()) return;
    list.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
  }

  button.addEventListener('click', () => (isOpen() ? close() : open()));
  button.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });

  list.addEventListener('click', (event) => {
    const option = event.target.closest('.dropdown__option');
    if (!option) return;
    onPick(option.dataset.value);
    close(true);
  });

  list.addEventListener('keydown', (event) => {
    const all = options();
    const position = all.indexOf(document.activeElement);
    const moves = {
      ArrowDown: all[Math.min(position + 1, all.length - 1)],
      ArrowUp: all[Math.max(position - 1, 0)],
      Home: all[0],
      End: all.at(-1),
    };
    if (moves[event.key]) {
      event.preventDefault();
      moves[event.key].focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      document.activeElement.click();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      close();
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target)) close();
  });

  return {
    select(value) {
      for (const option of options()) {
        option.setAttribute('aria-selected', String(option.dataset.value === String(value)));
      }
    },
  };
}

/**
 * @param {{root: HTMLElement, run: (command: string) => void}} deps
 * @returns {void}
 */
export function initToolbar({ root, run }) {
  root.addEventListener('click', (event) => {
    const tool = event.target.closest('.tool[data-command]');
    if (!tool || tool.getAttribute('aria-disabled') === 'true') return;
    run(tool.dataset.command);
  });

  const family = createDropdown(
    root.querySelector('#font-family'),
    FONT_FAMILIES.map((font) => ({ value: font.name, label: font.name, fontFamily: font.stack })),
    (name) => updateSettings({ fontFamily: name })
  );
  const size = createDropdown(
    root.querySelector('#font-size'),
    FONT_SIZES.map((value) => ({ value, label: String(value) })),
    (value) => updateSettings({ fontSize: Number(value) })
  );

  function sync() {
    const { fontFamily, fontSize } = getState().settings;
    family.select(fontFamily);
    size.select(fontSize);
  }

  on('settings:changed', sync);
  sync();
}
