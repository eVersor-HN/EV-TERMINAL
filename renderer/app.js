'use strict';
/* global T, I18N, setLang, onLang, applyStaticText, nx, Terminal, FitAddon, SerializeAddon, WebLinksAddon, THEMES, THEME_HELPERS, WALL_PRESETS */

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const saveLines = () => Math.max(0, Number(state.input && state.input.autosave && state.input.autosave.lines) || 3000);   // lines per pane kept across restarts

/*
 * Model
 *   tab  = { id, name, created, focusPane, layout }
 *   node = { type:'pane', id, shellId, cwd }
 *        | { type:'split', dir:'row'|'col', ratio, a:node, b:node }
 *   'row' = side by side (vertical divider) · 'col' = stacked (horizontal divider)
 */
const state = {
  version: 2,
  tabs: [],
  activeId: null,
  theme: 'corpred',
  fontSize: 14,
  sidebarWidth: 260,
  counter: 0,
  defaultShell: null,
  customThemes: {},
  look: {},
};
const LOOK_DEFAULTS = {
  wallpaper: null,          // null | { kind:'image', name } | { kind:'preset', id }
  wallTint: 0.65,           // 0 = pure wallpaper … 1 = solid theme background
  wallBlur: 0,
  wallFit: 'cover',         // cover | contain | tile | center
  wallScope: 'terminal',    // terminal | window
  wallColor1: null,         // own colors for the painted scenes (null = theme accent / accent 2)
  wallColor2: null,
  fontFamily: 'IBM Plex Mono',
  lineHeight: 1.15,
  cursorStyle: 'bar',
  cursorBlink: true,
  scan: 'theme',            // theme | on | off
  glow: 'theme',            // theme | on | off
  paneDim: true,
  paneDimLevel: 22,         // % dimming of inactive panes (0 = off … 100 = hidden)
  fontWeight: 'normal',      // terminal text weight
  fontWeightBold: 'bold',
  letterSpacing: 0,
  uiFont: 'IBM Plex Mono',  // interface font
  uiScale: 1,               // whole-window zoom
  importedFonts: {},        // file -> family name
  renderer: 'gpu',          // gpu (WebGL, falls back automatically) | dom
  sidebar: true,            // session list shown (Ctrl+Shift+B)
  ligatures: false,         // font ligatures (forces the DOM renderer)
  barResize: true,          // bars can be resized with the mouse
  titleH: 34, tabH: 30, statusH: 24,
};
const BAR_LIMITS = { titleH: [26, 56], tabH: [22, 52], statusH: [18, 40] };
state.look = { ...LOOK_DEFAULTS };
// animated background effect (renderer/fx.js); colors null = follow the active theme
const FX_DEFAULTS = { id: null, opacity: 0.35, speed: 1, density: 1, color1: null, color2: null, fps: 30 };
state.fx = { ...FX_DEFAULTS };
// keyboard + mouse (renderer/input.js). Every action can have several key combos.
const KEY_DEFAULTS = {
  copy: ['Ctrl+C', 'Ctrl+Shift+C'], paste: ['Ctrl+V', 'Ctrl+Shift+V'], selectAll: ['Ctrl+Shift+A'],
  search: ['Ctrl+Shift+F'], clear: ['Ctrl+Shift+K'],
  newTab: ['Ctrl+Shift+T'], closePane: ['Ctrl+Shift+W'], splitRight: ['Ctrl+Shift+D'], splitDown: ['Ctrl+Shift+E'],
  zoomPane: ['Ctrl+Shift+Z'], nextTab: ['Ctrl+Tab'], prevTab: ['Ctrl+Shift+Tab'],
  focusLeft: ['Alt+Left'], focusRight: ['Alt+Right'], focusUp: ['Alt+Up'], focusDown: ['Alt+Down'],
  fontUp: ['Ctrl+=', 'Ctrl++', 'Ctrl+Shift++'], fontDown: ['Ctrl+-'], fontReset: ['Ctrl+0'], settings: ['Ctrl+,'],
  uiUp: ['Ctrl+Shift+Up'], uiDown: ['Ctrl+Shift+Down'], uiReset: ['Ctrl+Shift+Home'],
  fullscreen: ['F11'], toggleSidebar: ['Ctrl+Shift+B'], focusMode: ['Ctrl+Shift+M'],
  prevCommand: ['Ctrl+Up'], nextCommand: ['Ctrl+Down'], broadcast: ['Ctrl+Shift+I'], palette: ['Ctrl+Shift+P'],
  reopenTab: ['Ctrl+Shift+R'], renameTab: ['Ctrl+Shift+N'],
  record: ['Ctrl+Shift+L'], newPrivate: ['Ctrl+Shift+Y'],
};
const INPUT_DEFAULTS = {
  copyOnSelect: false,
  rightClick: 'smart',     // smart (copy selection, else paste) | paste | menu | none
  middleClick: 'paste',    // paste | none
  linkClick: 'ctrl',       // ctrl (Ctrl+click opens) | click | off
  pasteWarn: true,         // ask before pasting several lines (they would run right away)
  bell: 'flash',           // flash | sound | off
  scrollSpeed: 1,
  scrollback: 10000,
  wordSeparator: ' ()[]{}\'"`,;|<>',
  notify: true,             // notification when a long command finishes
  notifySecs: 10,
  notifyAlways: false,      // false = only when the window/tab is not in view
  editor: 'auto',           // auto | vscode | cursor | npp | default | custom
  editorTemplate: '',
  hotkey: { enabled: false, combo: 'Ctrl+Alt+T', mode: 'toggle', height: 50, hideOnBlur: true },
  autosave: { enabled: true, secs: 5, lines: 3000 },   // crash / power-loss safety
  recAll: false,            // record every new session to a log file
  updateCheck: true,        // look for a newer release on GitHub (once a day)
  lastUpdateCheck: 0,
};
const inputDefaults = () => ({ ...JSON.parse(JSON.stringify(INPUT_DEFAULTS)), keys: JSON.parse(JSON.stringify(KEY_DEFAULTS)) });
state.profiles = [];        // [{ id, name, base, exe, args, cwd, env, startCmd, color }]
state.closedTabs = [];      // recently closed sessions (reopen)
state.input = inputDefaults();

/*
 * Syntax colors. A color ref is an ANSI name (follows the theme's terminal palette),
 * a UI name prefixed "ui:" (follows the theme's interface colors) or a "#rrggbb" hex.
 */
