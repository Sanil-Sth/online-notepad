/**
 * The tab strip: select, close, rename on double-click and reorder by drag.
 * The strip is re-rendered when the tab list changes, never on keystrokes.
 *
 * Exports: initTabs
 * Depends on: state.js
 */

import { addNote, closeNote, emit, getState, moveNote, on, renameNote, selectNote } from './state.js';

const CLOSE_ICON = '<svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>';

/**
 * @param {{root: HTMLElement, confirmClose: (note: import('./state.js').Note) => Promise<boolean>}} deps
 * @returns {void}
 */
export function initTabs({ root, confirmClose }) {
  const list = root.querySelector('.tabs__list');
  let dragId = null;
  let dropIndex = null;

  function createTab(note, active) {
    const item = document.createElement('div');
    item.className = active ? 'tab tab--active' : 'tab';
    item.setAttribute('role', 'presentation');
    item.draggable = true;
    item.dataset.id = note.id;

    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'tab__label';
    label.setAttribute('role', 'tab');
    label.setAttribute('aria-selected', String(active));
    label.tabIndex = active ? 0 : -1;
    label.textContent = note.title;
    label.title = note.title;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'tab__close';
    close.tabIndex = -1;
    close.setAttribute('aria-label', `Close ${note.title}`);
    close.innerHTML = CLOSE_ICON;

    item.append(label, close);
    return item;
  }

  function render() {
    const { notes, activeId } = getState();
    list.replaceChildren(...notes.map((note) => createTab(note, note.id === activeId)));
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  async function requestClose(id) {
    const note = getState().notes.find((item) => item.id === id);
    if (!note) return;
    if (note.text.trim() === '' || (await confirmClose(note))) closeNote(id);
  }

  function startRename(item) {
    const note = getState().notes.find((entry) => entry.id === item.dataset.id);
    const label = item.querySelector('.tab__label');
    const input = document.createElement('input');
    input.className = 'tab__input';
    input.value = note.title;
    input.maxLength = 60;
    input.setAttribute('aria-label', 'Note name');
    item.draggable = false;
    label.replaceWith(input);
    input.focus();
    input.select();

    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      if (!(commit && renameNote(note.id, input.value))) render();
      emit('editor:focus');
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') finish(true);
      else if (event.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
  }

  list.addEventListener('click', (event) => {
    const item = event.target.closest('.tab');
    if (!item) return;
    if (event.target.closest('.tab__close')) requestClose(item.dataset.id);
    else if (event.target.closest('.tab__label')) {
      selectNote(item.dataset.id);
      emit('editor:focus');
    }
  });

  list.addEventListener('dblclick', (event) => {
    const item = event.target.closest('.tab');
    if (item && event.target.closest('.tab__label')) startRename(item);
  });

  list.addEventListener('keydown', (event) => {
    if (!event.target.matches('.tab__label')) return;
    const { notes, activeId } = getState();
    const position = notes.findIndex((note) => note.id === activeId);
    const targets = { ArrowRight: position + 1, ArrowLeft: position - 1, Home: 0, End: notes.length - 1 };
    const next = notes[targets[event.key]];
    if (!next) return;
    event.preventDefault();
    selectNote(next.id);
    list.querySelector('[aria-selected="true"]').focus();
  });

  list.addEventListener('dragstart', (event) => {
    const item = event.target.closest('.tab');
    if (!item) return;
    dragId = item.dataset.id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragId);
  });

  list.addEventListener('dragover', (event) => {
    if (dragId === null) return;
    event.preventDefault();
    for (const mark of list.querySelectorAll('.tab--drop-before, .tab--drop-after')) {
      mark.classList.remove('tab--drop-before', 'tab--drop-after');
    }
    const item = event.target.closest('.tab');
    if (!item) {
      dropIndex = null;
      return;
    }
    const rect = item.getBoundingClientRect();
    const after = event.clientX > rect.left + rect.width / 2;
    dropIndex = [...list.children].indexOf(item) + (after ? 1 : 0);
    item.classList.add(after ? 'tab--drop-after' : 'tab--drop-before');
  });

  list.addEventListener('drop', (event) => {
    event.preventDefault();
    if (dragId !== null && dropIndex !== null) moveNote(dragId, dropIndex);
  });

  list.addEventListener('dragend', () => {
    dragId = null;
    dropIndex = null;
    render();
  });

  root.querySelector('.tabs__add').addEventListener('click', () => {
    addNote('');
    emit('editor:focus');
  });

  on('tabs:changed', render);
  render();
}
