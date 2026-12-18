'use strict';
/* global nx, state, panes, esc, $, activeTab, focusedNode, paneNodes, newTab, closePane, splitPane, moveFocus, cycle, setFontSize,
          openSettings, markFocused, renderStatus, queueFit, confirmDialog, showMenu, hideMenu, saveSoon, applyLook, toast,
          SECTIONS, KEY_DEFAULTS, inputDefaults, WebglAddon, select, T, onLang, relabelSettings,
          jumpCommand, equalizeTab, toggleBroadcast, openPalette, reopenTab, renameActive, extraInputHtml, extraInputChange, extraInputClick, restartAutosave, save, toggleRec */

/*
 * Keyboard shortcuts (freely assignable), mouse behaviour, paste guard, scrollback search,
 * pane zoom, renderer choice and the ⚙ CONFIG → INPUT section.
 */
// [id, label de, label en, note de, note en]  — ACTIONS() returns [id, label, note] in the current language
const ACTION_DEFS = [
  ['copy', 'KOPIEREN', 'COPY', 'Mit Ctrl+C nur, wenn Text markiert ist – sonst bricht Ctrl+C wie gewohnt ab.', 'With Ctrl+C only when text is selected – otherwise Ctrl+C interrupts as usual.'],
  ['paste', 'EINFÜGEN', 'PASTE'],
  ['selectAll', 'ALLES MARKIEREN', 'SELECT ALL'],
  ['search', 'SUCHEN IM VERLAUF', 'SEARCH THE SCROLLBACK'],
  ['clear', 'VERLAUF LEEREN', 'CLEAR SCROLLBACK'],
  ['newTab', 'NEUE SESSION', 'NEW SESSION'],
  ['closePane', 'PANE / SESSION BEENDEN', 'CLOSE PANE / SESSION'],
  ['splitRight', 'TEILEN NEBENEINANDER', 'SPLIT SIDE BY SIDE'],
  ['splitDown', 'TEILEN UNTEREINANDER', 'SPLIT STACKED'],
  ['zoomPane', 'PANE ZOOMEN (VOLLE FLÄCHE)', 'ZOOM PANE (FULL AREA)'],
  ['equalize', 'PANES GLEICH VERTEILEN', 'SPREAD PANES EVENLY', 'Gibt allen Panes der Session gleich viel Platz – hilft, wenn eines zu klein geworden ist.', 'Gives all panes of the session the same space – helps when one got too small.'],
  ['nextTab', 'NÄCHSTE SESSION', 'NEXT SESSION'],
  ['prevTab', 'VORHERIGE SESSION', 'PREVIOUS SESSION'],
  ['focusLeft', 'FOKUS LINKES PANE', 'FOCUS LEFT PANE'],
  ['focusRight', 'FOKUS RECHTES PANE', 'FOCUS RIGHT PANE'],
  ['focusUp', 'FOKUS OBERES PANE', 'FOCUS UPPER PANE'],
  ['focusDown', 'FOKUS UNTERES PANE', 'FOCUS LOWER PANE'],
  ['fontUp', 'SCHRIFT GRÖSSER', 'FONT LARGER'],
  ['fontDown', 'SCHRIFT KLEINER', 'FONT SMALLER'],
  ['fontReset', 'SCHRIFT ZURÜCKSETZEN', 'RESET FONT SIZE'],
  ['uiUp', 'UI-SKALIERUNG GRÖSSER', 'UI SCALE UP', 'Vergrößert die ganze Oberfläche (auch unter ANZEIGE → UI-SKALIERUNG).', 'Enlarges the whole interface (also under DISPLAY → UI SCALE).'],
  ['uiDown', 'UI-SKALIERUNG KLEINER', 'UI SCALE DOWN'],
  ['uiReset', 'UI-SKALIERUNG 100 %', 'UI SCALE 100 %'],
  ['settings', 'EINSTELLUNGEN', 'SETTINGS'],
  ['fullscreen', 'VOLLBILD', 'FULLSCREEN', 'Echtes Vollbild wie im Browser. Die Titelleiste erscheint, wenn die Maus an den oberen Rand fährt.', 'Real fullscreen like in a browser. The title bar appears when the mouse touches the top edge.'],
  ['toggleSidebar', 'SEITENLEISTE EIN / AUS', 'SESSION LIST ON / OFF'],
  ['focusMode', 'FOKUS-MODUS', 'FOCUS MODE', 'Blendet Titel-, Seiten-, Tab- und Statusleiste aus – nur noch das Terminal.', 'Hides title bar, session list, tab bar and status bar – only the terminal is left.'],
  ['prevCommand', 'ZUM VORIGEN BEFEHL SPRINGEN', 'JUMP TO PREVIOUS COMMAND', 'Scrollt zum vorherigen Prompt im Verlauf. In Vollbild-Programmen (vim, htop …) geht die Taste an das Programm.', 'Scrolls to the previous prompt in the scrollback. In full-screen programs (vim, htop …) the key goes to the program.'],
  ['nextCommand', 'ZUM NÄCHSTEN BEFEHL SPRINGEN', 'JUMP TO NEXT COMMAND'],
  ['broadcast', 'AN ALLE PANES TIPPEN (EIN/AUS)', 'BROADCAST TO ALL PANES (ON/OFF)', 'Was du tippst, geht an alle Panes der Session gleichzeitig.', 'What you type goes to all panes of the session at once.'],
  ['palette', 'BEFEHLSPALETTE', 'COMMAND PALETTE'],
  ['reopenTab', 'GESCHLOSSENE SESSION WIEDERÖFFNEN', 'REOPEN CLOSED SESSION'],
  ['renameTab', 'SESSION UMBENENNEN', 'RENAME SESSION'],
  ['record', 'MITSCHNITT EIN / AUS', 'RECORDING ON / OFF', 'Schreibt alles im aktiven Pane mit Zeitstempel in eine Datei.', 'Writes everything in the active pane to a file, with timestamps.'],
  ['newPrivate', 'NEUE PRIVATE SESSION', 'NEW PRIVATE SESSION', 'Nichts davon wird gespeichert oder archiviert, kein Befehlsverlauf.', 'Nothing of it is saved or archived, no command history.'],
];
const ACTIONS = () => ACTION_DEFS.map(([k, de, en, nde, nen]) => [k, T(de, en), nde ? T(nde, nen) : '']);
const ACTION_LABEL = (k) => { const d = ACTION_DEFS.find((x) => x[0] === k); return d ? T(d[1], d[2]) : k; };

