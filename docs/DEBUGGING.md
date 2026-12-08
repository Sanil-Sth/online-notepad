# Debugging

## Turn on debug mode

Either add `?debug=1` to the URL, or run this once in the browser console and reload:

```js
localStorage.setItem('notepad:debug', '1');
```

Turn it off again with `localStorage.removeItem('notepad:debug')`.

In debug mode the app logs load, restore, save, tab changes, find and errors to the console with a `[notepad]` prefix, and exposes a read-only object:

```js
__notepad.getState();       // deep copy of the current state
__notepad.storageChars();   // size of the saved data, in characters
__notepad.validate(localStorage.getItem('notepad:data'));  // what a reload would accept, or null
```

Failures that matter to the user (storage full, clipboard blocked, unreadable file) also appear as a short message at the left of the status bar.

## The page is blank, or nothing responds

The app uses ES modules, which browsers refuse to load from a `file://` address. Serve the folder instead:

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080`. Check the console for a red module error; a wrong import path shows up there.

## Data is not saving

1. Look at the left of the status bar. "Saved" appears about 600 ms after you stop typing. An error message there says why it failed.
2. Private browsing or blocked site data can make `localStorage` throw. Run `localStorage.setItem('x', '1')` in the console to see.
3. Run `__notepad.storageChars()`. Browsers allow roughly 5 million characters per site. If the app is near that, version history is dropped first, then saving fails.
4. Run `__notepad.validate(localStorage.getItem('notepad:data'))`. If it returns `null` the stored data is unusable and will be replaced on the next save. The `schemaVersion` must be `1`.

## Shortcuts do not fire

- Check the status bar and console for errors first; a script error at load stops every handler from registering.
- Ctrl+W, Ctrl+T, Ctrl+N and Ctrl+Shift+N belong to the browser and cannot be overridden by a page.
- Shortcuts are ignored while a dialog is open.
- Ctrl+Z and Ctrl+Y inside the Find or Replace boxes edit that box on purpose.
- Cut, copy, paste and select all are left to the browser, so they work only while the editor has focus.
- Compare against `SHORTCUTS` in `js/shortcuts.js`. Use `comboFromEvent` in the console to see what a key press produces if a combination is not recognised.

## Menus do not close

Menus close on an outside click, on Esc, when a command is chosen, and on Tab. If one stays open, check the console for an error thrown inside a command; `run` in `main.js` logs it as `command failed`.

## A font does not apply

The list names fonts such as Andale Mono and Impact, which are installed on Windows and macOS but not everywhere. When a font is missing the browser uses the next family in its stack (see `FONT_FAMILIES` in `js/config.js`). To confirm what is applied:

```js
getComputedStyle(document.documentElement).getPropertyValue('--editor-font');
getComputedStyle(document.getElementById('document')).fontFamily;
```

## Find highlights are offset from the text

The highlight layer must wrap exactly like the textarea. If you change the editor's padding, font or `scrollbar-gutter`, change `.editor__highlights` in `css/layout.css` to match. The two share one rule there.

## Start from a clean slate

Help > Reset app data deletes all notes, versions and settings after a confirmation. From the console: `localStorage.removeItem('notepad:data')`, then reload.
