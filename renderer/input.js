'use strict';
/* global nx, state, panes, esc, $, activeTab, focusedNode, paneNodes, newTab, closePane, splitPane, moveFocus, cycle, setFontSize,
          openSettings, markFocused, renderStatus, queueFit, confirmDialog, showMenu, hideMenu, saveSoon, applyLook, toast,
          SECTIONS, KEY_DEFAULTS, inputDefaults, WebglAddon, select */

/*
 * Keyboard shortcuts (freely assignable), mouse behaviour, paste guard, scrollback search,
 * pane zoom, renderer choice and the ⚙ CONFIG → INPUT section.
 */
const ACTIONS = [
  ['copy', 'KOPIEREN', 'Mit Ctrl+C nur, wenn Text markiert ist – sonst bricht Ctrl+C wie gewohnt ab.'],
  ['paste', 'EINFÜGEN'],
  ['selectAll', 'ALLES MARKIEREN'],
  ['search', 'SUCHEN IM VERLAUF'],
  ['clear', 'VERLAUF LEEREN'],
  ['newTab', 'NEUE SESSION'],
  ['closePane', 'PANE / SESSION BEENDEN'],
  ['splitRight', 'TEILEN NEBENEINANDER'],
  ['splitDown', 'TEILEN UNTEREINANDER'],
  ['zoomPane', 'PANE ZOOMEN (VOLLBILD)'],
  ['nextTab', 'NÄCHSTE SESSION'],
  ['prevTab', 'VORHERIGE SESSION'],
  ['focusLeft', 'FOKUS LINKES PANE'],
  ['focusRight', 'FOKUS RECHTES PANE'],
  ['focusUp', 'FOKUS OBERES PANE'],
  ['focusDown', 'FOKUS UNTERES PANE'],
  ['fontUp', 'SCHRIFT GRÖSSER'],
  ['fontDown', 'SCHRIFT KLEINER'],
  ['fontReset', 'SCHRIFT ZURÜCKSETZEN'],
  ['uiUp', 'UI-SKALIERUNG GRÖSSER', 'Vergrößert die ganze Oberfläche (auch unter DISPLAY → UI-SKALIERUNG).'],
  ['uiDown', 'UI-SKALIERUNG KLEINER'],
  ['uiReset', 'UI-SKALIERUNG 100 %'],
  ['settings', 'EINSTELLUNGEN'],
  ['fullscreen', 'VOLLBILD', 'Echtes Vollbild wie im Browser. Die Titelleiste erscheint, wenn die Maus an den oberen Rand fährt.'],
  ['toggleSidebar', 'SEITENLEISTE EIN / AUS'],
  ['focusMode', 'FOKUS-MODUS', 'Blendet Titel-, Seiten-, Tab- und Statusleiste aus – nur noch das Terminal.'],
];
const ACTION_LABEL = Object.fromEntries(ACTIONS.map(([k, l]) => [k, l]));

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
  $('#sbHide').title = 'Seitenleiste einklappen' + (keyHint('toggleSidebar') ? ` (${keyHint('toggleSidebar')})` : '');
  $('#sbShow').title = 'Seitenleiste ausklappen' + (keyHint('toggleSidebar') ? ` (${keyHint('toggleSidebar')})` : '');
}
function setSidebar(on) { state.look.sidebar = !!on; if (CH.focus && on) CH.focus = false; applyChrome(); saveSoon(); }
function setFocusMode(on) {
  CH.focus = !!on;
  applyChrome();
  if (on) toast(`FOKUS-MODUS · ${keyHint('focusMode') || 'Rechtsklick-Menü'} ZUM BEENDEN`);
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
    g.title = 'Ziehen = Höhe ändern · Doppelklick = Standard';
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
  nx.onFullscreen((v) => { CH.full = v; applyChrome(); if (v) toast(`VOLLBILD · ${keyHint('fullscreen') || 'Rechtsklick-Menü'} ZUM BEENDEN`); });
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
      title: 'MULTI-LINE PASTE',
      body: `<b>${lines.length} Zeilen</b> einfügen? Jede Zeile wird sofort als eigener Befehl ausgeführt.` +
        `<pre class="paste-prev">${prev}${lines.length > 6 ? '\n…' : ''}</pre>` +
        `<div class="sub">Abschalten: ⚙ CONFIG → INPUT → WARNUNG BEI MEHRZEILIGEM EINFÜGEN</div>`,
      ok: 'PASTE',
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
    sel && { html: 'KOPIEREN' + hint('copy'), run: () => { nx.clipWrite(term.getSelection()); term.clearSelection(); term.focus(); } },
    { html: 'EINFÜGEN' + hint('paste'), run: () => pasteInto(p) },
    { html: 'ALLES MARKIEREN' + hint('selectAll'), run: () => term.selectAll() },
    { html: 'SUCHEN …' + hint('search'), run: () => openSearch(p) },
    { html: 'VERLAUF LEEREN' + hint('clear'), run: () => { term.clear(); term.focus(); } },
    { html: 'TEILEN NEBENEINANDER' + hint('splitRight'), run: () => splitPane('row') },
    { html: 'TEILEN UNTEREINANDER' + hint('splitDown'), run: () => splitPane('col') },
    multi && { html: (tab.zoomPane ? 'ZOOM BEENDEN' : 'PANE ZOOMEN') + hint('zoomPane'), run: toggleZoom },
    multi && { html: 'PANE BEENDEN' + hint('closePane'), run: () => closePane(tab.id, p.node.id) },
    { html: (CH.full ? 'VOLLBILD BEENDEN' : 'VOLLBILD') + hint('fullscreen'), run: () => nx.fullscreen() },
    !CH.focus && { html: (sidebarShown() ? 'SEITENLEISTE AUSBLENDEN' : 'SEITENLEISTE EINBLENDEN') + hint('toggleSidebar'), run: () => setSidebar(!sidebarShown()) },
    { html: (CH.focus ? 'FOKUS-MODUS BEENDEN' : 'FOKUS-MODUS') + hint('focusMode'), run: () => setFocusMode(!CH.focus) },
  ].filter(Boolean);
  showMenu({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y }) }, items);
}
document.addEventListener('mousedown', (e) => { if (e.button === 2 && !e.target.closest('#menu')) hideMenu(); }, true);