/* ====================== combos ====================== */
const KEY_NAMES = { ' ': 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', Escape: 'Esc' };
function comboOf(ev) {
  const k = ev.key;
  if (!k || ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'Dead', 'Unidentified'].includes(k)) return null;
  const name = KEY_NAMES[k] || (k.length === 1 ? k.toUpperCase() : k);
  return [ev.ctrlKey && 'Ctrl', ev.altKey && 'Alt', ev.shiftKey && 'Shift', name].filter(Boolean).join('+');
}
let keyMap = null, keyMapSrc = null;
function actionFor(ev) {
  const keys = state.input.keys;
  if (keyMapSrc !== keys || !keyMap) {
    keyMap = new Map();
    for (const [a, list] of Object.entries(keys)) for (const c of list || []) keyMap.set(c, a);
    keyMapSrc = keys;
  }
  const c = comboOf(ev);
  return c ? keyMap.get(c) || null : null;
}
const invalidateKeys = () => { keyMap = null; };

/* ====================== actions ====================== */
function runAction(action, p, ev) {
  const tab = activeTab();
  const term = p && p.term;
  switch (action) {
    case 'copy':
      if (!term || !term.hasSelection()) return ev && !ev.shiftKey ? 'pass' : true;
      nx.clipWrite(term.getSelection());
      if (!(ev && ev.shiftKey)) term.clearSelection();
      return true;
    case 'paste': if (p) pasteInto(p); return true;
    case 'selectAll': if (term) term.selectAll(); return true;
    case 'search': if (p) openSearch(p); return true;
    case 'clear': if (term) term.clear(); return true;
    case 'newTab': newTab(); return true;
    case 'closePane': if (tab) closePane(tab.id, focusedNode(tab).id); return true;
    case 'splitRight': splitPane('row'); return true;
    case 'splitDown': splitPane('col'); return true;
    case 'zoomPane': toggleZoom(); return true;
    case 'equalize': equalizeTab(activeTab()); return true;
    case 'nextTab': cycle(1); return true;
    case 'prevTab': cycle(-1); return true;
    case 'focusLeft': return moveFocus('left') ? true : 'pass';
    case 'focusRight': return moveFocus('right') ? true : 'pass';
    case 'focusUp': return moveFocus('up') ? true : 'pass';
    case 'focusDown': return moveFocus('down') ? true : 'pass';
    case 'fontUp': setFontSize(state.fontSize + 1); return true;
    case 'fontDown': setFontSize(state.fontSize - 1); return true;
    case 'fontReset': setFontSize(14); return true;
    case 'uiUp': case 'uiDown': case 'uiReset': {
      const L = state.look;
      L.uiScale = action === 'uiReset' ? 1 : Math.round(Math.min(1.6, Math.max(0.7, L.uiScale + (action === 'uiUp' ? 0.05 : -0.05))) * 100) / 100;
      applyLook(); saveSoon();
      toast(`UI ${Math.round(L.uiScale * 100)} %`);
      return true;
    }
    case 'settings': openSettings('themes'); return true;
    case 'fullscreen': nx.fullscreen(); return true;
    case 'toggleSidebar': setSidebar(!sidebarShown()); return true;
    case 'focusMode': setFocusMode(!CH.focus); return true;
    case 'prevCommand': return jumpCommand(-1, p);
    case 'nextCommand': return jumpCommand(1, p);
    case 'broadcast': toggleBroadcast(); return true;
    case 'palette': openPalette(); return true;
    case 'reopenTab': reopenTab(0); return true;
    case 'renameTab': renameActive(); return true;
    case 'record': toggleRec(p); return true;
    case 'newPrivate': newTab(null, null, null, true); return true;
    default: return 'pass';
  }
}