const SYNTAX_TOKENS = ['Command', 'Parameter', 'String', 'Variable', 'Operator', 'Keyword', 'Number', 'Type', 'Member', 'Comment', 'Error', 'Default', 'InlinePrediction'];
const PROMPT_PARTS = ['admin', 'prefix', 'path', 'git', 'symbol'];
const SYNTAX_PRESETS = {
  theme: { label: 'THEME', tokens: {
    Command: { c: 'ui:accent', b: 1 }, Parameter: { c: 'cyan' }, String: { c: 'green' }, Variable: { c: 'brightMagenta' },
    Operator: { c: 'ui:muted' }, Keyword: { c: 'ui:accent2', b: 1 }, Number: { c: 'brightYellow' }, Type: { c: 'blue' },
    Member: { c: 'brightCyan' }, Comment: { c: 'ui:muted', i: 1 }, Error: { c: 'ui:danger', b: 1 }, Default: { c: 'ui:text' },
    InlinePrediction: { c: 'ui:muted', i: 1 } },
    prompt: { admin: { c: 'ui:danger', b: 1 }, prefix: { c: 'ui:muted' }, path: { c: 'ui:accent', b: 1 }, git: { c: 'ui:accent2' }, symbol: { c: 'ui:text' } } },
  neon: { label: 'NEON', tokens: {
    Command: { c: 'ui:accent', b: 1 }, Parameter: { c: 'ui:accent2' }, String: { c: 'brightGreen' }, Variable: { c: 'brightCyan' },
    Operator: { c: 'ui:accent2' }, Keyword: { c: 'brightMagenta', b: 1 }, Number: { c: 'ui:accent' }, Type: { c: 'brightBlue' },
    Member: { c: 'brightCyan' }, Comment: { c: 'ui:muted', i: 1 }, Error: { c: 'ui:danger', b: 1 }, Default: { c: 'brightWhite' },
    InlinePrediction: { c: 'ui:muted', i: 1 } },
    prompt: { admin: { c: 'ui:danger', b: 1 }, prefix: { c: 'ui:accent2' }, path: { c: 'ui:accent', b: 1 }, git: { c: 'brightMagenta' }, symbol: { c: 'ui:accent' } } },
  minimal: { label: 'MINIMAL', tokens: {
    Command: { c: 'ui:text', b: 1 }, Parameter: { c: 'ui:muted' }, String: { c: 'ui:accent' }, Variable: { c: 'ui:text' },
    Operator: { c: 'ui:muted' }, Keyword: { c: 'ui:text', b: 1 }, Number: { c: 'ui:text' }, Type: { c: 'ui:muted' },
    Member: { c: 'ui:text' }, Comment: { c: 'ui:muted', i: 1 }, Error: { c: 'ui:danger' }, Default: { c: 'ui:text' },
    InlinePrediction: { c: 'ui:muted' } },
    prompt: { admin: { c: 'ui:danger', b: 1 }, prefix: { c: 'ui:muted' }, path: { c: 'ui:text', b: 1 }, git: { c: 'ui:muted' }, symbol: { c: 'ui:accent' } } },
  classic: { label: 'CLASSIC', tokens: {
    Command: { c: 'brightYellow' }, Parameter: { c: 'brightBlack' }, String: { c: 'cyan' }, Variable: { c: 'brightGreen' },
    Operator: { c: 'brightBlack' }, Keyword: { c: 'brightGreen' }, Number: { c: 'brightWhite' }, Type: { c: 'white' },
    Member: { c: 'brightWhite' }, Comment: { c: 'green' }, Error: { c: 'brightRed' }, Default: { c: 'white' },
    InlinePrediction: { c: 'brightBlack' } },
    prompt: { admin: { c: 'brightRed', b: 1 }, prefix: { c: 'white' }, path: { c: 'white' }, git: { c: 'magenta' }, symbol: { c: 'white' } } },
};
const COMPLETE_DEFAULTS = { mode: 'menu', predict: 'inline', ignoreCase: true };
const syntaxDefaults = () => ({ enabled: true, colorPrompt: true, git: true, complete: { ...COMPLETE_DEFAULTS }, ...JSON.parse(JSON.stringify(SYNTAX_PRESETS.theme)) });
state.syntax = syntaxDefaults();

const ANSI_SGR = { black: 30, red: 31, green: 32, yellow: 33, blue: 34, magenta: 35, cyan: 36, white: 37,
  brightBlack: 90, brightRed: 91, brightGreen: 92, brightYellow: 93, brightBlue: 94, brightMagenta: 95, brightCyan: 96, brightWhite: 97 };
function refHex(ref, t) {
  if (!ref) return t.term.foreground;
  if (ref.startsWith('#')) return ref;
  if (ref.startsWith('ui:')) return t.ui[ref.slice(3)] || t.ui.text;
  return t.term[ref] || t.term.foreground;
}
function sgrOf(spec, t) {
  const parts = [];
  if (spec.b) parts.push(1);
  if (spec.i) parts.push(3);
  const ref = spec.c || '';
  if (ANSI_SGR[ref]) parts.push(ANSI_SGR[ref]);          // palette color: recolors live with the theme
  else {
    const h = refHex(ref, t).replace('#', '');
    const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
    parts.push(38, 2, parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16));
  }
  return parts.join(';');
}
function syntaxConfig(t) {
  const S = state.syntax;
  const complete = { ...COMPLETE_DEFAULTS, ...(S.complete || {}) };
  if (!S.enabled) return { colorPrompt: false, git: false, tokens: {}, prompt: {}, complete };
  const tokens = {}, prompt = {};
  for (const k of SYNTAX_TOKENS) if (S.tokens[k]) tokens[k] = sgrOf(S.tokens[k], t);
  for (const k of PROMPT_PARTS) if (S.prompt[k]) prompt[k] = sgrOf(S.prompt[k], t);
  return { colorPrompt: !!S.colorPrompt, git: !!S.git, tokens, prompt, complete };
}
let synTimer = null;
function pushSyntax(t, now) {
  const cfg = syntaxConfig(t || currentTheme());
  clearTimeout(synTimer);
  if (now) return nx.syntaxWrite(cfg);
  synTimer = setTimeout(() => nx.syntaxWrite(cfg), 300);
}
const panes = new Map();     // paneId -> runtime { node, tabId, el, xt, term, fit, ser, opened, alive, spawning, dirty, cache }
const hosts = new Map();     // tabId  -> host element
const activity = new Set();  // tabIds with unseen output
let shells = [];
let modalOpen = false;

const tabById = (id) => state.tabs.find((t) => t.id === id);
const activeTab = () => tabById(state.activeId);
const shellOf = (id) => shells.find((s) => s.id === id) || shells[0] || { short: '?', label: '?' };

/* ====================== tree helpers ====================== */
function paneNodes(n, out = []) {
  if (!n) return out;
  if (n.type === 'pane') out.push(n); else { paneNodes(n.a, out); paneNodes(n.b, out); }
  return out;
}
function replaceNode(n, id, repl) {
  if (n.type === 'pane') return n.id === id ? repl : n;
  n.a = replaceNode(n.a, id, repl);
  n.b = replaceNode(n.b, id, repl);
  return n;
}
function removeNode(n, id) {
  if (n.type === 'pane') return n;
  if (n.a.type === 'pane' && n.a.id === id) return n.b;
  if (n.b.type === 'pane' && n.b.id === id) return n.a;
  n.a = removeNode(n.a, id);
  n.b = removeNode(n.b, id);
  return n;
}
function focusedNode(tab) {
  const list = paneNodes(tab.layout);
  return list.find((p) => p.id === tab.focusPane) || list[0];
}

/* ====================== persistence ====================== */
function snapNode(n) {
  if (n.type === 'split') return { type: 'split', dir: n.dir, ratio: n.ratio, a: snapNode(n.a), b: snapNode(n.b) };
  const p = panes.get(n.id);
  if (p && p.opened && p.dirty && (p.touched || p.restoredFrom == null)) { p.cache = saveLines() ? p.ser.serialize({ scrollback: saveLines() }) : ''; p.dirty = false; }
  const buffer = p ? (p.restoredFrom != null && !p.touched ? p.restoredFrom : p.cache) : n.buffer;
  return { type: 'pane', id: n.id, shellId: n.shellId, profile: n.profile || null, cwd: n.cwd, noDim: !!n.noDim, rec: !!(p ? p.rec : n.rec), buffer };
}
// private sessions: layout and folders are kept, their screen content is not
const noBuffers = (n) => (n.type === 'split' ? { ...n, a: noBuffers(n.a), b: noBuffers(n.b) } : { ...n, buffer: null });
function snapshot() {
  return {
    ...state,
    tabs: state.tabs.map((t) => ({ id: t.id, name: t.name, color: t.color || null, private: !!t.private, created: t.created, focusPane: t.focusPane, layout: t.private ? noBuffers(snapNode(t.layout)) : snapNode(t.layout) })),
  };
}
let saveBusy = false, saveAgain = false;
async function save() {
  // a save requested while one is in flight runs right after it (changes are never dropped)
  if (saveBusy) { saveAgain = true; return; }
  saveBusy = true;
  try {
    do { saveAgain = false; await nx.saveState(snapshot()); } while (saveAgain);
  } finally { saveBusy = false; }
}
let saveTimer = null;
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); };

/* ====================== themes & look ====================== */
const allThemes = () => ({ ...THEMES, ...state.customThemes });
const currentTheme = () => allThemes()[state.theme] || THEMES.corpred;
const stackOf = (f) => `'${String(f).replace(/['"\;{}]/g, '')}', 'Cascadia Mono', Consolas, monospace`;
const fontStack = () => stackOf(state.look.fontFamily);

// register fonts the user imported (stored in %APPDATA%\\Terminal\\fonts)
const loadedFonts = new Set();
async function loadImportedFonts() {
  const files = await nx.fontList();
  await Promise.all(files.map(async (file) => {
    const family = state.look.importedFonts[file] || file.replace(/\.[^.]+$/, '');
    const key = file + '|' + family;
    if (loadedFonts.has(key)) return;
    try {
      const ff = new FontFace(family, `url("nxfont://${encodeURIComponent(file)}")`);
      document.fonts.add(await ff.load());
      loadedFonts.add(key);
    } catch (e) { console.warn('font load failed', file, e); }
  }));
}

function applyTheme(key) {
  state.theme = allThemes()[key] ? key : 'corpred';
  applyLook();
}

