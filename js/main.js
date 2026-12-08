/**
 * Entry point. Loads saved data, creates each module and connects them.
 * Modules talk through state.js events; this file only passes in the DOM
 * elements and the command runner.
 *
 * Depends on: every other module
 */

import { createCommands } from './commands.js';
import { initDialogs } from './dialogs.js';
import { createEditor } from './editor.js';
import { initFind } from './find.js';
import { initMenus, setCommandState } from './menus.js';
import { createSaver, loadData, storageChars, validateData } from './storage.js';
import { emit, getState, on, replaceState } from './state.js';
import { initShortcuts } from './shortcuts.js';
import { initStatusBar } from './statusbar.js';
import { initTabs } from './tabs.js';
import { initTheme, isDark } from './theme.js';
import { initToolbar } from './toolbar.js';
import { debug, error, isDebug } from './logger.js';

function boot() {
  const saver = createSaver();
  let editor = null;

  initStatusBar({
    bar: document.querySelector('.statusbar'),
    getSelection: () => editor.getSelection(),
  });

  const saved = loadData();
  if (saved) replaceState(saved);

  initTheme();
  editor = createEditor({
    root: document.getElementById('editor'),
    textarea: document.getElementById('document'),
    layer: document.getElementById('highlights'),
  });
  const find = initFind({ panel: document.getElementById('find'), editor });
  const dialogs = initDialogs(editor);
  const commands = createCommands({
    editor,
    find,
    dialogs,
    saver,
    windowElement: document.getElementById('window'),
  });

  function run(command) {
    const action = commands[command];
    if (!action) {
      error('unknown command', command);
      return;
    }
    Promise.resolve()
      .then(action)
      .catch((err) => {
        error('command failed', command, err);
        emit('message', { kind: 'error', text: 'That command could not be completed.' });
      });
  }

  initMenus({ bar: document.getElementById('menubar'), run });
  initToolbar({ root: document.getElementById('toolbar'), run });
  initTabs({
    root: document.getElementById('tabs'),
    confirmClose: (note) =>
      dialogs.confirm({
        title: 'Close note',
        message: `Close "${note.title}" and delete its text?`,
        confirmLabel: 'Close note',
      }),
  });
  initShortcuts(run);

  on('history:changed', ({ canRedo }) => setCommandState('edit.redo', { disabled: !canRedo }));
  on('settings:changed', () => {
    const { wrap, spellcheck } = getState().settings;
    setCommandState('view.wrap', { checked: wrap });
    setCommandState('view.spellcheck', { checked: spellcheck });
    setCommandState('view.dark', { checked: isDark() });
  });
  emit('settings:changed');

  for (const event of ['text:changed', 'tabs:changed', 'settings:changed']) {
    on(event, saver.schedule);
  }
  window.addEventListener('pagehide', saver.flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saver.flush();
  });

  if (isDebug()) {
    // Read-only view for the console; copies keep callers from mutating live state.
    window.__notepad = Object.freeze({
      getState: () => structuredClone(getState()),
      storageChars,
      validate: (json) => validateData(JSON.parse(json)),
    });
  }
  debug('ready');
}

boot();