function toggleZoom() {
  const tab = activeTab();
  if (!tab || paneNodes(tab.layout).length < 2) return;
  tab.zoomPane = tab.zoomPane ? null : focusedNode(tab).id;
  markFocused(tab);
  renderStatus();
  for (const n of paneNodes(tab.layout)) { const p = panes.get(n.id); if (p) queueFit(p); }
  panes.get(focusedNode(tab).id)?.term.focus();
}

/* ====================== window chrome: fullscreen, sidebar, focus mode ====================== */
const CH = { full: false, focus: false };
const sidebarShown = () => state.look.sidebar !== false;
const keyHint = (a) => (state.input.keys[a] || [])[0] || '';
function applyChrome() {
  const b = document.body.classList;
  const noTitle = CH.full || CH.focus;
  b.toggle('no-title', noTitle);
  b.toggle('sb-hidden', !sidebarShown() || CH.focus);
  b.toggle('no-tabs', CH.focus);
  b.toggle('no-status', CH.focus);
  if (!noTitle) b.remove('peek');
  $('#sbHide').title = T('Seitenleiste einklappen', 'Collapse session list') + (keyHint('toggleSidebar') ? ` (${keyHint('toggleSidebar')})` : '');
  $('#sbShow').title = T('Seitenleiste ausklappen', 'Expand session list') + (keyHint('toggleSidebar') ? ` (${keyHint('toggleSidebar')})` : '');
}
function setSidebar(on) { state.look.sidebar = !!on; if (CH.focus && on) CH.focus = false; applyChrome(); saveSoon(); }
function setFocusMode(on) {
  CH.focus = !!on;
  applyChrome();
  if (on) toast(T(`FOKUS-MODUS · ${keyHint('focusMode') || 'RECHTSKLICK-MENÜ'} ZUM BEENDEN`, `FOCUS MODE · ${keyHint('focusMode') || 'RIGHT-CLICK MENU'} TO LEAVE`));
}
(function wireChrome() {
  // hot zone at the top edge: shows the title bar while it is hidden (fullscreen / focus mode)
  const zone = document.createElement('div');
  zone.id = 'peekZone';
  document.body.append(zone);
  let t = 0;
  zone.addEventListener('mouseenter', () => { clearTimeout(t); document.body.classList.add('peek'); });
  $('#titlebar').addEventListener('mouseenter', () => clearTimeout(t));
  $('#titlebar').addEventListener('mouseleave', () => { t = setTimeout(() => document.body.classList.remove('peek'), 450); });
  // drag handles: title bar (bottom edge), tab bar (bottom edge), status bar (top edge)
  for (const [sel, key, edge, sign] of [['#titlebar', 'titleH', 'bottom', 1], ['#tabbar', 'tabH', 'bottom', 1], ['#statusbar', 'statusH', 'top', -1]]) {
    const g = document.createElement('div');
    g.className = 'bar-grip ' + edge;
    g.title = T('Ziehen = Höhe ändern · Doppelklick = Standard', 'Drag = change height · double-click = default');
    $(sel).append(g);
    g.addEventListener('mousedown', (e) => {
      if (e.button) return;
      e.preventDefault(); e.stopPropagation();
      const y0 = e.clientY, h0 = state.look[key];
      const [lo, hi] = BAR_LIMITS[key];
      g.classList.add('drag');
      document.body.classList.add('resizing', 'resize-y');
      const move = (ev) => { state.look[key] = Math.round(Math.min(hi, Math.max(lo, h0 + sign * (ev.clientY - y0)))); applyLook(); };
      const up = () => {
        g.classList.remove('drag');
        document.body.classList.remove('resizing', 'resize-y');
        removeEventListener('mousemove', move); removeEventListener('mouseup', up);
        saveSoon();
      };
      addEventListener('mousemove', move); addEventListener('mouseup', up);
    });
    g.addEventListener('dblclick', () => { state.look[key] = LOOK_DEFAULTS[key]; applyLook(); saveSoon(); });
  }
  $('#sbHide').onclick = () => setSidebar(false);
  $('#sbShow').onclick = () => setSidebar(true);
  nx.onFullscreen((v) => { CH.full = v; applyChrome(); if (v) toast(T(`VOLLBILD · ${keyHint('fullscreen') || 'RECHTSKLICK-MENÜ'} ZUM BEENDEN`, `FULLSCREEN · ${keyHint('fullscreen') || 'RIGHT-CLICK MENU'} TO LEAVE`)); });
})();

