# Online Notepad

A browser-based plain-text editor modelled on onlinenotepad.org/notepad, built with vanilla HTML, CSS and JavaScript modules. It keeps the original's desktop-style window, menus and toolbar, and adds tabs, autosave, a real find and replace panel, version history and dark mode. There is no build step and no runtime dependency.
<img width="1917" height="1078" alt="image" src="https://github.com/user-attachments/assets/770c56f1-8521-42e4-b217-bdd5903dc70e" />

## Features

**Core (as in the original)**

- Window with title bar, menu bar (File, Edit, Insert, View, Help) and icon toolbar with tooltips
- New, open, save (.txt), print, cut, copy, paste, undo, redo, find and replace, fullscreen
- Font family list (each name shown in its own typeface) and font sizes
- Every shortcut shown in the menus works

**Upgrades**

- Autosave to localStorage with a "Saved" indicator; handles full or blocked storage
- Tabs: rename by double-click, close, reorder by dragging; all persisted
- Status bar: line and column, words, characters, selection length
- Find and replace panel: match case, whole word, regular expressions, "x of y", next and previous, replace, replace all, highlighted matches
- Dark mode (View menu), following the system setting until you choose
- Export as .txt, .md, .html, or PDF through the print dialog
- Font sizes 8 to 72, zoom, word wrap and spellcheck toggles
- Version history: the last 20 snapshots per note, restorable from File > Version history
- Keyboard-operable menus with ARIA roles, visible focus rings

The editor is plain text, so there is no bold, italic or underline.

## Screenshot

Add a screenshot at `docs/screenshot.png` and reference it here once you have one.

## Getting started

Browsers do not load ES modules from `file://`, so serve the folder:

```sh
python3 -m http.server 8080
# or
npx serve
```

Then open `http://localhost:8080`. After the first load the app works offline. Add `?debug=1` to the URL to turn on logging (see [docs/DEBUGGING.md](docs/DEBUGGING.md)).

Run the unit tests (Node 18 or newer, no dependencies):

```sh
node --test
```

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Save | Ctrl+S |
| Open | Ctrl+O |
| Print | Ctrl+P |
| Undo | Ctrl+Z |
| Redo | Ctrl+Y or Ctrl+Shift+Z |
| Cut, copy, paste, select all | Ctrl+X, Ctrl+C, Ctrl+V, Ctrl+A |
| Find and replace | Ctrl+F |
| Find next, previous | F3, Shift+F3 |
| Fullscreen | Ctrl+Shift+F |
| Zoom in, out, reset | Ctrl++ (or Ctrl+=), Ctrl+-, Ctrl+0 |
| Close menu, dialog or find panel | Esc |

On macOS, Cmd works wherever Ctrl is listed. The zoom keys replace the browser's page zoom while the app has focus.

## Project structure

```
online-notepad/
├── index.html          page markup, inline SVG icon sprite, dialogs
├── package.json        marks the folder as ES modules; `npm test`
├── README.md
├── LICENSE
├── .editorconfig  .eslintrc.json  .prettierrc
├── css/
│   ├── base.css        reset, design tokens, page background
│   ├── layout.css      window, title bar, toolbar, editor, status bar, print
│   ├── components.css  menus, dropdowns, tooltips, tabs, find panel, dialogs
│   └── themes.css      dark palette
├── js/
│   ├── main.js         entry point, wires modules together
│   ├── config.js       every tunable constant
│   ├── state.js        notes, tabs, settings, history, event channel
│   ├── storage.js      localStorage load/save, validation, autosave
│   ├── editor.js       textarea, undo/redo, clipboard, zoom, settings
│   ├── highlights.js   find-match layer behind the textarea
│   ├── menus.js        menu bar and keyboard navigation
│   ├── toolbar.js      toolbar buttons and font dropdowns
│   ├── find.js         matching logic and find panel
│   ├── files.js        new, open, save, export, print
│   ├── shortcuts.js    shortcut table and handler
│   ├── tabs.js         tab strip
│   ├── dialogs.js      shortcuts, history, special characters, confirm
│   ├── statusbar.js    counts and messages
│   ├── theme.js        light and dark
│   ├── commands.js     command id to function map
│   ├── utils.js        pure helpers
│   └── logger.js       debug logging
├── docs/
│   ├── ARCHITECTURE.md
│   └── DEBUGGING.md
└── tests/              node:test suites for the pure logic
```

Differences from the suggested layout: icons are an inline SVG sprite in `index.html` rather than separate files under `assets/` (one place to edit, no extra requests), and `config.js`, `highlights.js`, `dialogs.js`, `statusbar.js`, `theme.js`, `commands.js` and `logger.js` were added to keep each module under 300 lines with a single job.

## How it works

`state.js` holds one object: the notes in tab order, the active note, settings and version history. Modules change it through functions in `state.js` and react to its events; they do not touch each other's DOM. `storage.js` serialises that object under one localStorage key, 600 ms after the last change. On load it is validated and any bad data falls back to defaults. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the event table and data flow.

## Configuration

Everything tunable is in `js/config.js`: storage keys, autosave and status delays, undo limits, history limit and interval, font size and zoom ranges, the font and size lists, the default text and the Homepage link. Colours, fonts and spacing are CSS custom properties in `css/base.css`, with dark values in `css/themes.css`.

## Browser support and known limitations

- Current Chrome, Edge, Firefox and Safari. Needs ES modules, `<dialog>`, `scrollbar-gutter` and regex lookbehind.
- localStorage holds about 5 MB per site. Notes over 200,000 characters get no version history; if storage fills up, history is dropped before saving fails.
- Reading the clipboard from the Paste button needs browser permission. If it is blocked, use Ctrl+V.
- The font list arrow-button scrollbar uses `::-webkit-scrollbar` and appears in Chrome, Edge and Safari; Firefox shows a thin scrollbar without arrows. Hidden-by-default overlay scrollbars on some systems also hide it.
- The listed fonts depend on what is installed; missing ones fall back to a similar family.
- Lato is used if installed, otherwise Carlito, Segoe UI or Arial. No font files are bundled.
- Undo history is kept in memory and is lost on reload; version history is not.
- Find highlights are drawn in a layer behind the textarea, so with word wrap off on very long lines they depend on the two scroll positions staying in step.

## Troubleshooting

See [docs/DEBUGGING.md](docs/DEBUGGING.md).

## Contributing and code style

Two-space indent, semicolons, single quotes, `const` by default, strict equality, no globals. `.editorconfig`, `.prettierrc` and `.eslintrc.json` encode this; the app does not need them to run. To check:

```sh
npx eslint js tests
npx prettier --check .
```

Comments explain why, not what. Keep modules to one job and under about 300 lines, put constants in `config.js`, and add a test for any new pure logic.

## License

MIT. See [LICENSE](LICENSE).