function termTheme(t) {
  const tt = { ...t.term };
  if (state.look.wallpaper || fxActive()) tt.background = '#00000000';
  return tt;
}

// apply theme (or an editor draft for live preview) + all look settings
function applyLook(draft) {
  const t = draft || currentTheme();
  const L = state.look;
  const r = document.documentElement.style;
  for (const k of THEME_HELPERS.UI_KEYS) r.setProperty('--' + k, t.ui[k]);
  const themeGlow = t.ui.glow && t.ui.glow !== 'none';
  const glow = L.glow === 'on' || (L.glow === 'theme' && themeGlow);
  r.setProperty('--glow', glow ? `0 0 12px ${THEME_HELPERS.hexA(t.ui.accent, 0.35)}` : 'none');
  document.body.classList.toggle('scan', L.scan === 'on' || (L.scan === 'theme' && !!t.ui.scan));
  const dim = L.paneDim === false ? 0 : Math.max(0, Math.min(100, Number(L.paneDimLevel) || 0));
  r.setProperty('--pane-dim', String(1 - dim / 100));
  document.body.classList.toggle('nodim', dim === 0);
  r.setProperty('--mono', stackOf(L.uiFont));
  if (applyLook.zoom !== L.uiScale) { applyLook.zoom = L.uiScale; nx.setZoom(L.uiScale); }
  applyWall(t);
  for (const [k, v] of [['titleH', '--titleh'], ['tabH', '--tabh'], ['statusH', '--statush']]) {
    const [lo, hi] = BAR_LIMITS[k];
    r.setProperty(v, clamp(Number(L[k]) || LOOK_DEFAULTS[k], lo, hi) + 'px');
  }
  document.body.classList.toggle('bars-locked', L.barResize === false);
  document.body.classList.toggle('liga', !!L.ligatures);
  if (typeof applyChrome === 'function') applyChrome();
  fxApply();
  pushSyntax(t);
  const tt = termTheme(t);
  for (const p of panes.values()) {
    const o = p.term.options;
    o.theme = tt;
    o.fontFamily = fontStack();
    o.fontSize = state.fontSize;
    o.lineHeight = L.lineHeight;
    o.cursorStyle = L.cursorStyle;
    o.cursorBlink = L.cursorBlink;
    o.fontWeight = L.fontWeight;
    o.fontWeightBold = L.fontWeightBold;
    o.letterSpacing = L.letterSpacing;
    o.scrollSensitivity = state.input.scrollSpeed;
    o.wordSeparator = state.input.wordSeparator;
    if (o.scrollback !== state.input.scrollback) o.scrollback = state.input.scrollback;
    if (p.opened) setRenderer(p);
    queueFit(p);
  }
}

// theme colors, optionally replaced by the wallpaper's own colors
const wallUi = (ui) => ({ ...ui, accent: state.look.wallColor1 || ui.accent, accent2: state.look.wallColor2 || ui.accent2 });
function applyWall(t) {
  const L = state.look, wp = L.wallpaper;
  const w = $('#wall'), img = w.firstElementChild;
  const on = !!wp;
  document.body.classList.toggle('has-wall', on);
  document.body.classList.toggle('wall-window', on && L.wallScope === 'window');
  (on && L.wallScope === 'window' ? document.body : $('#terminals')).prepend(w);
  w.classList.toggle('hidden', !on);
  if (!on) return;
  if (wp.kind === 'image') {
    const fit = { cover: 'center / cover no-repeat', contain: 'center / contain no-repeat', tile: 'top left / auto repeat', center: 'center / auto no-repeat' }[L.wallFit] || 'center / cover no-repeat';
    img.style.background = `url("nxwall://${encodeURIComponent(wp.name)}") ${fit}, ${t.ui.bg}`;
  } else {
    const pr = WALL_PRESETS[wp.id];
    img.style.background = pr ? sceneBackground(wp.id, wallUi(t.ui)) : t.ui.bg;
  }
  img.style.filter = L.wallBlur > 0 ? `blur(${L.wallBlur}px)` : '';
  img.style.transform = L.wallBlur > 0 ? 'scale(1.06)' : '';
  document.documentElement.style.setProperty('--wall-tint', String(L.wallTint));
}

function focusActive() {
  const a = activeTab();
  if (a) panes.get(focusedNode(a).id)?.term.focus();
}

/* ====================== panes ====================== */
const elToPane = new WeakMap();
const fitQueue = new Set();
let fitRaf = 0;
function queueFit(p) {
  fitQueue.add(p);
  if (!fitRaf) fitRaf = requestAnimationFrame(() => {
    fitRaf = 0;
    for (const x of fitQueue) if (x.opened && panes.has(x.node.id)) { try { x.fit.fit(); } catch {} }
    fitQueue.clear();
    renderStatus();
    checkTinyPanes();
  });
}
const ro = new ResizeObserver((entries) => { for (const e of entries) { const p = elToPane.get(e.target); if (p) queueFit(p); } });

