/**
 * Menu bar behaviour: open and close, hover switching, arrow-key navigation
 * and the enabled/checked state of command elements.
 *
 * Exports: initMenus, setCommandState
 * Depends on: shortcuts.js
 */

import { labelFor } from './shortcuts.js';

const ITEM = '[role^="menuitem"]:not(.menubar__button)';

/**
 * Update every element bound to a command, in menus and toolbar alike.
 * @param {string} command
 * @param {{disabled?: boolean, checked?: boolean}} state
 * @returns {void}
 */
export function setCommandState(command, { disabled, checked }) {
  for (const element of document.querySelectorAll(`[data-command="${command}"]`)) {
    if (disabled !== undefined) element.setAttribute('aria-disabled', String(disabled));
    if (checked !== undefined) element.setAttribute('aria-checked', String(checked));
  }
}

/**
 * @param {{bar: HTMLElement, run: (command: string) => void}} deps
 * @returns {void}
 */
export function initMenus({ bar, run }) {
  const buttons = [...bar.querySelectorAll('.menubar__button')];
  let openButton = null;

  for (const label of bar.querySelectorAll('.menu__shortcut')) {
    label.textContent = labelFor(label.closest('[data-command]').dataset.command);
  }

  const menuOf = (button) => button.nextElementSibling;
  const itemsOf = (button) =>
    [...menuOf(button).querySelectorAll(ITEM)].filter((item) => item.getAttribute('aria-disabled') !== 'true');

  function setRoving(active) {
    for (const button of buttons) button.tabIndex = button === active ? 0 : -1;
  }

  function open(button, focus = null) {
    if (openButton && openButton !== button) close();
    openButton = button;
    button.setAttribute('aria-expanded', 'true');
    menuOf(button).classList.add('is-open');
    setRoving(button);
    if (focus) {
      const items = itemsOf(button);
      (focus === 'last' ? items[items.length - 1] : items[0])?.focus();
    }
  }

  function close(restoreFocus = false) {
    if (!openButton) return;
    const button = openButton;
    openButton = null;
    button.setAttribute('aria-expanded', 'false');
    menuOf(button).classList.remove('is-open');
    if (restoreFocus) button.focus();
  }

  function move(button, step, keepOpen) {
    const target = buttons[(buttons.indexOf(button) + step + buttons.length) % buttons.length];
    if (keepOpen) open(target, 'first');
    else {
      setRoving(target);
      target.focus();
    }
  }

  function moveWithin(item, step) {
    const items = itemsOf(openButton);
    const next = items[(items.indexOf(item) + step + items.length) % items.length];
    next?.focus();
  }

  bar.addEventListener('click', (event) => {
    const item = event.target.closest(ITEM);
    if (item) {
      if (item.getAttribute('aria-disabled') === 'true') return;
      close();
      run(item.dataset.command);
      return;
    }
    const button = event.target.closest('.menubar__button');
    if (!button) return;
    if (openButton === button) close();
    else open(button, event.detail === 0 ? 'first' : null);
  });

  // Once a menu is open, moving across the bar switches menus like a desktop app.
  bar.addEventListener('pointerover', (event) => {
    const button = event.target.closest('.menubar__button');
    if (openButton && button && button !== openButton) open(button);
  });

  bar.addEventListener('keydown', (event) => {
    const onItem = event.target.matches(ITEM);
    const button = onItem ? openButton : event.target.closest('.menubar__button');
    if (!button) return;
    const keys = {
      ArrowRight: () => move(button, 1, openButton !== null),
      ArrowLeft: () => move(button, -1, openButton !== null),
      ArrowDown: () => (onItem ? moveWithin(event.target, 1) : open(button, 'first')),
      ArrowUp: () => (onItem ? moveWithin(event.target, -1) : open(button, 'last')),
      Home: () => onItem && itemsOf(button)[0]?.focus(),
      End: () => onItem && itemsOf(button).at(-1)?.focus(),
      Escape: () => close(true),
      Tab: () => close(),
    };
    if (!keys[event.key]) return;
    if (event.key !== 'Tab') event.preventDefault();
    keys[event.key]();
  });

  document.addEventListener('pointerdown', (event) => {
    if (openButton && !bar.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && openButton && !bar.contains(document.activeElement)) close();
  });

  setRoving(buttons[0]);
}
