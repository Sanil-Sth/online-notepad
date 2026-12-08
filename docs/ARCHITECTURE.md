# Architecture

## Module flow

`main.js` loads saved data, creates each module and passes in the DOM elements it needs. After that, modules talk to each other through `state.js` (data plus a small event channel) and never reach into each other's DOM.

```
main.js
 ├─ storage.js   loadData() before anything renders; createSaver() autosaves
 ├─ state.js     notes, tabs, settings, history, and on()/emit()
 ├─ editor.js    textarea, undo stack, clipboard, zoom, applies settings
 │   └─ highlights.js   paints find matches behind the textarea
 ├─ find.js      pure matching functions + the find panel
 ├─ tabs.js      tab strip
 ├─ menus.js     menu bar, keyboard navigation, setCommandState()
 ├─ toolbar.js   toolbar buttons and the font dropdowns
 ├─ dialogs.js   shortcuts, version history, special characters, confirm
 ├─ statusbar.js counts, "Saved", transient messages
 ├─ theme.js     data-theme attribute
 ├─ files.js     new, open, save, export, print
 ├─ shortcuts.js key table and handler
 └─ commands.js  command id -> function
```

Menu items and toolbar buttons carry a `data-command` attribute. Clicks and shortcuts both end up in `run(commandId)` in `main.js`, which looks the id up in `commands.js`.

`config.js`, `utils.js` and `logger.js` are leaf modules that anything may import. There are no circular imports.

## State shape

Defined once as JSDoc typedefs in `state.js`:

```
AppState {
  schemaVersion: 1
  notes: Note[]                       tab order
  activeId: string
  settings: { fontFamily, fontSize, zoom, wrap, spellcheck, theme }
  history: { [noteId]: Snapshot[] }   oldest first, at most 20 each
}
Note     { id, title, text, updatedAt }
Snapshot { t, text }
```

The same object, serialised as JSON, is what `storage.js` writes under the `notepad:data` key.

## Events

| Event | Emitted when | Listeners |
| --- | --- | --- |
| `tabs:changed` | tabs added, closed, renamed, reordered or switched | tabs, editor (prunes undo stacks), autosave |
| `active:changed` | the active note changed | editor (loads the text), find, status bar |
| `text:changed` | the active note's text changed | autosave, status bar, find |
| `text:replaced` | text was replaced from outside the textarea | editor (records an undo step, updates the textarea) |
| `settings:changed` | a setting changed | editor, toolbar, theme, menu check marks, autosave |
| `history:changed` | undo or redo availability changed | main (greys out Redo) |
| `selection:changed` | caret or selection moved | status bar |
| `saved` | a write to localStorage succeeded | status bar |
| `message` | something worth telling the user | status bar |
| `editor:focus` | something wants the textarea focused | editor |

## Data flow for a keystroke

1. The textarea fires `input`. `editor.js` adds an undo step if the previous burst of typing has ended, then calls `setActiveText`.
2. `state.js` updates the note and emits `text:changed`.
3. Autosave restarts its 600 ms timer, the status bar restarts its 120 ms timer, and the find panel (if open) restarts its search timer. Nothing renders synchronously.

Edits that do not come from the keyboard (find and replace, insert, restoring a version) go through `replaceActiveText`, so they are undoable and the textarea stays in step.

## Undo

The browser's own undo stack is lost whenever a script sets `textarea.value`, so `editor.js` keeps its own: one past/future stack per note, with typing merged into a single step until the user pauses for 800 ms. The browser's undo is intercepted through `beforeinput` and routed to the same stack.

## Find highlighting

A `<pre>` sits behind the transparent textarea with identical font, padding and wrapping. `highlights.js` fills it with the note's text and `<mark>` around each match in one `innerHTML` write, and the textarea's scroll position is mirrored onto it. Only 3000 marks around the current match are drawn, so a note with 100,000 hits stays responsive. The same layer is used to scroll the current match into view, because its `offsetTop` is already in textarea coordinates.

## Storage

- One key holds everything. `validateData` checks shape and `schemaVersion` on load and falls back to defaults rather than throwing.
- Autosave writes 600 ms after the last change, and on `pagehide` and when the tab becomes hidden.
- Before each write the active note may get a version-history snapshot: only if the text changed, at least 30 s after the previous snapshot, and the note is under 200,000 characters.
- If a write fails, it is retried without history. If that also fails, the status bar says so.