/* ====================== paste (with multi-line guard) ====================== */
async function pasteInto(p, text) {
  const t = text != null ? text : await nx.clipRead();
  if (!t) return;
  const lines = t.replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
  // programs that announce bracketed paste (vim, PSReadLine 2.2+, bash 5.1+) get it as one block anyway
  if (state.input.pasteWarn && lines.length > 1 && !p.term.modes.bracketedPasteMode) {
    const prev = lines.slice(0, 6).map((l) => esc(l.length > 90 ? l.slice(0, 90) + '…' : l)).join('\n');
    const ok = await confirmDialog({
      title: T('MEHRZEILIG EINFÜGEN', 'MULTI-LINE PASTE'),
      body: T(`<b>${lines.length} Zeilen</b> einfügen? Jede Zeile wird sofort als eigener Befehl ausgeführt.`, `Paste <b>${lines.length} lines</b>? Each line runs immediately as a separate command.`) +
        `<pre class="paste-prev">${prev}${lines.length > 6 ? '\n…' : ''}</pre>` +
        `<div class="sub">${T('Abschalten: ⚙ EINSTELLUNGEN → EINGABE → WARNUNG BEI MEHRZEILIGEM EINFÜGEN', 'Turn off: ⚙ SETTINGS → INPUT → WARN ON MULTI-LINE PASTE')}</div>`,
      ok: T('EINFÜGEN', 'PASTE'),
    });
    if (!ok) return;
  }
  p.term.paste(t);
  p.term.focus();
}

/* ====================== mouse ====================== */
function wirePaneMouse(p) {
  const { el, term } = p;
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const mode = state.input.rightClick;
    if (mode === 'none') return;
    if (mode === 'menu') return paneMenu(p, e.clientX, e.clientY);
    if (mode === 'smart' && term.hasSelection()) { nx.clipWrite(term.getSelection()); term.clearSelection(); return; }
    pasteInto(p);
  });
  // middle button: paste (and no autoscroll cursor)
  el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  el.addEventListener('auxclick', (e) => {
    if (e.button !== 1 || state.input.middleClick !== 'paste') return;
    e.preventDefault();
    pasteInto(p);
  });
  let selT = 0;
  term.onSelectionChange(() => {
    if (!state.input.copyOnSelect) return;
    clearTimeout(selT);
    selT = setTimeout(() => { if (term.hasSelection()) nx.clipWrite(term.getSelection()); }, 120);
  });
  term.onBell(() => {
    const b = state.input.bell;
    if (b === 'flash') { el.classList.remove('bell'); void el.offsetWidth; el.classList.add('bell'); }
    else if (b === 'sound') beep();
  });
}
let audio = null;
function beep() {
  try {
    audio = audio || new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880; g.gain.value = 0.04;
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.08);
  } catch {}
}