function createPane(node, tab) {
  const el = document.createElement('div');
  el.className = 'pane';
  const xt = document.createElement('div');
  xt.className = 'xt';
  const grip = document.createElement('div');
  grip.className = 'pane-grip';
  grip.draggable = true;
  grip.textContent = '⠿';
  // per-pane "keep lit": never dimmed, even when inactive
  const pin = document.createElement('button');
  pin.className = 'pane-pin';
  pin.textContent = '◉';
  const syncPin = () => {
    el.classList.toggle('keep-lit', !!node.noDim);
    if (el.lastChild && el.lastChild.className === 'pane-close') el.lastChild.title = T('Dieses Pane schließen', 'Close this pane');
    grip.title = T('Pane ziehen: an einen Rand, auf einen Tab oder in die leere Tab-Leiste', 'Drag the pane: onto an edge, onto a tab or into the empty tab bar');
    pin.title = node.noDim ? T('Immer hell – klicken, um wieder mitzudimmen', 'Always lit – click to dim again') : T('Nie dimmen (immer hell lassen)', 'Never dim (keep lit)');
  };
  syncPin();
  pin.addEventListener('mousedown', (e) => e.stopPropagation());
  pin.addEventListener('click', (e) => { e.stopPropagation(); node.noDim = !node.noDim; syncPin(); saveSoon(); });
  // ✕ closes just this pane (asks first)
  const cls = document.createElement('button');
  cls.className = 'pane-close';
  cls.textContent = '✕';
  cls.title = T('Dieses Pane schließen', 'Close this pane');
  cls.addEventListener('mousedown', (e) => e.stopPropagation());
  cls.addEventListener('click', (e) => { e.stopPropagation(); closePane(p.tabId, node.id); });
  el.append(xt, grip, pin, cls);

  const term = new Terminal({
    fontFamily: fontStack(),
    fontSize: state.fontSize,
    lineHeight: state.look.lineHeight,
    cursorBlink: state.look.cursorBlink,
    cursorStyle: state.look.cursorStyle,
    fontWeight: state.look.fontWeight,
    fontWeightBold: state.look.fontWeightBold,
    letterSpacing: state.look.letterSpacing,
    scrollback: state.input.scrollback,
    scrollSensitivity: state.input.scrollSpeed,
    wordSeparator: state.input.wordSeparator,
    allowProposedApi: true,
    allowTransparency: true,
    windowsPty: { backend: 'conpty' },
    theme: termTheme(currentTheme()),
  });
  const fit = new FitAddon.FitAddon();
  const ser = new SerializeAddon.SerializeAddon();
  const search = new SearchAddon.SearchAddon();
  term.loadAddon(fit);
  term.loadAddon(ser);
  term.loadAddon(search);
  term.loadAddon(new WebLinksAddon.WebLinksAddon((e, uri) => {
    const m = state.input.linkClick;
    if (m === 'click' || (m === 'ctrl' && e.ctrlKey)) nx.openExternal(uri);
  }));
  // correct cell widths for emoji / CJK
  term.loadAddon(new Unicode11Addon.Unicode11Addon());
  term.unicode.activeVersion = '11';

  const p = { node, tabId: tab.id, el, xt, term, fit, ser, search, syncPin, opened: false, alive: false, spawning: false, dirty: false, cache: node.buffer || '' };
  panes.set(node.id, p);
  elToPane.set(el, p);

  term.onData((d) => {
    const auto = /^\x1b\[(\d+;\d+R|[IO]|[?>][\d;]*c)$/.test(d);   // terminal auto-replies (only to its own shell)
    if (!auto) p.touched = true;
    if (p.alive || p.spawning) {
      if (!auto) noteInput(p, d);
      const tab = tabById(p.tabId);
      if (!auto && tab && tab.broadcast) { for (const n of paneNodes(tab.layout)) { const q = panes.get(n.id); if (q && (q.alive || q.spawning)) nx.write(n.id, d); } }
      else nx.write(node.id, d);
    } else if (d === '\r') spawn(node.id);
  });
  term.onResize(({ cols, rows }) => { if (p.alive) nx.resize(node.id, cols, rows); });

  // cwd tracking: OSC 9;9;"path" and OSC 7 file://host/path
  term.parser.registerOscHandler(9, (data) => {
    if (!data.startsWith('9;')) return false;
    setCwd(node.id, data.slice(2).replace(/^"|"$/g, ''));
    return true;
  });
  term.parser.registerOscHandler(7, (data) => {
    try { const u = new URL(data); setCwd(node.id, decodeURIComponent(u.pathname).replace(/^\/([A-Za-z]:)/, '$1')); } catch {}
    return true;
  });

  term.attachCustomKeyEventHandler((ev) => handleKey(ev, p));
  term.textarea?.addEventListener('focus', () => focusPane(p.tabId, node.id, false));
  el.addEventListener('mousedown', () => focusPane(p.tabId, node.id, false));
  wirePaneMouse(p);   // right/middle click, copy on select, bell (input.js)
  attachExtras(p);    // shell marks, file links (features.js)
  return p;
}

// Saved content is history only; the new shell starts in a clean normal screen below it.
// Full-screen programs (Claude Code, vim, less) save their screen in the alternate buffer:
// it is appended to the normal buffer instead of switching to it, so the prompt does not land
// inside the old screen and the next full-screen program does not erase it. Modes of the old
// program (mouse tracking, bracketed paste, hidden cursor, app keys, margins) are reset.
const MODE_RESET = '\x1b[0m\x1b[r\x1b[?6l\x1b[?7h\x1b[4l\x1b[?1l\x1b[?66l\x1b>\x1b[?45l\x1b[?2004l\x1b[?1004l' +
  '\x1b[?9l\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1005l\x1b[?1006l\x1b[?1015l\x1b[?25h';
const termWrite = (term, s) => new Promise((r) => term.write(s, r));
async function restoreBuffer(p, data) {
  const term = p.term;
  await termWrite(term, data.replace(/\x1b\[\?(1049|1047|47)h(\x1b\[H)?/g, '\r\n').replace(/\x1b\[\?(1049|1047|47)l/g, ''));
  if (term.buffer.active.type === 'alternate') await termWrite(term, '\x1b[?1049l');
  await termWrite(term, MODE_RESET);
  // cursor to the line after the last non-empty line (old programs leave it mid-screen)
  const b = term.buffer.active;
  let last = b.length - 1;
  while (last > 0 && !b.getLine(last)?.translateToString(true).trim()) last--;
  const row = last - b.baseY;   // 0-based viewport row of the last content line
  if (row >= 0) await termWrite(term, `\x1b[${row + 1};1H`);
}

// open xterm into its (now laid out) element, restore buffer, start shell
async function openPane(id, restore) {
  const p = panes.get(id);
  if (!p || p.opened) return;
  p.term.open(p.xt);
  p.term.textarea?.addEventListener('focus', () => focusPane(p.tabId, id, false));
  p.opened = true;
  setRenderer(p);
  ro.observe(p.el);
  try { p.fit.fit(); } catch {}
  if (restore && p.cache) {
    p.restoredFrom = p.cache;
    await restoreBuffer(p, p.cache);
    const when = new Date().toLocaleString(T('de-DE', 'en-GB'), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const label = p.node.importLabel || `${T('WIEDERHERGESTELLT', 'RESTORED')} · ${when}`;
    delete p.node.importLabel;
    p.term.write(`\r\n\x1b[0m\x1b[2m── ${label} ──\x1b[0m\r\n`);
  }
  delete p.node.buffer;
  await spawn(id);
}

async function spawn(id) {
  const p = panes.get(id);
  if (!p || p.spawning) return;
  try { p.fit.fit(); } catch {}
  p.spawning = true;
  const prof = profileOf(p.node);
  const res = await nx.create({ id, shellId: p.node.shellId, profile: prof, cwd: p.node.cwd || (prof && prof.cwd) || null, cols: p.term.cols, rows: p.term.rows, priv: !!(tabById(p.tabId) || {}).private });
  p.spawning = false;
  if (!panes.has(id)) { nx.kill(id); return; }
  if (res.error) {
    p.term.write(`\r\n\x1b[38;5;203m[ ${T('START FEHLGESCHLAGEN', 'SPAWN FAILED')} ] ${res.error}\x1b[0m\r\n\x1b[2m${T('ENTER = nochmal versuchen', 'ENTER = retry')}\x1b[0m\r\n`);
    return;
  }
  if (res.shellId !== 'custom') p.node.shellId = res.shellId;
  if (p.node.rec || (state.input.recAll && !(tabById(p.tabId) || {}).private)) startRec(p, true);
  p.alive = true;
  p.pendingCmd = prof && prof.startCmd ? prof.startCmd : null;   // typed at the first prompt
  if (p.pendingCmd) setTimeout(() => runPendingCmd(p), 4000);   // fallback if the shell has no prompt marks
  render();
}

async function destroyPane(id, label) {
  const p = panes.get(id);
  if (!p) return;
  const tb = tabById(p.tabId);
  if (p.rec) await nx.recStop(id);
  if (p.opened && !(tb && tb.private)) await nx.archive(id, label, p.ser.serialize());   // private sessions leave no trace
  await nx.kill(id);
  ro.unobserve(p.el);
  panes.delete(id);
  p.term.dispose();
  p.el.remove();
}

function setCwd(id, cwd) {
  const p = panes.get(id);
  if (cwd && /^[A-Za-z]:\//.test(cwd)) cwd = cwd.replace(/\//g, '\\');   // Git Bash reports C:/x
  if (!p || !cwd || p.node.cwd === cwd) return;
  p.node.cwd = cwd;
  renderSidebar();
  renderStatus();
  saveSoon();
}

/* ====================== layout ====================== */
// minimum usable pane: 20 columns × 5 rows
const MIN_COLS = 20, MIN_ROWS = 5;
function cellSize() {
  for (const p of panes.values()) {
    try { const c = p.term._core._renderService.dimensions.css.cell; if (c.width && c.height) return { w: c.width, h: c.height }; } catch {}
  }
  return { w: state.fontSize * 0.6, h: state.fontSize * (state.look.lineHeight || 1.15) };
}
// pixels a subtree needs along an axis ('x' or 'y')
function neededPx(n, axis, cs) {
  if (n.type === 'pane') return axis === 'x' ? MIN_COLS * cs.w + 18 : MIN_ROWS * cs.h + 14;
  const same = (n.dir === 'row') === (axis === 'x');
  const a = neededPx(n.a, axis, cs), b = neededPx(n.b, axis, cs);
  return same ? a + b + 4 : Math.max(a, b);
}
// leaves along an axis — used to spread space evenly
function leafCount(n, dir) {
  if (n.type === 'pane') return 1;
  return n.dir === dir ? leafCount(n.a, dir) + leafCount(n.b, dir) : Math.max(leafCount(n.a, dir), leafCount(n.b, dir));
}
function equalize(n) {
  if (n.type === 'pane') return;
  const a = leafCount(n.a, n.dir), b = leafCount(n.b, n.dir);
  n.ratio = a / (a + b);
  equalize(n.a); equalize(n.b);
}
function equalizeTab(tab, quiet) {
  if (!tab || tab.layout.type === 'pane') return;
  equalize(tab.layout);
  renderLayout(tab);
  for (const n of paneNodes(tab.layout)) { const p = panes.get(n.id); if (p) queueFit(p); }
  saveSoon();
  if (!quiet) toast(T('PANES GLEICHMÄSSIG VERTEILT', 'PANES SPREAD EVENLY'));
}
// after window resizes: if a pane got too small to use, spread the space evenly again
let tinyTimer = 0;
function checkTinyPanes() {
  clearTimeout(tinyTimer);
  tinyTimer = setTimeout(() => {
    const tab = activeTab();
    if (!tab || tab.layout.type === 'pane' || tab.zoomPane) return;
    const tiny = paneNodes(tab.layout).some((n) => { const t = panes.get(n.id)?.term; return t && (t.cols < MIN_COLS - 4 || t.rows < MIN_ROWS - 2); });
    if (tiny) equalizeTab(tab, true);
  }, 150);
}
function buildNode(node, tab) {
  if (node.type === 'pane') return panes.get(node.id).el;
  const wrap = document.createElement('div');
  wrap.className = 'split ' + node.dir;
  const ca = document.createElement('div');
  const cb = document.createElement('div');
  ca.className = cb.className = 'cell';
  const setFlex = () => { ca.style.flex = `0 0 calc(${(node.ratio * 100).toFixed(3)}% - 2px)`; };
  setFlex();
  cb.style.flex = '1 1 0';
  ca.append(buildNode(node.a, tab));
  cb.append(buildNode(node.b, tab));

  const d = document.createElement('div');
  d.className = 'divider';
  d.title = T('Ziehen = Größe ändern · Doppelklick = 50/50', 'Drag = resize · double-click = 50/50');
  d.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const rect = wrap.getBoundingClientRect();
    document.body.classList.add('resizing', node.dir === 'row' ? 'resize-x' : 'resize-y');
    d.classList.add('drag');
    const axis = node.dir === 'row' ? 'x' : 'y', total = axis === 'x' ? rect.width : rect.height, cs = cellSize();
    let lo = neededPx(node.a, axis, cs) / total, hi = 1 - neededPx(node.b, axis, cs) / total;
    if (lo > hi) lo = hi = 0.5;
    const move = (ev) => {
      const r = node.dir === 'row' ? (ev.clientX - rect.left) / rect.width : (ev.clientY - rect.top) / rect.height;
      node.ratio = clamp(r, Math.max(0.03, lo), Math.min(0.97, hi));
      setFlex();
    };
    const up = () => {
      document.body.classList.remove('resizing', 'resize-x', 'resize-y');
      d.classList.remove('drag');
      removeEventListener('mousemove', move);
      removeEventListener('mouseup', up);
      saveSoon();
      panes.get(focusedNode(tab).id)?.term.focus();
    };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  });
  d.addEventListener('dblclick', () => { node.ratio = 0.5; setFlex(); saveSoon(); });

  wrap.append(ca, d, cb);
  return wrap;
}

function renderLayout(tab) {
  let host = hosts.get(tab.id);
  if (!host) {
    host = document.createElement('div');
    host.className = 'tab-host';
    $('#terminals').append(host);
    hosts.set(tab.id, host);
  }
  host.replaceChildren(buildNode(tab.layout, tab));
  host.classList.toggle('multi', paneNodes(tab.layout).length > 1);
  markFocused(tab);
}

function markFocused(tab) {
  const f = focusedNode(tab);
  const list = paneNodes(tab.layout);
  if (tab.zoomPane && (list.length < 2 || !list.some((n) => n.id === tab.zoomPane))) tab.zoomPane = null;
  for (const n of list) {
    const el = panes.get(n.id)?.el;
    if (!el) continue;
    el.classList.toggle('focused', n === f);
    el.classList.toggle('zoom', n.id === tab.zoomPane);
  }
  hosts.get(tab.id)?.classList.toggle('zoomed', !!tab.zoomPane);
}

function focusPane(tabId, paneId, takeFocus = true) {
  const tab = tabById(tabId);
  if (!tab) return;
  if (state.activeId !== tabId) activateTab(tabId);
  if (tab.focusPane !== paneId) {
    tab.focusPane = paneId;
    if (tab.zoomPane) { tab.zoomPane = paneId; const p = panes.get(paneId); if (p) queueFit(p); }   // zoom follows focus
    markFocused(tab);
    renderSidebar();
    renderStatus();
    saveSoon();
  }
  if (takeFocus) panes.get(paneId)?.term.focus();
}

function moveFocus(dir) {
  const tab = activeTab();
  if (!tab) return false;
  const list = paneNodes(tab.layout);
  if (list.length < 2) return false;
  const cur = panes.get(focusedNode(tab).id).el.getBoundingClientRect();
  const cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2;
  let best = null, bestScore = Infinity;
  for (const n of list) {
    const r = panes.get(n.id).el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const ok = { left: r.right <= cur.left + 2, right: r.left >= cur.right - 2, up: r.bottom <= cur.top + 2, down: r.top >= cur.bottom - 2 }[dir];
    if (!ok) continue;
    const primary = dir === 'left' || dir === 'right' ? Math.abs(x - cx) : Math.abs(y - cy);
    const secondary = dir === 'left' || dir === 'right' ? Math.abs(y - cy) : Math.abs(x - cx);
    const score = primary + secondary * 2;
    if (score < bestScore) { bestScore = score; best = n; }
  }
  if (best) focusPane(tab.id, best.id);
  return true;
}

/* ====================== tabs ====================== */
async function openTab(tab, restore) {
  if (!state.tabs.includes(tab)) state.tabs.push(tab);
  for (const n of paneNodes(tab.layout)) createPane(n, tab);
  renderLayout(tab);
  activateTab(tab.id, true);
  for (const n of paneNodes(tab.layout)) await openPane(n.id, restore);
}

async function newTab(shellId, cwd, profileId, priv) {
  state.counter++;
  const prev = activeTab();
  const prof = profileId ? state.profiles.find((x) => x.id === profileId) : null;
  const pn = {
    type: 'pane',
    id: uid(),
    shellId: prof ? (prof.base !== 'custom' ? prof.base : null) : (shellId || state.defaultShell || (shells[0] && shells[0].id)),
    profile: prof ? prof.id : null,
    cwd: cwd || (prof && prof.cwd) || (prev ? focusedNode(prev).cwd : null),
  };
  if (shellId && !cwd && !prof) state.defaultShell = shellId;
  const tab = { id: uid(), name: prof ? prof.name.toUpperCase().slice(0, 24) : 'SESSION-' + pad(state.counter), color: prof && prof.color ? prof.color : null, private: !!(priv || (prof && prof.private)), created: Date.now(), focusPane: pn.id, layout: pn };
  await openTab(tab, false);
  render();
  saveSoon();
}

function activateTab(id, silent) {
  if (!tabById(id)) return;
  state.activeId = id;
  activity.delete(id);
  for (const [k, h] of hosts) h.classList.toggle('active', k === id);
  syncRenderers();
  const tab = tabById(id);
  requestAnimationFrame(() => {
    for (const n of paneNodes(tab.layout)) { const p = panes.get(n.id); if (p) queueFit(p); }
    panes.get(focusedNode(tab).id)?.term.focus();
  });
  if (!silent) { render(); saveSoon(); }
}

let splitBusy = false;
async function splitPane(dir) {
  const tab = activeTab();
  if (!tab || modalOpen || splitBusy) return;
  const f = focusedNode(tab);
  // keep panes usable: both halves need at least MIN_COLS × MIN_ROWS
  const fp = panes.get(f.id), ft = fp && fp.opened ? fp.term : null;
  if (!ft || (dir === 'row' ? ft.cols < 2 * MIN_COLS + 2 || ft.rows < MIN_ROWS : ft.rows < 2 * MIN_ROWS + 1 || ft.cols < MIN_COLS)) {
    toast(T('KEIN PLATZ FÜR EIN WEITERES PANE – FENSTER VERGRÖSSERN, SCHRIFT VERKLEINERN ODER ANDERS HERUM TEILEN', 'NO ROOM FOR ANOTHER PANE – ENLARGE THE WINDOW, USE A SMALLER FONT OR SPLIT THE OTHER WAY'));
    return;
  }
  splitBusy = true;
  tab.zoomPane = null;
  const nn = { type: 'pane', id: uid(), shellId: f.shellId, profile: f.profile || null, cwd: f.cwd };
  tab.layout = replaceNode(tab.layout, f.id, { type: 'split', dir, ratio: 0.5, a: f, b: nn });
  createPane(nn, tab);
  renderLayout(tab);
  tab.focusPane = nn.id;
  markFocused(tab);
  try { await openPane(nn.id, false); } finally { splitBusy = false; }
  panes.get(nn.id)?.term.focus();
  render();
  saveSoon();
}

async function closePane(tabId, paneId) {
  const tab = tabById(tabId);
  if (!tab) return;
  const list = paneNodes(tab.layout);
  if (list.length <= 1) return closeTab(tabId);
  const idx = list.findIndex((n) => n.id === paneId);
  const ok = await confirmDialog({
    title: T('PANE BEENDEN', 'TERMINATE PANE'),
    body: T(`Pane <b>${idx + 1}/${list.length}</b> in <b>${esc(tab.name)}</b> beenden?`, `Terminate pane <b>${idx + 1}/${list.length}</b> in <b>${esc(tab.name)}</b>?`) +
      `<div class="sub">${T('Der Prozess in diesem Pane wird gekillt, sein Verlauf ins Archiv verschoben. Die übrigen Panes laufen weiter.', 'The process in this pane is killed and its history moved to the archive. The other panes keep running.')}</div>`,
    ok: T('BEENDEN', 'TERMINATE'),
  });
  if (!ok) return;
  await destroyPane(paneId, `${tab.name}-pane${idx + 1}`);
  tab.layout = removeNode(tab.layout, paneId);
  const rest = paneNodes(tab.layout);
  tab.focusPane = rest[Math.min(idx, rest.length - 1)].id;
  renderLayout(tab);
  panes.get(tab.focusPane)?.term.focus();
  render();
  save();
}

async function closeTab(id) {
  const tab = tabById(id);
  if (!tab) return;
  const n = paneNodes(tab.layout).length;
  const ok = await confirmDialog({
    title: T('SESSION BEENDEN', 'TERMINATE SESSION'),
    body: T(`Session <b>${esc(tab.name)}</b>${n > 1 ? ` mit <b>${n} Panes</b>` : ''} wirklich beenden?`, `Really terminate session <b>${esc(tab.name)}</b>${n > 1 ? ` with <b>${n} panes</b>` : ''}?`) +
      `<div class="sub">${T('Laufende Prozesse werden gekillt. Der Verlauf wird ins Archiv verschoben und beim nächsten Start nicht wiederhergestellt.', 'Running processes are killed. The history is moved to the archive and not restored at the next start.')}</div>`,
    ok: T('BEENDEN', 'TERMINATE'),
  });
  if (!ok) return;
  if (!tab.private) rememberClosed(tab);
  const list = paneNodes(tab.layout);
  for (let i = 0; i < list.length; i++) await destroyPane(list[i].id, n > 1 ? `${tab.name}-pane${i + 1}` : tab.name);
  hosts.get(id)?.remove();
  hosts.delete(id);
  activity.delete(id);
  const idx = state.tabs.indexOf(tab);
  state.tabs.splice(idx, 1);
  if (!state.tabs.length) { await newTab(); return; }
  if (state.activeId === id) activateTab(state.tabs[Math.min(idx, state.tabs.length - 1)].id);
  render();
  save();
}

function cycle(dir) {
  const i = state.tabs.findIndex((t) => t.id === state.activeId);
  const n = state.tabs.length;
  if (n) activateTab(state.tabs[(i + dir + n) % n].id);
}

function setFontSize(sz) {
  state.fontSize = clamp(sz, 9, 28);
  for (const p of panes.values()) { p.term.options.fontSize = state.fontSize; queueFit(p); }
  saveSoon();
}

/* ====================== keyboard ====================== */
// key handling: combos come from state.input.keys (see input.js: comboOf, actionFor, runAction)
function handleKey(ev, p) {
  if (ev.type !== 'keydown') return true;
  if (modalOpen) return false;
  const action = actionFor(ev);
  if (!action) return true;
  const r = runAction(action, p, ev);
  if (r === 'pass') return true;          // e.g. Ctrl+C without a selection goes to the shell
  ev.preventDefault();
  return false;
}
window.addEventListener('keydown', (ev) => {
  if (modalOpen || isRecordingKey()) return;
  if (ev.target.closest && ev.target.closest('.xterm')) return;   // handled by xterm handler
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
  const action = actionFor(ev);
  if (!action) return;
  const tab = activeTab();
  const r = runAction(action, tab && panes.get(focusedNode(tab).id), ev);
  if (r !== 'pass') ev.preventDefault();
}, true);

/* ====================== rendering ====================== */
function render() { renderSidebar(); renderTabs(); renderStatus(); renderTools(); updateScrollers(); }

/* scroll arrows for the tab strip and the session list (for people without a mouse wheel) */
const SCROLLERS = [
  { list: '#tabs', back: '#tabsL', fwd: '#tabsR', axis: 'x' },
  { list: '#sessList', back: '#sessUp', fwd: '#sessDown', axis: 'y' },
];
function updateScrollers() {
  for (const s of SCROLLERS) {
    const l = $(s.list), x = s.axis === 'x';
    const pos = x ? l.scrollLeft : l.scrollTop, max = x ? l.scrollWidth - l.clientWidth : l.scrollHeight - l.clientHeight;
    const over = max > 2;
    $(s.back).classList.toggle('hidden', !over);
    $(s.fwd).classList.toggle('hidden', !over);
    $(s.back).disabled = pos <= 1;
    $(s.fwd).disabled = pos >= max - 1;
  }
}
function wireScrollers() {
  for (const s of SCROLLERS) {
    const l = $(s.list);
    const step = (dir) => l.scrollBy({ [s.axis === 'x' ? 'left' : 'top']: dir * (s.axis === 'x' ? 220 : 120), behavior: 'smooth' });
    for (const [sel, dir] of [[s.back, -1], [s.fwd, 1]]) {
      const b = $(sel);
      let rep = 0;
      const stop = () => { clearInterval(rep); rep = 0; };
      // click = one step, hold = keep scrolling
      b.addEventListener('mousedown', (e) => { if (e.button) return; e.preventDefault(); step(dir); stop(); rep = setTimeout(() => { rep = setInterval(() => step(dir), 120); }, 350); });
      b.addEventListener('mouseup', stop);
      b.addEventListener('mouseleave', stop);
    }
    l.addEventListener('scroll', updateScrollers, { passive: true });
    new ResizeObserver(updateScrollers).observe(l);
  }
}

function tabAlive(tab) { return paneNodes(tab.layout).some((n) => panes.get(n.id)?.alive); }

function renderSidebar() {
  $('#sessCount').textContent = pad(state.tabs.length);
  $('#sessList').innerHTML = state.tabs.map((t, i) => {
    const f = focusedNode(t);
    const n = paneNodes(t.layout).length;
    const cls = ['sess', t.id === state.activeId && 'active', !tabAlive(t) && 'dead', activity.has(t.id) && 'activity', t.broadcast && 'bcast'].filter(Boolean).join(' ');
    return `<li class="${cls}" data-tab="${t.id}" draggable="true"${t.color ? ` style="--tc:${esc(t.color)}"` : ''}>
      <div class="name"><span class="idx">${pad(i + 1)}</span><span class="nm">${t.private ? '🔒 ' : ''}${esc(t.name)}</span><span class="dot"></span>${tabRec(t) ? '<span class="recdot">●</span>' : ''}${n > 1 ? `<span class="pc">⊞${n}</span>` : ''}</div>
      <div class="meta"><bdi>${esc(nodeLabel(f, true))} · ${esc(f.cwd || '~')}</bdi></div>
      <button class="kill" data-kill="${t.id}" title="${T('Session beenden', 'Terminate session')}">⏻ ${T('BEENDEN', 'KILL')}</button>
    </li>`;
  }).join('');
}

function renderTabs() {
  $('#tabs').innerHTML = state.tabs.map((t, i) => {
    const n = paneNodes(t.layout).length;
    const cls = ['tab', t.id === state.activeId && 'active', !tabAlive(t) && 'dead', activity.has(t.id) && 'activity', t.broadcast && 'bcast'].filter(Boolean).join(' ');
    return `<div class="${cls}" data-tab="${t.id}" draggable="true" title="${esc(focusedNode(t).cwd || '')}"${t.color ? ` style="--tc:${esc(t.color)}"` : ''}>${t.broadcast ? '<span class="bc">⇶</span>' : ''}<span class="n">${pad(i + 1)}</span><span class="t">${t.private ? '🔒 ' : ''}${esc(t.name)}</span>${tabRec(t) ? '<span class="recdot">●</span>' : ''}${n > 1 ? `<span class="pc">⊞${n}</span>` : ''}</div>`;
  }).join('') + `<button class="tab-add" title="${T('Neue Session', 'New session')}${(state.input.keys.newTab || [])[0] ? ` (${state.input.keys.newTab[0]})` : ''}">+</button>`;
  const a = $('#tabs .tab.active');
  if (a) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function renderTools() {
  const tab = activeTab();
  $('#closePane').classList.toggle('hidden', !tab || paneNodes(tab.layout).length < 2);
  // tooltips show the user's current shortcuts
  const k = (a) => { const c = (state.input.keys[a] || [])[0]; return c ? ` (${c})` : ''; };
  $('#splitRight').title = T('Nebeneinander teilen', 'Split side by side') + k('splitRight');
  $('#splitDown').title = T('Untereinander teilen', 'Split stacked') + k('splitDown');
  $('#closePane').title = T('Aktives Pane beenden', 'Close the active pane') + k('closePane');
  $('#cfgBtn').title = T('Einstellungen, Themes & Hilfe', 'Settings, themes & help') + k('settings');
}

function renderStatus() {
  const tab = activeTab();
  if (!tab) return;
  const f = focusedNode(tab), p = panes.get(f.id);
  if (!p) return;
  const list = paneNodes(tab.layout);
  const st = $('#stState');
  st.textContent = p.alive ? T('● SHELL AKTIV', '● SHELL RUNNING') : T('○ SHELL BEENDET', '○ SHELL EXITED');
  st.title = p.alive ? T('Die Shell in diesem Pane läuft (hat nichts mit Internet zu tun)', 'The shell in this pane is running (nothing to do with the internet)') : T('Die Shell wurde beendet – Enter startet sie neu', 'The shell has exited – press Enter to restart it');
  st.classList.toggle('dead', !p.alive);
  $('#stShell').textContent = nodeLabel(f).toUpperCase() + (list.length > 1 ? ` · PANE ${list.indexOf(f) + 1}/${list.length}` : '') + (tab.zoomPane ? ' · ZOOM' : '') + (tab.broadcast ? T(' · ⇶ AN ALLE', ' · ⇶ BROADCAST') : '');
  renderLastCmd(p);
  $('#stShell').textContent += (p.rec ? ' · ● REC' : '') + (tab.private ? T(' · 🔒 PRIVAT', ' · 🔒 PRIVATE') : '');
  $('#stCwd').textContent = f.cwd || '';
  $('#stSize').textContent = `${p.term.cols}×${p.term.rows} · ${state.fontSize}PX`;
}

function markActivity(tabId) {
  if (tabId === state.activeId || activity.has(tabId)) return;
  activity.add(tabId);
  document.querySelectorAll(`[data-tab="${tabId}"]`).forEach((e) => e.classList.add('activity'));
}

/* ====================== rename ====================== */
function startRename(id, host) {
  const t = tabById(id);
  if (!t || !host) return;
  const input = document.createElement('input');
  input.className = 'rename';
  input.value = t.name;
  input.maxLength = 40;
  host.replaceWith(input);
  input.focus(); input.select();
  let done = false;
  const finish = (commit) => {
    if (done) return; done = true;
    if (commit && input.value.trim()) t.name = input.value.trim();
    render(); saveSoon();
    const a = activeTab();
    if (a) panes.get(focusedNode(a).id)?.term.focus();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); e.stopPropagation(); });
  input.addEventListener('blur', () => finish(true));
}

/* ====================== menus ====================== */
function showMenu(anchor, items) {
  const menu = $('#menu');
  menu.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.sel ? 'sel' : ''}">${it.html}</button>`).join('');
  menu.classList.remove('hidden');
  const b = anchor.getBoundingClientRect();
  const w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(6, Math.min(b.left, innerWidth - w - 6)) + 'px';
  menu.style.top = (b.bottom + h + 4 > innerHeight ? b.top - h - 4 : b.bottom + 4) + 'px';
  menu.onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    hideMenu();
    items[+btn.dataset.i].run();
  };
}
function hideMenu() { $('#menu').classList.add('hidden'); }
document.addEventListener('mousedown', (e) => { if (!e.target.closest('#menu') && !e.target.closest('#newMenuBtn')) hideMenu(); });

function shellMenu(anchor) {
  const items = shells.map((s) => ({
    html: `${esc(s.label.toUpperCase())}<span class="hint">${esc(s.short)}</span>`,
    sel: s.id === (state.defaultShell || shells[0].id),
    run: () => newTab(s.id),
  }));
  for (const pr of state.profiles) items.push({ html: `<span class="pdot" style="background:${esc(pr.color || 'transparent')}"></span>${esc(pr.name.toUpperCase())}<span class="hint">${T('PROFIL', 'PROFILE')}</span>`, run: () => newTab(null, null, pr.id) });
  items.push({ html: T('⚙ PROFILE VERWALTEN …', '⚙ MANAGE PROFILES …'), run: () => openSettings('profiles') });
  showMenu(anchor, items);
}

/* ====================== confirm dialog ====================== */
function confirmDialog({ title, body, ok = T('BESTÄTIGEN', 'CONFIRM') }) {
  return new Promise((resolve) => {
    if (modalOpen) return resolve(false);
    modalOpen = true;
    hideMenu();
    $('#dlgTitle').textContent = title;
    $('#dlgBody').innerHTML = body;
    $('#dlgOk').textContent = ok + T(' [J]', ' [Y]');
    const modal = $('#modal');
    modal.classList.remove('hidden');
    $('#dlgCancel').focus();   // safe default: Enter cancels
    const done = (v) => {
      modalOpen = false;
      modal.classList.add('hidden');
      document.removeEventListener('keydown', onKey, true);
      $('#dlgOk').onclick = $('#dlgCancel').onclick = modal.onmousedown = null;
      resolve(v);
      if (!v) { const a = activeTab(); if (a) panes.get(focusedNode(a).id)?.term.focus(); }
    };
    const onKey = (e) => {
      e.stopPropagation();
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'n') { e.preventDefault(); done(false); }
      else if (k === 'y' || k === 'j') { e.preventDefault(); done(true); }
      else if (k === 'enter') { e.preventDefault(); done(document.activeElement === $('#dlgOk')); }
      else if (k === 'tab' || k.startsWith('arrow')) {
        e.preventDefault();
        (document.activeElement === $('#dlgOk') ? $('#dlgCancel') : $('#dlgOk')).focus();
      } else e.preventDefault();
    };
    document.addEventListener('keydown', onKey, true);
    $('#dlgOk').onclick = () => done(true);
    $('#dlgCancel').onclick = () => done(false);
    modal.onmousedown = (e) => { if (e.target === modal) done(false); };
  });
}

