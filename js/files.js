/**
 * Creating, opening, saving, exporting and printing documents.
 *
 * Exports: newDocument, openFile, saveAs, printDocument, exportPdf
 * Depends on: config.js, state.js, utils.js, logger.js
 */

import { MAX_OPEN_BYTES } from './config.js';
import { addNote, emit, getActiveNote } from './state.js';
import { safeFileName, textToHtml } from './utils.js';
import { debug, error } from './logger.js';

const MIME_TYPES = { txt: 'text/plain', md: 'text/markdown', html: 'text/html' };

function fail(text, err) {
  error(text, err);
  emit('message', { kind: 'error', text });
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking straight away cancels the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importFile(file) {
  if (file.size > MAX_OPEN_BYTES) {
    fail('That file is too large to open.');
    return;
  }
  try {
    const text = (await file.text()).replace(/\r\n?/g, '\n');
    addNote(text, file.name);
    debug('opened', file.name, text.length);
  } catch (err) {
    fail('The file could not be read.', err);
  }
}

/**
 * Start a new empty note in its own tab.
 * @returns {void}
 */
export function newDocument() {
  addNote('');
  emit('editor:focus');
}

/**
 * Ask for a text file and open it in a new tab.
 * @returns {void}
 */
export function openFile() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt,.text,.md,.log,.csv,.json,text/*';
  input.hidden = true;
  input.addEventListener('change', () => {
    const [file] = input.files;
    input.remove();
    if (file) importFile(file);
  });
  input.addEventListener('cancel', () => input.remove());
  document.body.append(input);
  input.click();
}

/**
 * Download the active note.
 * @param {'txt'|'md'|'html'} [format]
 * @returns {void}
 */
export function saveAs(format = 'txt') {
  try {
    const note = getActiveNote();
    const content = format === 'html' ? textToHtml(note.title, note.text) : note.text;
    const blob = new Blob([content], { type: `${MIME_TYPES[format]};charset=utf-8` });
    download(blob, safeFileName(note.title, format));
    debug('downloaded', format);
  } catch (err) {
    fail('The file could not be saved.', err);
  }
}

/**
 * Print only the document: the page's print styles hide everything except
 * the sheet filled in here.
 * @returns {void}
 */
export function printDocument() {
  const sheet = document.getElementById('print-sheet');
  sheet.textContent = getActiveNote().text;
  window.addEventListener('afterprint', () => sheet.replaceChildren(), { once: true });
  window.print();
}

/**
 * PDF export goes through the print dialog's "Save as PDF" destination.
 * @returns {void}
 */
export function exportPdf() {
  emit('message', { kind: 'info', text: 'Choose Save as PDF in the print dialog.' });
  printDocument();
}