function paneMenu(p, x, y) {
  const term = p.term, sel = term.hasSelection();
  const hint = (a) => { const k = (state.input.keys[a] || [])[0]; return k ? `<span class="hint">${esc(k)}</span>` : ''; };
  const tab = activeTab();
  const multi = tab && paneNodes(tab.layout).length > 1;
  const items = [
    sel && { html: T('KOPIEREN', 'COPY') + hint('copy'), run: () => { nx.clipWrite(term.getSelection()); term.clearSelection(); term.focus(); } },
    { html: T('EINFÜGEN', 'PASTE') + hint('paste'), run: () => pasteInto(p) },
    { html: T('ALLES MARKIEREN', 'SELECT ALL') + hint('selectAll'), run: () => term.selectAll() },
    { html: T('SUCHEN …', 'SEARCH …') + hint('search'), run: () => openSearch(p) },
    { html: T('VERLAUF LEEREN', 'CLEAR SCROLLBACK') + hint('clear'), run: () => { term.clear(); term.focus(); } },
    { html: T('TEILEN NEBENEINANDER', 'SPLIT SIDE BY SIDE') + hint('splitRight'), run: () => splitPane('row') },
    { html: T('TEILEN UNTEREINANDER', 'SPLIT STACKED') + hint('splitDown'), run: () => splitPane('col') },
    multi && { html: (tab.zoomPane ? T('ZOOM BEENDEN', 'UNZOOM') : T('PANE ZOOMEN', 'ZOOM PANE')) + hint('zoomPane'), run: toggleZoom },
    { html: (p.rec ? T('MITSCHNITT STOPPEN', 'STOP RECORDING') : T('● MITSCHNITT STARTEN', '● START RECORDING')) + hint('record'), run: () => toggleRec(p) },
    multi && { html: T('GLEICH VERTEILEN', 'SPREAD EVENLY') + hint('equalize'), run: () => equalizeTab(tab) },
    multi && { html: T('PANE BEENDEN', 'CLOSE PANE') + hint('closePane'), run: () => closePane(tab.id, p.node.id) },
    { html: (CH.full ? T('VOLLBILD BEENDEN', 'EXIT FULLSCREEN') : T('VOLLBILD', 'FULLSCREEN')) + hint('fullscreen'), run: () => nx.fullscreen() },
    !CH.focus && { html: (sidebarShown() ? T('SEITENLEISTE AUSBLENDEN', 'HIDE SESSION LIST') : T('SEITENLEISTE EINBLENDEN', 'SHOW SESSION LIST')) + hint('toggleSidebar'), run: () => setSidebar(!sidebarShown()) },
    { html: (CH.focus ? T('FOKUS-MODUS BEENDEN', 'LEAVE FOCUS MODE') : T('FOKUS-MODUS', 'FOCUS MODE')) + hint('focusMode'), run: () => setFocusMode(!CH.focus) },
  ].filter(Boolean);
  showMenu({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y }) }, items);
}
document.addEventListener('mousedown', (e) => { if (e.button === 2 && !e.target.closest('#menu')) hideMenu(); }, true);

/* ====================== renderer (WebGL / DOM) ====================== */
// Browsers allow ~16 WebGL contexts, so only the visible session's panes hold one; hidden tabs render via DOM.
function setRenderer(p) {
  const want = state.look.renderer !== 'dom' && !state.look.ligatures && p.tabId === state.activeId;   // ligatures need the DOM renderer
  // after a context loss (GPU reset, contexts not yet released) the pane renders via DOM and retries later
  if (want && !p.gl && (!p.glFailed || Date.now() - p.glFailed > 8000)) {
    try {
      const gl = new WebglAddon.WebglAddon();
      gl.onContextLoss(() => {
        gl.dispose(); p.gl = null; p.glFailed = Date.now();
        setTimeout(() => { if (p.opened && panes.has(p.node.id)) setRenderer(p); }, 9000);
      });
      p.term.loadAddon(gl);
      p.gl = gl;
    } catch { p.glFailed = Date.now(); }
  } else if (!want && p.gl) {
    p.gl.dispose(); p.gl = null;
  }
  if (state.look.renderer === 'dom') p.glFailed = 0;
}
const syncRenderers = () => { for (const p of panes.values()) if (p.opened) setRenderer(p); };

/* ====================== search ====================== */
const SR = { el: null, p: null, opts: { caseSensitive: false, regex: false, wholeWord: false } };
(function buildSearch() {
  const el = document.createElement('div');
  el.id = 'search';
  el.className = 'hidden';
  el.innerHTML = `<input id="srQ" data-ph spellcheck="false">
    <span id="srN" class="sr-n"></span>
    <button data-o="caseSensitive" data-tde="Groß/Klein beachten" data-ten="Match case">Aa</button>
    <button data-o="wholeWord" data-tde="Ganzes Wort" data-ten="Whole word">W</button>
    <button data-o="regex" data-tde="Regulärer Ausdruck" data-ten="Regular expression">.*</button>
    <button id="srPrev" data-tde="Vorheriger Treffer (Shift+Enter)" data-ten="Previous match (Shift+Enter)">↑</button>
    <button id="srNext" data-tde="Nächster Treffer (Enter)" data-ten="Next match (Enter)">↓</button>
    <button id="srX" data-tde="Schließen (Esc)" data-ten="Close (Esc)">✕</button>`;
  onLang(() => { el.querySelector('#srQ').placeholder = T('SUCHEN …', 'SEARCH …'); });
  document.body.append(el);
  SR.el = el;
  const q = el.querySelector('#srQ');
  q.addEventListener('input', () => find(1, true));
  q.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); find(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
  });
  el.addEventListener('click', (e) => {
    const o = e.target.closest('[data-o]');
    if (o) { SR.opts[o.dataset.o] = !SR.opts[o.dataset.o]; o.classList.toggle('on', SR.opts[o.dataset.o]); find(1, true); q.focus(); return; }
    if (e.target.id === 'srPrev') find(-1);
    else if (e.target.id === 'srNext') find(1);
    else if (e.target.id === 'srX') closeSearch();
  });
})();

