/**
 * Debug logging. Silent unless `?debug=1` is in the URL or
 * `localStorage.setItem('notepad:debug', '1')` has been run.
 *
 * Exports: debug, warn, error, isDebug
 * Depends on: config.js
 */

import { DEBUG_KEY } from './config.js';

let enabled = null;

/**
 * Whether debug mode is on. The answer is cached because localStorage can
 * throw when storage is blocked, and the check runs on every log call.
 * @returns {boolean}
 */
export function isDebug() {
  if (enabled !== null) return enabled;
  try {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    enabled = params.get('debug') === '1' || globalThis.localStorage?.getItem(DEBUG_KEY) === '1';
  } catch {
    enabled = false;
  }
  return enabled;
}

function write(method, args) {
  if (!isDebug()) return;
  console[method]('[notepad]', ...args);
}

/**
 * @param {...unknown} args
 * @returns {void}
 */
export function debug(...args) {
  write('debug', args);
}

/**
 * @param {...unknown} args
 * @returns {void}
 */
export function warn(...args) {
  write('warn', args);
}

/**
 * @param {...unknown} args
 * @returns {void}
 */
export function error(...args) {
  write('error', args);
}
