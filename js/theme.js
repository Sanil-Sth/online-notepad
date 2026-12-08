/**
 * Light and dark theme. With no explicit choice the stylesheet follows the
 * system setting on its own; this module only sets `data-theme` when the
 * user picked a side in View > Dark mode.
 *
 * Exports: initTheme, isDark, toggleDark
 * Depends on: state.js
 */

import { emit, getState, on, updateSettings } from './state.js';

const query = () => window.matchMedia('(prefers-color-scheme: dark)');

/** @returns {boolean} whether the dark palette is showing */
export function isDark() {
  const { theme } = getState().settings;
  return theme === 'system' ? query().matches : theme === 'dark';
}

/** @returns {void} */
export function toggleDark() {
  updateSettings({ theme: isDark() ? 'light' : 'dark' });
}

function apply() {
  const { theme } = getState().settings;
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

/** @returns {void} */
export function initTheme() {
  apply();
  on('settings:changed', apply);
  // Lets the menu's check mark follow the system setting while it is in charge.
  query().addEventListener('change', () => emit('settings:changed'));
}