function searchDeco() {
  const ui = getComputedStyle(document.documentElement);
  const a = ui.getPropertyValue('--accent').trim() || '#fcee0a', b = ui.getPropertyValue('--accent2').trim() || '#ff2a6d';
  return { matchBackground: a + '55', matchOverviewRuler: a, activeMatchBackground: b + 'aa', activeMatchColorOverviewRuler: b };
}
function openSearch(p) {
  if (SR.p && SR.p !== p) SR.p.search.clearDecorations();
  SR.p = p;
  if (!p.searchHooked) {
    p.searchHooked = true;
    p.search.onDidChangeResults(({ resultIndex, resultCount }) => {
      if (SR.p !== p) return;
      $('#srN').textContent = resultCount ? `${resultIndex + 1}/${resultCount}` : (($('#srQ').value) ? '0' : '');
    });
  }
  const r = p.el.getBoundingClientRect();
  Object.assign(SR.el.style, { top: r.top + 6 + 'px', left: Math.max(r.left + 6, r.right - 470) + 'px' });
  SR.el.classList.remove('hidden');
  const q = $('#srQ');
  if (p.term.hasSelection() && !p.term.getSelection().includes('\n')) q.value = p.term.getSelection();
  q.focus(); q.select();
  if (q.value) find(1, true);
}
function find(dir, incremental) {
  const p = SR.p, q = $('#srQ').value;
  if (!p) return;
  if (!q) { p.search.clearDecorations(); $('#srN').textContent = ''; return; }
  const o = { ...SR.opts, incremental: !!incremental, decorations: searchDeco() };
  try { dir < 0 ? p.search.findPrevious(q, o) : p.search.findNext(q, o); } catch { $('#srN').textContent = '!'; }
}
function closeSearch() {
  SR.el.classList.add('hidden');
  if (SR.p) { SR.p.search.clearDecorations(); SR.p.term.clearSelection(); SR.p.term.focus(); }
  SR.p = null;
}

/* ====================== settings section: INPUT ====================== */
let recording = null;   // { action, btn }
const isRecordingKey = () => !!recording || !!window.__hkRec;

SECTIONS.input = ['EINGABE', 'INPUT'];
(function addTab() {
  const nav = document.querySelector('#settings .st-tabs');
  if (!nav || nav.querySelector('[data-st="input"]')) return;
  const b = document.createElement('button');
  b.dataset.st = 'input';
  nav.insertBefore(b, nav.querySelector('[data-st="wallpaper"]'));
})();