/* ====================== renderer (WebGL / DOM) ====================== */
// Browsers allow ~16 WebGL contexts, so only the visible session's panes hold one; hidden tabs render via DOM.
function setRenderer(p) {
  const want = state.look.renderer !== 'dom' && p.tabId === state.activeId;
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
  el.innerHTML = `<input id="srQ" placeholder="SUCHEN …" spellcheck="false">
    <span id="srN" class="sr-n"></span>
    <button data-o="caseSensitive" title="Groß/Klein beachten">Aa</button>
    <button data-o="wholeWord" title="Ganzes Wort">W</button>
    <button data-o="regex" title="Regulärer Ausdruck">.*</button>
    <button id="srPrev" title="Vorheriger Treffer (Shift+Enter)">↑</button>
    <button id="srNext" title="Nächster Treffer (Enter)">↓</button>
    <button id="srX" title="Schließen (Esc)">✕</button>`;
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
const isRecordingKey = () => !!recording;

SECTIONS.input = 'INPUT';
(function addTab() {
  const nav = document.querySelector('#settings .st-tabs');
  if (!nav || nav.querySelector('[data-st="input"]')) return;
  const b = document.createElement('button');
  b.dataset.st = 'input';
  b.textContent = 'INPUT';
  nav.insertBefore(b, nav.querySelector('[data-st="wallpaper"]'));
})();

function renderInput(body) {
  const I = state.input;
  const row = ([a, label, note]) => `
    <div class="kb-row" data-a="${a}">
      <label title="${esc(note || '')}">${label}${note ? ' <span class="kb-i">i</span>' : ''}</label>
      <div class="kb-keys">${(I.keys[a] || []).map((c) => `<span class="kb-chip">${esc(c)}<button data-rm="${esc(c)}" title="Entfernen">✕</button></span>`).join('')}
        <button class="kb-add" data-rec="${a}" title="Neue Tastenkombination aufnehmen">+</button></div>
    </div>`;
  body.innerHTML = `
    <div class="ed-note">Tastenkombinationen frei belegen: <b>+</b> klicken, Kombination drücken (Esc bricht ab). Eine Kombination gehört immer nur zu einer Aktion.
      Kürzel, die hier fehlen, gehen unverändert an die Shell bzw. an Programme wie nano oder vim.</div>
    <h4>MAUS</h4>
    <div class="ctl"><label>RECHTSKLICK</label>${select('inRight', [['smart', 'SMART – MARKIERUNG KOPIEREN, SONST EINFÜGEN'], ['paste', 'IMMER EINFÜGEN'], ['menu', 'KONTEXTMENÜ'], ['none', 'NICHTS']], I.rightClick)}</div>
    <div class="ctl"><label>MITTLERE TASTE</label>${select('inMiddle', [['paste', 'EINFÜGEN'], ['none', 'NICHTS']], I.middleClick)}</div>
    <div class="ctl"><label>LINKS ÖFFNEN</label>${select('inLink', [['ctrl', 'CTRL + KLICK'], ['click', 'EINFACHER KLICK'], ['off', 'NIE']], I.linkClick)}</div>
    <div class="ctl"><label>MARKIEREN = KOPIEREN</label><input type="checkbox" id="inCopySel" ${I.copyOnSelect ? 'checked' : ''}></div>
    <div class="ctl"><label>SCROLL-TEMPO</label><input type="range" id="inScroll" min="1" max="10" step="1" value="${I.scrollSpeed}"><code id="inScrollV">${I.scrollSpeed}×</code></div>
    <div class="ctl"><label>WORTGRENZEN (DOPPELKLICK)</label><input id="inWords" value="${esc(I.wordSeparator)}" spellcheck="false"></div>
    <div class="ed-note">Doppelklick markiert ein Wort, Dreifachklick die Zeile. Alt + Klick setzt den Cursor in der Eingabezeile. Shift + Klick erweitert die Markierung.</div>
    <h4>VERHALTEN</h4>
    <div class="ctl"><label>WARNUNG BEI MEHRZEILIGEM EINFÜGEN</label><input type="checkbox" id="inPasteWarn" ${I.pasteWarn ? 'checked' : ''}></div>
    <div class="ctl"><label>SIGNALTON (BELL)</label>${select('inBell', [['flash', 'BLINKEN'], ['sound', 'TON'], ['off', 'AUS']], I.bell)}</div>
    <div class="ctl"><label>VERLAUF (ZEILEN)</label>${select('inBack', [['1000', '1.000'], ['5000', '5.000'], ['10000', '10.000'], ['50000', '50.000'], ['100000', '100.000']], String(I.scrollback))}</div>
    <div class="ctl"><label>RENDERING</label>${select('inRender', [['gpu', 'GPU (WEBGL) – SCHNELL'], ['dom', 'DOM – KOMPATIBEL']], state.look.renderer)}</div>
    <h4>TASTENKOMBINATIONEN</h4>
    <div class="kb-grid">${ACTIONS.map(row).join('')}</div>
    <div class="st-actions sticky"><button class="btn-ghost" id="inReset">RESET INPUT</button></div>`;

  body.onclick = async (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const a = rm.closest('.kb-row').dataset.a;
      I.keys[a] = (I.keys[a] || []).filter((c) => c !== rm.dataset.rm);
      invalidateKeys(); saveSoon(); return renderInput(body);
    }
    const rec = e.target.closest('[data-rec]');
    if (rec) return startRecord(rec.dataset.rec, rec, body);
    if (e.target.id === 'inReset') {
      const ok = await confirmDialog({ title: 'RESET INPUT', body: 'Alle Tastenkombinationen und Maus-Einstellungen auf Standard zurücksetzen?', ok: 'RESET' });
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
      default: return;
    }
    saveSoon();
  };
}

function startRecord(action, btn, body) {
  stopRecord();
  btn.classList.add('rec');
  btn.textContent = 'TASTEN DRÜCKEN …';
  const onKey = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) { stopRecord(); renderInput(body); return; }
    const c = comboOf(e);
    if (!c) return;   // only a modifier so far
    if (!/^(Ctrl|Alt)\+/.test(c) && !/^(Shift\+)?F\d{1,2}$/.test(c)) {
      toast('BITTE MIT CTRL ODER ALT (ODER F-TASTE) – SONST FEHLT DIE TASTE BEIM TIPPEN');
      return;
    }
    const I = state.input;
    for (const [a, list] of Object.entries(I.keys)) {
      if (a !== action && (list || []).includes(c)) { I.keys[a] = list.filter((x) => x !== c); toast(`${c} – VON „${ACTION_LABEL[a]}“ ENTFERNT`); }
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
