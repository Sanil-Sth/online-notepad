/**
 * Constants shared across modules. Anything a developer might want to tune
 * lives here so it can be found in one place.
 */

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'notepad:data';
export const DEBUG_KEY = 'notepad:debug';

export const AUTOSAVE_DELAY_MS = 600;
export const STATUS_DELAY_MS = 120;
export const FIND_DELAY_MS = 150;
export const MESSAGE_TIMEOUT_MS = 4000;

// Typing is merged into one undo step until the user pauses this long.
export const UNDO_COALESCE_MS = 800;
export const UNDO_LIMIT = 200;

export const HISTORY_LIMIT = 20;
// Snapshots are taken at most this often, otherwise 20 of them would only
// cover the last minute of typing.
export const HISTORY_MIN_INTERVAL_MS = 30000;
// Notes longer than this are not snapshotted; 20 copies would exhaust the
// roughly 5 MB localStorage quota on their own.
export const HISTORY_MAX_CHARS = 200000;

export const MAX_OPEN_BYTES = 5 * 1024 * 1024;
export const MAX_MATCHES = 100000;
// Highlights are real DOM nodes, so only a window of them around the
// current match is rendered.
export const MAX_HIGHLIGHTS = 3000;

export const FONT_SIZE_MIN = 8;
export const FONT_SIZE_MAX = 72;
export const DEFAULT_FONT_SIZE = 18;
export const ZOOM_MIN = 50;
export const ZOOM_MAX = 300;
export const ZOOM_STEP = 10;
export const ZOOM_DEFAULT = 100;

export const DEFAULT_TEXT = 'The quick brown fox jumps over a lazy dog';
export const HOMEPAGE_URL = 'https://onlinenotepad.org/';

export const DEFAULT_FONT_STACK = "'Lato', 'Carlito', 'Segoe UI', Arial, sans-serif";

export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 60, 72];

export const FONT_FAMILIES = [
  { name: 'Andale Mono', stack: "'Andale Mono', 'DejaVu Sans Mono', Menlo, monospace" },
  { name: 'Arial', stack: "Arial, 'Liberation Sans', Helvetica, sans-serif" },
  { name: 'Arial Black', stack: "'Arial Black', 'Arial Bold', Gadget, sans-serif" },
  { name: 'Book Antiqua', stack: "'Book Antiqua', Palatino, 'Palatino Linotype', serif" },
  { name: 'Comic Sans MS', stack: "'Comic Sans MS', 'Comic Neue', cursive" },
  { name: 'Courier New', stack: "'Courier New', 'Liberation Mono', Courier, monospace" },
  { name: 'Georgia', stack: "Georgia, 'DejaVu Serif', serif" },
  { name: 'Helvetica', stack: "Helvetica, Arial, 'Liberation Sans', sans-serif" },
  { name: 'Impact', stack: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif" },
  { name: 'Symbol', stack: "Symbol, 'Standard Symbols PS', fantasy" },
  { name: 'Tahoma', stack: "Tahoma, Verdana, 'DejaVu Sans', sans-serif" },
  { name: 'Terminal', stack: "Terminal, 'Lucida Console', 'DejaVu Sans Mono', monospace" },
  { name: 'Times New Roman', stack: "'Times New Roman', 'Liberation Serif', Times, serif" },
  { name: 'Trebuchet MS', stack: "'Trebuchet MS', 'Lucida Grande', sans-serif" },
  { name: 'Verdana', stack: "Verdana, Geneva, 'DejaVu Sans', sans-serif" },
];

export const SPECIAL_CHARS = [
  '©', '®', '™', '§', '¶', '†', '‡', '•', '…', '–', '—', '‘', '’', '“', '”', '«', '»',
  '°', '±', '×', '÷', '≠', '≤', '≥', '≈', '∞', 'µ', '√', '∑', 'π', 'Ω', '€', '£', '¥',
  '¢', '←', '→', '↑', '↓', '¼', '½', '¾', '²', '³', 'α', 'β', 'γ', 'δ', 'é', 'ñ', 'ü',
];