function renderInput(body) {
  const I = state.input;
  const row = ([a, label, note]) => `
    <div class="kb-row" data-a="${a}">
      <label title="${esc(note || '')}">${label}${note ? ' <span class="kb-i">i</span>' : ''}</label>
      <div class="kb-keys">${(I.keys[a] || []).map((c) => `<span class="kb-chip">${esc(c)}<button data-rm="${esc(c)}" title="${T('Entfernen', 'Remove')}">✕</button></span>`).join('')}
        <button class="kb-add" data-rec="${a}" title="${T('Neue Tastenkombination aufnehmen', 'Record a new key combination')}">+</button></div>
    </div>`;
  body.innerHTML = `
    <div class="ed-note">${T('Tastenkombinationen frei belegen: <b>+</b> klicken, Kombination drücken (Esc bricht ab). Eine Kombination gehört immer nur zu einer Aktion. Kürzel, die hier fehlen, gehen unverändert an die Shell bzw. an Programme wie nano oder vim.', 'Assign shortcuts freely: click <b>+</b>, press the combination (Esc cancels). A combination always belongs to one action only. Keys not listed here go unchanged to the shell or to programs like nano or vim.')}</div>
    <h4>${T('MAUS', 'MOUSE')}</h4>
    <div class="ctl"><label>${T('RECHTSKLICK', 'RIGHT CLICK')}</label>${select('inRight', [['smart', T('SMART – MARKIERUNG KOPIEREN, SONST EINFÜGEN', 'SMART – COPY SELECTION, ELSE PASTE')], ['paste', T('IMMER EINFÜGEN', 'ALWAYS PASTE')], ['menu', T('KONTEXTMENÜ', 'CONTEXT MENU')], ['none', T('NICHTS', 'NOTHING')]], I.rightClick)}</div>
    <div class="ctl"><label>${T('MITTLERE TASTE', 'MIDDLE BUTTON')}</label>${select('inMiddle', [['paste', T('EINFÜGEN', 'PASTE')], ['none', T('NICHTS', 'NOTHING')]], I.middleClick)}</div>
    <div class="ctl"><label>${T('LINKS ÖFFNEN', 'OPEN LINKS')}</label>${select('inLink', [['ctrl', T('CTRL + KLICK', 'CTRL + CLICK')], ['click', T('EINFACHER KLICK', 'SINGLE CLICK')], ['off', T('NIE', 'NEVER')]], I.linkClick)}</div>
    <div class="ctl"><label>${T('MARKIEREN = KOPIEREN', 'COPY ON SELECT')}</label><input type="checkbox" id="inCopySel" ${I.copyOnSelect ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('SCROLL-TEMPO', 'SCROLL SPEED')}</label><input type="range" id="inScroll" min="1" max="10" step="1" value="${I.scrollSpeed}"><code id="inScrollV">${I.scrollSpeed}×</code></div>
    <div class="ctl"><label>${T('WORTGRENZEN (DOPPELKLICK)', 'WORD BOUNDARIES (DOUBLE-CLICK)')}</label><input id="inWords" value="${esc(I.wordSeparator)}" spellcheck="false"></div>
    <div class="ed-note">${T('Doppelklick markiert ein Wort, Dreifachklick die Zeile. Alt + Klick setzt den Cursor in der Eingabezeile. Shift + Klick erweitert die Markierung.', 'Double-click selects a word, triple-click the line. Alt + click moves the cursor in the input line. Shift + click extends the selection.')}</div>
    <h4>${T('VERHALTEN', 'BEHAVIOR')}</h4>
    <div class="ctl"><label>${T('WARNUNG BEI MEHRZEILIGEM EINFÜGEN', 'WARN ON MULTI-LINE PASTE')}</label><input type="checkbox" id="inPasteWarn" ${I.pasteWarn ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('SIGNALTON (BELL)', 'BELL')}</label>${select('inBell', [['flash', T('BLINKEN', 'FLASH')], ['sound', T('TON', 'SOUND')], ['off', T('AUS', 'OFF')]], I.bell)}</div>
    <h4>${T('SPEICHERN (ABSTURZ / STROMAUSFALL)', 'SAVING (CRASH / POWER LOSS)')}</h4>
    <div class="ctl"><label>${T('AUTOMATISCH SPEICHERN', 'SAVE AUTOMATICALLY')}</label><input type="checkbox" id="inAuto" ${I.autosave.enabled !== false ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('ALLE … SEKUNDEN', 'EVERY … SECONDS')}</label><input type="range" id="inAutoS" min="2" max="300" step="1" value="${I.autosave.secs}"><code id="inAutoSV">${I.autosave.secs}s</code></div>
    <div class="ctl"><label>${T('GESPEICHERTE ZEILEN PRO PANE', 'SAVED LINES PER PANE')}</label>${select('inAutoL', [['0', T('KEINE (NUR LAYOUT & ORDNER)', 'NONE (LAYOUT & FOLDERS ONLY)')], ['500', '500'], ['3000', '3.000'], ['10000', '10.000'], ['50000', '50.000']], String(I.autosave.lines))}</div>
    <div class="st-actions"><button class="btn-ghost" id="inSaveNow">${T('JETZT SPEICHERN', 'SAVE NOW')}</button></div>
    <div class="ed-note">${T('Gespeichert werden Sessions, Splits, Ordner, die letzten Zeilen jedes Panes und alle Einstellungen – sicher auf die Platte geschrieben, sodass nach einem Stromausfall immer ein vollständiger Stand da ist (plus Sicherung .bak). Änderungen am Layout werden zusätzlich sofort gespeichert, beim Beenden sowieso. Laufende Programme selbst können einen Absturz nicht überleben. Der Befehlsverlauf (↑) wird von der Shell selbst laufend gesichert.', 'Saved are sessions, splits, folders, the last lines of every pane and all settings – written safely to disk, so after a power cut a complete state is always there (plus a .bak backup). Layout changes are also saved right away, and on quit anyway. Running programs themselves cannot survive a crash. The command history (↑) is saved continuously by the shell itself.')}</div>
    <div class="ctl"><label>${T('VERLAUF (ZEILEN)', 'SCROLLBACK (LINES)')}</label>${select('inBack', [['1000', '1.000'], ['5000', '5.000'], ['10000', '10.000'], ['50000', '50.000'], ['100000', '100.000']].map(([v, l]) => [v, T(l, l.replace('.', ','))]), String(I.scrollback))}</div>
    <div class="ctl"><label>RENDERING</label>${select('inRender', [['gpu', T('GPU (WEBGL) – SCHNELL', 'GPU (WEBGL) – FAST')], ['dom', T('DOM – KOMPATIBEL', 'DOM – COMPATIBLE')]], state.look.renderer)}</div>
    ${extraInputHtml()}
    <h4>${T('TASTENKOMBINATIONEN', 'KEYBOARD SHORTCUTS')}</h4>
    <div class="kb-grid">${ACTIONS().map(row).join('')}</div>
    <div class="st-actions sticky"><button class="btn-ghost" id="inReset">${T('EINGABE ZURÜCKSETZEN', 'RESET INPUT')}</button></div>`;

  body.onclick = async (e) => {
    if (e.target.id === 'inSaveNow') { for (const p of panes.values()) p.dirty = true; await save(); toast(T('GESPEICHERT', 'SAVED')); return; }
    if (extraInputClick(e, body)) return;
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const a = rm.closest('.kb-row').dataset.a;
      I.keys[a] = (I.keys[a] || []).filter((c) => c !== rm.dataset.rm);
      invalidateKeys(); saveSoon(); return renderInput(body);
    }
    const rec = e.target.closest('[data-rec]');
    if (rec) return startRecord(rec.dataset.rec, rec, body);
    if (e.target.id === 'inReset') {
      const ok = await confirmDialog({ title: T('EINGABE ZURÜCKSETZEN', 'RESET INPUT'), body: T('Alle Tastenkombinationen und Maus-Einstellungen auf Standard zurücksetzen?', 'Reset all keyboard shortcuts and mouse settings to default?'), ok: T('ZURÜCKSETZEN', 'RESET') });
      if (!ok) return;
      state.input = inputDefaults();
      state.look.renderer = 'gpu';
      invalidateKeys(); applyLook(); saveSoon(); renderInput(body);
    }
  };
  body.oninput = (e) => {
    const t = e.target;
    switch (t.id) {
      case 'inRight': I.rightClick = t.value; break;
      case 'inMiddle': I.middleClick = t.value; break;
      case 'inLink': I.linkClick = t.value; break;
      case 'inCopySel': I.copyOnSelect = t.checked; break;
      case 'inPasteWarn': I.pasteWarn = t.checked; break;
      case 'inBell': I.bell = t.value; break;
      case 'inScroll': I.scrollSpeed = +t.value; $('#inScrollV').textContent = t.value + '×'; applyLook(); break;
      case 'inWords': I.wordSeparator = t.value; applyLook(); break;
      case 'inBack': I.scrollback = +t.value; applyLook(); break;
      case 'inRender': state.look.renderer = t.value; applyLook(); break;
      case 'inAuto': I.autosave.enabled = t.checked; restartAutosave(); break;
      case 'inAutoS': I.autosave.secs = +t.value; $('#inAutoSV').textContent = t.value + 's'; restartAutosave(); break;
      case 'inAutoL': I.autosave.lines = +t.value; for (const p of panes.values()) p.dirty = true; break;
      default: if (!extraInputChange(t, body)) return;
    }
    saveSoon();
  };
}

