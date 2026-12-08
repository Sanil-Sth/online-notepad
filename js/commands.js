/**
 * Maps command ids (the `data-command` values in index.html and the ids in
 * the shortcut table) to functions.
 *
 * Exports: createCommands
 * Depends on: config.js, state.js, files.js, theme.js
 */

import { HOMEPAGE_URL } from './config.js';
import { getActiveNote, getState, updateSettings } from './state.js';
import { exportPdf, newDocument, openFile, printDocument, saveAs } from './files.js';
import { toggleDark } from './theme.js';

const RULE = '-'.repeat(40);

/**
 * @param {Object} deps
 * @param {Object} deps.editor
 * @param {Object} deps.find
 * @param {Object} deps.dialogs
 * @param {{reset: () => boolean}} deps.saver
 * @param {HTMLElement} deps.windowElement
 * @returns {Record<string, () => unknown>}
 */
export function createCommands({ editor, find, dialogs, saver, windowElement }) {
  const toggleSetting = (key) => () => updateSettings({ [key]: !getState().settings[key] });

  function insertRule() {
    const { start } = editor.getSelection();
    const text = getActiveNote().text;
    const atLineStart = start === 0 || text[start - 1] === '\n';
    editor.insertText(`${atLineStart ? '' : '\n'}${RULE}\n`);
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await windowElement.requestFullscreen();
  }

  async function resetData() {
    const confirmed = await dialogs.confirm({
      title: 'Reset app data',
      message: 'This deletes every note, tab, version and setting stored in this browser. It cannot be undone.',
      confirmLabel: 'Delete everything',
    });
    if (confirmed && saver.reset()) window.location.reload();
  }

  return {
    'file.new': newDocument,
    'file.open': openFile,
    'file.save': () => saveAs('txt'),
    'file.print': printDocument,
    'file.exportMd': () => saveAs('md'),
    'file.exportHtml': () => saveAs('html'),
    'file.exportPdf': exportPdf,
    'file.history': dialogs.showHistory,
    'edit.undo': editor.undo,
    'edit.redo': editor.redo,
    'edit.cut': editor.cut,
    'edit.copy': editor.copy,
    'edit.paste': editor.paste,
    'edit.selectAll': editor.selectAll,
    'edit.find': find.open,
    'find.next': find.next,
    'find.prev': find.prev,
    'insert.datetime': () => editor.insertText(new Date().toLocaleString()),
    'insert.rule': insertRule,
    'insert.chars': dialogs.showSpecialChars,
    'view.fullscreen': toggleFullscreen,
    'view.zoomIn': editor.zoomIn,
    'view.zoomOut': editor.zoomOut,
    'view.zoomReset': editor.zoomReset,
    'view.wrap': toggleSetting('wrap'),
    'view.spellcheck': toggleSetting('spellcheck'),
    'view.dark': toggleDark,
    'help.shortcuts': dialogs.showShortcuts,
    'help.homepage': () => window.open(HOMEPAGE_URL, '_blank', 'noopener'),
    'help.reset': resetData,
  };
}