/* ====================== wiring ====================== */
function wire() {
  $('#sessList').addEventListener('click', (e) => {
    const kill = e.target.closest('[data-kill]');
    if (kill) { e.stopPropagation(); closeTab(kill.dataset.kill); return; }
    const li = e.target.closest('.sess');
    if (li) activateTab(li.dataset.tab);
  });
  $('#sessList').addEventListener('dblclick', (e) => {
    const li = e.target.closest('.sess');
    if (li && !e.target.closest('[data-kill]')) startRename(li.dataset.tab, li.querySelector('.nm'));
  });
  $('#tabs').addEventListener('click', (e) => {
    if (e.target.closest('.tab-add')) { newTab(); return; }
    const t = e.target.closest('.tab');
    if (t) activateTab(t.dataset.tab);
  });
  $('#tabs').addEventListener('dblclick', (e) => {
    const t = e.target.closest('.tab');
    if (t) startRename(t.dataset.tab, t.querySelector('.t'));
  });
  // middle click on tabs: deliberately does nothing
  $('#tabs').addEventListener('auxclick', (e) => e.preventDefault());
  $('#tabs').addEventListener('wheel', (e) => { $('#tabs').scrollLeft += e.deltaY || e.deltaX; }, { passive: true });
  wireScrollers();

  $('#splitRight').onclick = () => splitPane('row');
  $('#splitDown').onclick = () => splitPane('col');
  $('#closePane').onclick = () => { const t = activeTab(); if (t) closePane(t.id, focusedNode(t).id); };

  $('#newBtn').onclick = () => newTab();
  $('#adoptBtn').onclick = () => openAdopt();

  // language switch: redraw everything that was rendered with T()
  onLang(() => {
    $('#terminals').dataset.drop = T('ABLEGEN: ORDNER → NEUE SESSION · DATEI → PFAD EINFÜGEN', 'DROP: FOLDER → NEW SESSION · FILE → PASTE PATH');
    document.querySelectorAll('.divider').forEach((d) => { d.title = T('Ziehen = Größe ändern · Doppelklick = 50/50', 'Drag = resize · double-click = 50/50'); });
    for (const p of panes.values()) p.syncPin();
    if (state.tabs.length) render();
    $('#stClock').textContent = new Date().toLocaleTimeString(T('de-DE', 'en-GB'));
  });
  // drag & drop: folder -> new session there, file -> paste quoted path, text -> paste
  document.addEventListener('dragover', (e) => { e.preventDefault(); if (!DND.kind) document.body.classList.add('dropping'); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    if (DND.kind) return;
    document.body.classList.remove('dropping');
    const tab = activeTab();
    const pane = tab && panes.get(focusedNode(tab).id);
    const files = [...(e.dataTransfer.files || [])].map((f) => nx.pathForFile(f)).filter(Boolean);
    if (files.length) {
      if (files.length === 1 && await nx.isDir(files[0])) { await newTab(null, files[0]); return; }
      if (pane) pane.term.paste(files.map((f) => (/\s/.test(f) ? `"${f}"` : f)).join(' '));
      return;
    }
    const text = e.dataTransfer.getData('text/plain');
    if (text && pane) pane.term.paste(text);
  });
  $('#newMenuBtn').onclick = (e) => shellMenu(e.currentTarget);
  $('#archiveBtn').onclick = () => nx.openDataDir();

  $('#wMin').onclick = () => nx.minimize();
  $('#wMax').onclick = () => nx.maximize();
  $('#wClose').onclick = () => nx.close();
  nx.onMaximized((m) => { $('#wMax').innerHTML = m ? '&#x2750;' : '&#x25A1;'; });

  nx.onRequestClose(async () => {
    const n = state.tabs.length;
    const np = state.tabs.reduce((s, t) => s + paneNodes(t.layout).length, 0);
    const ok = await confirmDialog({
      title: T('EV-TERMINAL BEENDEN', 'SYSTEM SHUTDOWN'),
      body: T(`EV-TERMINAL beenden und <b>${n} Session${n === 1 ? '' : 's'}</b>${np > n ? ` (${np} Panes)` : ''} stoppen?`, `Quit EV-TERMINAL and stop <b>${n} session${n === 1 ? '' : 's'}</b>${np > n ? ` (${np} panes)` : ''}?`) +
        `<div class="sub">${T('Alle Tabs und Splits inkl. Verlauf und Verzeichnis werden gespeichert und beim nächsten Start wiederhergestellt.', 'All tabs and splits including history and directory are saved and restored at the next start.')}</div>`,
      ok: T('BEENDEN', 'SHUTDOWN'),
    });
    if (!ok) return;
    clearTimeout(saveTimer);
    for (const p of panes.values()) p.dirty = true;
    await nx.saveState(snapshot());
    nx.closeConfirmed();
  });

  nx.onData((id, d) => {
    const p = panes.get(id);
    if (!p) return;
    p.term.write(d);
    p.dirty = true;
    markActivity(p.tabId);
  });
  nx.onExit((id, code) => {
    const p = panes.get(id);
    if (!p) return;
    p.alive = false;
    p.dirty = true;
    p.term.write(`\r\n\x1b[0m\x1b[38;5;203m[ ${T('PROZESS BEENDET', 'PROCESS TERMINATED')} · EXIT ${code} ]\x1b[0m \x1b[2m${T('ENTER = neu starten', 'ENTER = restart')}\x1b[0m\r\n`);
    render();
    saveSoon();
  });

  // sidebar splitter
  const sp = $('#splitter');
  sp.addEventListener('mousedown', (e) => {
    e.preventDefault();
    sp.classList.add('drag');
    document.body.classList.add('resizing', 'resize-x');
    const move = (ev) => {
      state.sidebarWidth = clamp(ev.clientX, 140, 560);
      document.documentElement.style.setProperty('--sbw', state.sidebarWidth + 'px');
    };
    const up = () => {
      sp.classList.remove('drag');
      document.body.classList.remove('resizing', 'resize-x');
      removeEventListener('mousemove', move); removeEventListener('mouseup', up);
      saveSoon();
    };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });

  const clock = () => { $('#stClock').textContent = new Date().toLocaleTimeString(T('de-DE', 'en-GB')); };
  clock(); setInterval(clock, 1000);

  // periodic autosave (crash safety)
  restartAutosave();
}