function startRecord(action, btn, body) {
  stopRecord();
  btn.classList.add('rec');
  btn.textContent = T('TASTEN DRÜCKEN …', 'PRESS KEYS …');
  const onKey = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) { stopRecord(); renderInput(body); return; }
    const c = comboOf(e);
    if (!c) return;   // only a modifier so far
    if (!/^(Ctrl|Alt)\+/.test(c) && !/^(Shift\+)?F\d{1,2}$/.test(c)) {
      toast(T('BITTE MIT CTRL ODER ALT (ODER F-TASTE) – SONST FEHLT DIE TASTE BEIM TIPPEN', 'PLEASE USE CTRL OR ALT (OR AN F-KEY) – OTHERWISE THE KEY IS LOST FOR TYPING'));
      return;
    }
    const I = state.input;
    for (const [a, list] of Object.entries(I.keys)) {
      if (a !== action && (list || []).includes(c)) { I.keys[a] = list.filter((x) => x !== c); toast(T(`${c} – VON „${ACTION_LABEL(a)}“ ENTFERNT`, `${c} – REMOVED FROM “${ACTION_LABEL(a)}”`)); }
    }
    I.keys[action] = [...new Set([...(I.keys[action] || []), c])];
    invalidateKeys(); saveSoon();
    stopRecord(); renderInput(body);
  };
  recording = { onKey };
  window.addEventListener('keydown', onKey, true);
}
function stopRecord() {
  if (!recording) return;
  window.removeEventListener('keydown', recording.onKey, true);
  recording = null;
}