// periodic autosave (crash / power-loss safety); interval and on/off in SETTINGS → INPUT
let autosaveTimer = 0;
function restartAutosave() {
  clearInterval(autosaveTimer);
  const A = state.input.autosave || {};
  if (A.enabled === false) return;
  autosaveTimer = setInterval(() => { if ([...panes.values()].some((p) => p.dirty)) save(); }, Math.max(2, Number(A.secs) || 5) * 1000);
}

/* ====================== boot ====================== */
function migrate(saved) {
  if (!saved) return [];
  if (Array.isArray(saved.tabs)) return saved.tabs;
  // v1: one terminal per session
  if (Array.isArray(saved.sessions)) {
    return saved.sessions.map((s) => ({
      id: s.id, name: s.name, created: s.created, focusPane: s.id,
      layout: { type: 'pane', id: s.id, shellId: s.shellId, cwd: s.cwd, buffer: s.buffer },
    }));
  }
  return [];
}

// start only after every renderer script (settings.js, input.js …) has run
async function boot() {
  wire();
  shells = await nx.shells();
  const saved = await nx.loadState();
  if (saved) {
    for (const k of ['theme', 'fontSize', 'sidebarWidth', 'counter', 'defaultShell']) if (saved[k] != null) state[k] = saved[k];
    if (saved.lang) I18N.lang = saved.lang === 'en' ? 'en' : 'de';
    if (saved.customThemes && typeof saved.customThemes === 'object') {
      for (const [k, t] of Object.entries(saved.customThemes)) state.customThemes[k] = normalizeTheme(t);
    }
    state.look = { ...LOOK_DEFAULTS, ...(saved.look || {}) };
    state.fx = { ...FX_DEFAULTS, ...(saved.fx || {}) };
    if (saved.input) {
      const d = inputDefaults();
      state.input = { ...d, ...saved.input, keys: { ...d.keys, ...(saved.input.keys || {}) }, hotkey: { ...d.hotkey, ...(saved.input.hotkey || {}) }, autosave: { ...d.autosave, ...(saved.input.autosave || {}) } };
    }
    if (Array.isArray(saved.profiles)) state.profiles = saved.profiles.filter((x) => x && x.id);
    if (Array.isArray(saved.closedTabs)) state.closedTabs = saved.closedTabs.slice(0, 10);
    if (saved.syntax) {
      const d = syntaxDefaults();
      state.syntax = { ...d, ...saved.syntax, tokens: { ...d.tokens, ...(saved.syntax.tokens || {}) }, prompt: { ...d.prompt, ...(saved.syntax.prompt || {}) }, complete: { ...d.complete, ...(saved.syntax.complete || {}) } };
    }
  }
  // existing installs (from before 1.6, always German) stay German; a brand-new install follows the Windows display language
  if (saved && !saved.lang) I18N.lang = 'de';
  else if (!saved) { try { I18N.lang = /^de/i.test(await nx.sysLang()) ? 'de' : 'en'; } catch {} }
  state.lang = I18N.lang;
  setLang(I18N.lang, true);
  try { await loadImportedFonts(); } catch {}
  // bundled fonts (IBM Plex, Chakra Petch) must be ready before xterm measures its cells
  try { await Promise.all(["400 14px 'IBM Plex Mono'", "500 14px 'IBM Plex Mono'", "400 13px 'IBM Plex Sans'", "700 14px 'Chakra Petch'"].map((f) => document.fonts.load(f))); } catch {}
  applyTheme(state.theme);
  featuresBoot();
  restartAutosave();
  await pushSyntax(null, true);
  document.documentElement.style.setProperty('--sbw', state.sidebarWidth + 'px');
  try { await document.fonts.load(`${state.fontSize}px ${fontStack()}`); } catch {}

  if (!shells.length) {
    $('#terminals').innerHTML = `<p style="padding:20px">${T('Keine Shell gefunden.', 'No shell found.')}</p>`;
    return;
  }
  const list = migrate(saved);
  if (list.length) {
    for (const t of list) await openTab(t, true);
    activateTab(list.some((t) => t.id === saved.activeId) ? saved.activeId : state.tabs[0].id);
  } else {
    await newTab();
  }
  render();
  // opened from Explorer ("Open in EV-TERMINAL"): a new session in that folder
  try { const d = await nx.startupDir(); if (d) await newTab(null, d); } catch {}
  nx.onOpenDir((d) => newTab(null, d));
  setTimeout(() => checkUpdate(false), 4000);
}
document.addEventListener('DOMContentLoaded', boot);
