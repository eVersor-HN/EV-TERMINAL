'use strict';
/* global T, I18N, nx, state, panes, hosts, shells, esc, $, uid, pad, clamp, activeTab, tabById, focusedNode, paneNodes, newTab, openTab,
          activateTab, focusPane, render, renderStatus, saveSoon, save, snapNode, showMenu, hideMenu, toast, startRename, closeTab,
          runAction, ACTIONS, keyHint, comboOf, openSettings, closeSettings, SECTIONS, sectionLabel, allThemes, applyTheme, applyLook,
          markActivity, select, confirmDialog, onLang, inputDefaults, normalizeTheme, setFontSize, setLang, restartAutosave */

/*
 * v1.7: profiles, shell integration (command marks, durations, notifications), broadcast input,
 * tab colors + tab menu, command palette, reopen closed sessions, global hotkey, file links,
 * ligatures.
 */

/* ====================== profiles ====================== */
const profileOf = (node) => (node && node.profile ? state.profiles.find((x) => x.id === node.profile) || null : null);
function nodeLabel(node, short) {
  const pr = profileOf(node);
  if (pr) return short ? pr.name.slice(0, 10).toUpperCase() : pr.name;
  const s = shells.find((x) => x.id === node.shellId) || shells[0] || { short: '?', label: '?' };
  return short ? s.short : s.label;
}
const TAB_COLORS = [
  ['#ff4d6d', 'ROT', 'RED'], ['#ff9f1c', 'ORANGE', 'ORANGE'], ['#ffd60a', 'GELB', 'YELLOW'], ['#3ddc84', 'GRÜN', 'GREEN'],
  ['#00d1d1', 'TÜRKIS', 'CYAN'], ['#4d8bff', 'BLAU', 'BLUE'], ['#9d4dff', 'LILA', 'PURPLE'], ['#ff4dc4', 'PINK', 'PINK'],
];

/* ====================== shell integration: marks, durations, notifications ====================== */
const fmtDur = (ms) => {
  const s = ms / 1000;
  if (s < 60) return s.toFixed(s < 10 ? 1 : 0) + 's';
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  if (m < 60) return `${m}:${pad(r)}`;
  return `${Math.floor(m / 60)}:${pad(m % 60)}:${pad(r)}`;
};

function attachExtras(p) {
  const term = p.term;
  p.marks = [];
  // OSC 133: A = prompt starts, B = input starts, C = command runs, D;code = command finished
  term.parser.registerOscHandler(133, (data) => {
    const [kind, code] = data.split(';');
    const b = term.buffer.active;
    if (kind === 'A') {
      const m = term.registerMarker(0);
      if (m) { p.marks.push(m); if (p.marks.length > 2000) p.marks.shift().dispose(); }
    } else if (kind === 'B') {
      p.atPrompt = true;
      p.inputAt = { x: b.cursorX, y: b.baseY + b.cursorY };
      if (p.pendingCmd) setTimeout(() => runPendingCmd(p), 60);
    } else if (kind === 'C') {
      if (!p.cmdStart) startCmd(p);
    } else if (kind === 'D') {
      p.atPrompt = false;
      if (p.cmdStart) finishCmd(p, code);
    }
    return true;
  });
  // recording: when a line is finished, log it as it stands on screen (redraws already applied)
  term.onLineFeed(() => {
    if (!p.rec) return;
    const b = term.buffer.active;
    if (b.type === 'alternate') return;                    // full-screen programs (nano, vim …) are not logged line by line
    let y = b.baseY + b.cursorY - 1, text = '';
    const line = b.getLine(y);
    if (!line) return;
    text = line.translateToString(true);
    while (y > 0 && b.getLine(y) && b.getLine(y).isWrapped) { y--; text = b.getLine(y).translateToString(true) + text; }
    nx.recLine(p.node.id, text);
  });
  // clickable file:line links
  term.registerLinkProvider({ provideLinks: (y, cb) => cb(fileLinks(p, y)) });
}

function noteInput(p, d) {
  if (p.atPrompt && d.includes('\r')) startCmd(p);
}
function readCmdText(p) {
  const b = p.term.buffer.active;
  if (!p.inputAt) return '';
  let text = '';
  for (let y = p.inputAt.y, i = 0; i < 6; y++, i++) {
    const l = b.getLine(y);
    if (!l || (i > 0 && !l.isWrapped)) break;
    text += l.translateToString(true, i === 0 ? p.inputAt.x : 0);
  }
  return text.trim().slice(0, 120);
}
function startCmd(p) {
  p.cmdAt = p.inputAt;
  p.cmdText = '';
  setTimeout(() => { if (p.cmdStart) p.cmdText = readCmdText(p) || p.cmdText; }, 150);
  p.cmdStart = Date.now();
  p.atPrompt = false;
  if (isFocusedPane(p)) renderLastCmd(p);
}
function finishCmd(p, code) {
  const dur = Date.now() - p.cmdStart;
  if (!p.cmdText) p.cmdText = readCmdText(p);
  const c = code == null || code === '' ? null : Number(code);
  p.last = { code: Number.isFinite(c) ? c : null, dur, text: p.cmdText || '' };
  p.cmdStart = null;
  if (isFocusedPane(p)) renderLastCmd(p);
  maybeNotify(p);
}
const isFocusedPane = (p) => { const t = activeTab(); return t && p.tabId === t.id && focusedNode(t).id === p.node.id; };

function runPendingCmd(p) {
  const c = p.pendingCmd;
  if (!c || !p.alive) return;
  p.pendingCmd = null;
  nx.write(p.node.id, c + '\r');
}

function renderLastCmd(p) {
  let el = $('#stCmd');
  if (!el) {
    el = document.createElement('span');
    el.id = 'stCmd';
    $('#stShell').after(el);
  }
  if (!p) { el.textContent = ''; return; }
  if (p.cmdStart) {
    el.className = 'run';
    el.textContent = `⏵ ${fmtDur(Date.now() - p.cmdStart)}`;
    el.title = T('Läuft: ', 'Running: ') + (p.cmdText || '');
  } else if (p.last) {
    const c = p.last.code;
    el.className = c === null ? '' : c === 0 ? 'ok' : 'bad';
    el.textContent = `${c === null ? '•' : c === 0 ? '✓' : '✗ ' + c} ${fmtDur(p.last.dur)}`;
    el.title = T('Letzter Befehl: ', 'Last command: ') + p.last.text + (p.last.code != null ? ` · EXIT ${p.last.code}` : '');
  } else { el.textContent = ''; el.className = ''; el.title = ''; }
}
setInterval(() => { const t = activeTab(); if (!t) return; const p = panes.get(focusedNode(t).id); if (p && p.cmdStart) renderLastCmd(p); }, 1000);

function maybeNotify(p) {
  const I = state.input, L = p.last;
  if (!I.notify || !L || L.dur < (Number(I.notifySecs) || 10) * 1000) return;
  const inView = document.hasFocus() && !document.hidden && p.tabId === state.activeId;
  if (inView && !I.notifyAlways) return;
  const mark = L.code === null ? '•' : L.code === 0 ? '✓' : '✗';
  const tab = tabById(p.tabId);
  try {
    const n = new Notification(`${mark} ${T('Befehl fertig', 'Command finished')} · ${tab ? tab.name : ''}`, {
      body: `${L.text || '…'}\n${fmtDur(L.dur)}${L.code != null ? ' · EXIT ' + L.code : ''}`,
    });
    n.onclick = () => { nx.focusWindow(); focusPane(p.tabId, p.node.id); };
  } catch {}
  nx.attention();
  markActivity(p.tabId);
}

// jump between commands (prompt marks)
function jumpCommand(dir, p) {
  if (!p) return 'pass';
  const b = p.term.buffer.active;
  if (b.type === 'alternate') return 'pass';        // full-screen programs (vim, htop …) keep the key
  const lines = p.marks.filter((m) => !m.isDisposed && m.line >= 0).map((m) => m.line);
  if (!lines.length) { toast(T('NOCH KEINE BEFEHLE MARKIERT', 'NO COMMANDS MARKED YET')); return true; }
  const ref = p.jump != null && b.viewportY === p.jumpTop ? p.jump : b.baseY + b.cursorY;
  const target = dir < 0 ? [...lines].reverse().find((l) => l < ref) : lines.find((l) => l > ref);
  if (target == null) {
    if (dir > 0) { p.term.scrollToBottom(); p.jump = null; }
    return true;
  }
  p.term.scrollToLine(target);
  p.jump = target; p.jumpTop = p.term.buffer.active.viewportY;
  const off = target - (b.baseY + b.cursorY);
  const m = p.term.registerMarker(off);
  if (m) {
    const d = p.term.registerDecoration({ marker: m, width: p.term.cols });
    if (d) { d.onRender((el) => el.classList.add('mark-flash')); setTimeout(() => { d.dispose(); m.dispose(); }, 900); }
  }
  return true;
}

/* ====================== broadcast ====================== */
function toggleBroadcast(tab) {
  tab = tab || activeTab();
  if (!tab) return;
  tab.broadcast = !tab.broadcast;
  hosts.get(tab.id)?.classList.toggle('bcast', tab.broadcast);
  render();
  toast(tab.broadcast ? T('⇶ EINGABE GEHT AN ALLE PANES DIESER SESSION', '⇶ INPUT GOES TO ALL PANES OF THIS SESSION') : T('EINGABE NUR NOCH IM AKTIVEN PANE', 'INPUT TO THE ACTIVE PANE ONLY'));
}

/* ====================== tab menu, colors, rename, duplicate ====================== */
function renameActive() {
  const t = activeTab();
  if (!t) return;
  const el = $(`#tabs .tab[data-tab="${t.id}"] .t`) || $(`#sessList [data-tab="${t.id}"] .nm`);
  if (el && el.offsetParent) startRename(t.id, el);
  else renamePopup(t);   // tab bar and list hidden (focus mode): small floating field
}
function renamePopup(tab) {
  const box = document.createElement('div');
  box.className = 'modal';
  box.style.zIndex = 115;
  box.innerHTML = `<div class="pal"><input class="rename-pop" maxlength="40" spellcheck="false"></div>`;
  document.body.append(box);
  const inp = box.querySelector('input');
  inp.value = tab.name;
  inp.placeholder = T('NEUER NAME – ENTER ÜBERNIMMT, ESC BRICHT AB', 'NEW NAME – ENTER APPLIES, ESC CANCELS');
  let done = false;
  const finish = (ok) => {
    if (done) return; done = true;
    if (ok && inp.value.trim()) { tab.name = inp.value.trim().slice(0, 40); render(); saveSoon(); }
    box.remove();
    const t = activeTab(); if (t) panes.get(focusedNode(t).id)?.term.focus();
  };
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); });
  box.addEventListener('mousedown', (e) => { if (e.target === box) finish(false); });
  inp.focus(); inp.select();
}
function colorMenu(anchor, tab) {
  const items = [{ html: `<span class="pdot none"></span>${T('KEINE FARBE', 'NO COLOR')}`, sel: !tab.color, run: () => { tab.color = null; render(); saveSoon(); } }];
  for (const [c, de, en] of TAB_COLORS) items.push({ html: `<span class="pdot" style="background:${c}"></span>${T(de, en)}`, sel: tab.color === c, run: () => { tab.color = c; render(); saveSoon(); } });
  showMenu(anchor, items);
}
async function duplicateTab(tab) {
  const f = focusedNode(tab);
  await newTab(f.profile ? null : f.shellId, f.cwd, f.profile || null);
  const nt = activeTab();
  if (nt && tab.color) { nt.color = tab.color; render(); }
}
function tabMenu(e) {
  const el = e.target.closest('[data-tab]');
  if (!el) return;
  e.preventDefault();
  const tab = tabById(el.dataset.tab);
  if (!tab) return;
  const anchor = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) };
  const hint = (a) => (keyHint(a) ? `<span class="hint">${esc(keyHint(a))}</span>` : '');
  showMenu(anchor, [
    { html: T('UMBENENNEN', 'RENAME') + hint('renameTab'), run: () => { activateTab(tab.id); setTimeout(renameActive, 30); } },
    { html: T('FARBE …', 'COLOR …'), run: () => setTimeout(() => colorMenu(anchor, tab), 0) },
    { html: T('DUPLIZIEREN', 'DUPLICATE'), run: () => duplicateTab(tab) },
    paneNodes(tab.layout).length > 1 && { html: (tab.broadcast ? T('AN ALLE PANES: AUS', 'BROADCAST: OFF') : T('AN ALLE PANES TIPPEN', 'BROADCAST TO ALL PANES')) + hint('broadcast'), run: () => toggleBroadcast(tab) },
    { html: (tab.private ? T('PRIVAT: AUS', 'PRIVATE: OFF') : T('🔒 PRIVAT', '🔒 PRIVATE')), run: () => togglePrivate(tab) },
    { html: T('SESSION BEENDEN', 'TERMINATE SESSION'), run: () => closeTab(tab.id) },
  ].filter(Boolean));
}
for (const sel of ['#tabs', '#sessList']) $(sel).addEventListener('contextmenu', tabMenu);

/* ====================== recently closed sessions ====================== */
const MAX_CLOSED_BUF = 120000;
function rememberClosed(tab) {
  try {
    const layout = snapNode(tab.layout);
    const trim = (n) => { if (n.type === 'split') { trim(n.a); trim(n.b); } else if (n.buffer && n.buffer.length > MAX_CLOSED_BUF) n.buffer = '\x1b[0m' + n.buffer.slice(-MAX_CLOSED_BUF); };
    trim(layout);
    state.closedTabs.unshift({ name: tab.name, color: tab.color || null, closed: Date.now(), layout });
    state.closedTabs.length = Math.min(state.closedTabs.length, 10);
  } catch (e) { console.warn('remember closed', e); }
}
async function reopenTab(i = 0) {
  const c = state.closedTabs.splice(i, 1)[0];
  if (!c) { toast(T('KEINE GESCHLOSSENE SESSION ZUM WIEDERHERSTELLEN', 'NO CLOSED SESSION TO REOPEN')); return; }
  const fresh = (n) => (n.type === 'split' ? { ...n, a: fresh(n.a), b: fresh(n.b) }
    : { type: 'pane', id: uid(), shellId: n.shellId, profile: n.profile || null, cwd: n.cwd, noDim: n.noDim, buffer: n.buffer, importLabel: T('WIEDERGEÖFFNET', 'REOPENED') });
  const layout = fresh(c.layout);
  const tab = { id: uid(), name: c.name, color: c.color, created: Date.now(), focusPane: paneNodes(layout)[0].id, layout };
  await openTab(tab, true);
  render(); saveSoon();
}

/* ====================== command palette ====================== */
const PAL = { el: null, items: [], shown: [], sel: 0 };
(function buildPalette() {
  const el = document.createElement('div');
  el.id = 'palette';
  el.className = 'modal hidden';
  el.innerHTML = '<div class="pal"><input id="palQ" spellcheck="false"><div id="palList"></div></div>';
  document.body.append(el);
  PAL.el = el;
  const q = el.querySelector('#palQ');
  el.addEventListener('mousedown', (e) => { if (e.target === el) closePalette(); });
  q.addEventListener('input', () => { PAL.sel = 0; filterPalette(); });
  q.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); PAL.sel = Math.min(PAL.shown.length - 1, PAL.sel + 1); drawPalette(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); PAL.sel = Math.max(0, PAL.sel - 1); drawPalette(); }
    else if (e.key === 'Enter') { e.preventDefault(); runPalette(PAL.sel); }
  });
  el.querySelector('#palList').addEventListener('click', (e) => { const r = e.target.closest('[data-i]'); if (r) runPalette(+r.dataset.i); });
  onLang(() => { q.placeholder = T('BEFEHL, SESSION, THEME, PROFIL … SUCHEN', 'SEARCH COMMANDS, SESSIONS, THEMES, PROFILES …'); });
})();
function paletteItems() {
  const t = activeTab();
  const p = t && panes.get(focusedNode(t).id);
  const out = [];
  for (const [id, label] of ACTIONS()) if (id !== 'palette') out.push({ g: T('AKTION', 'ACTION'), label, key: keyHint(id), run: () => runAction(id, p, null) });
  state.tabs.forEach((x, i) => out.push({ g: 'SESSION', label: `${pad(i + 1)} ${x.name}`, run: () => activateTab(x.id) }));
  for (const s of shells) out.push({ g: T('NEU', 'NEW'), label: s.label, run: () => newTab(s.id) });
  for (const pr of state.profiles) out.push({ g: T('PROFIL', 'PROFILE'), label: pr.name, run: () => newTab(null, null, pr.id) });
  state.closedTabs.forEach((c, i) => out.push({ g: T('WIEDERÖFFNEN', 'REOPEN'), label: c.name, run: () => reopenTab(i) }));
  for (const [k, th] of Object.entries(allThemes())) out.push({ g: 'THEME', label: th.label, run: () => { applyTheme(k); saveSoon(); } });
  out.push({ g: T('EFFEKT', 'EFFECT'), label: T('KEINER', 'NONE'), run: () => { state.fx.id = null; applyLook(); saveSoon(); } });
  for (const [k, fx] of Object.entries(window.FX)) out.push({ g: T('EFFEKT', 'EFFECT'), label: fx.label, run: () => { state.fx.id = k; if (!state.fx.opacity) state.fx.opacity = 0.35; applyLook(); saveSoon(); } });
  for (const k of Object.keys(SECTIONS)) out.push({ g: T('EINSTELLUNGEN', 'SETTINGS'), label: sectionLabel(k), run: () => openSettings(k) });
  return out;
}
function score(q, s) {
  s = s.toLowerCase();
  if (!q) return 1;
  const i = s.indexOf(q);
  if (i >= 0) return 1000 - i * 2 - s.length * 0.1;
  let pos = -1, gaps = 0;
  for (const ch of q) { const n = s.indexOf(ch, pos + 1); if (n < 0) return 0; gaps += n - pos - 1; pos = n; }
  return 500 - gaps;
}
function filterPalette() {
  const q = $('#palQ').value.trim().toLowerCase();
  PAL.shown = PAL.items.map((it, i) => ({ it, i, s: Math.max(score(q, it.label), score(q, it.g + ' ' + it.label) - 50) }))
    .filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 60).map((x) => x.it);
  drawPalette();
}
function drawPalette() {
  $('#palList').innerHTML = PAL.shown.length
    ? PAL.shown.map((it, i) => `<div class="pal-row ${i === PAL.sel ? 'sel' : ''}" data-i="${i}"><span class="pal-g">${esc(it.g)}</span><span class="pal-l">${esc(it.label)}</span>${it.key ? `<span class="hint">${esc(it.key)}</span>` : ''}</div>`).join('')
    : `<div class="ed-note">${T('Nichts gefunden.', 'Nothing found.')}</div>`;
  const s = $('#palList .sel');
  if (s) s.scrollIntoView({ block: 'nearest' });
}
function openPalette() {
  hideMenu();
  PAL.items = paletteItems();
  PAL.sel = 0;
  PAL.el.classList.remove('hidden');
  const q = $('#palQ');
  q.value = '';
  filterPalette();
  q.focus();
}
function closePalette(keepFocus) {
  PAL.el.classList.add('hidden');
  if (!keepFocus) { const t = activeTab(); if (t) panes.get(focusedNode(t).id)?.term.focus(); }
}
function runPalette(i) {
  const it = PAL.shown[i];
  closePalette(true);
  if (it) { try { it.run(); } catch (e) { console.warn(e); } }
  setTimeout(() => { if (!document.querySelector('#settings:not(.hidden)') && document.querySelector('#modal.hidden')) { const t = activeTab(); if (t) panes.get(focusedNode(t).id)?.term.focus(); } }, 50);
}

/* ====================== global hotkey ====================== */
async function applyHotkey(showResult) {
  const r = await nx.hotkeySet({ ...state.input.hotkey });
  if (state.input.hotkey.enabled && r && !r.ok) toast(T(`${state.input.hotkey.combo} IST SCHON VON EINEM ANDEREN PROGRAMM BELEGT`, `${state.input.hotkey.combo} IS ALREADY USED BY ANOTHER PROGRAM`));
  else if (showResult && state.input.hotkey.enabled) toast(T(`GLOBALER HOTKEY AKTIV: ${state.input.hotkey.combo}`, `GLOBAL HOTKEY ACTIVE: ${state.input.hotkey.combo}`));
}
window.__hkRec = false;

/* ====================== file links (path:line:col → editor) ====================== */
const RE_LINE = /((?:[A-Za-z]:)?[\w.~\\/@+-]*[\w-]\.[A-Za-z][A-Za-z0-9]{0,7})(?::(\d+)(?::(\d+))?|\((\d+)(?:,\s?(\d+))?\))/g;
const RE_PATH = /((?:[A-Za-z]:[\\/]|\.{1,2}[\\/])?(?:[\w.@+-]+[\\/])+[\w.@+-]*\.[A-Za-z][A-Za-z0-9]{0,7})(?=$|[\s'"),:;\]])/g;
function fileLinks(p, y) {
  const line = p.term.buffer.active.getLine(y - 1);
  if (!line) return [];
  const text = line.translateToString(true);
  if (!text || text.length > 2000) return [];
  const out = [], taken = [];
  const add = (start, len, file, ln, col) => {
    if (taken.some(([a, b]) => start < b && start + len > a)) return;
    // part of a URL (https://host/a.js:1) or glued to a word
    const tail = text.slice(start, start + len + 3);
    if (tail.includes('://') || /\w:\/\/\S*$/.test(text.slice(0, start)) || /[A-Za-z0-9]/.test(text[start - 1] || '')) return;
    taken.push([start, start + len]);
    out.push({
      range: { start: { x: start + 1, y }, end: { x: start + len, y } },
      text: text.substr(start, len),
      decorations: { underline: true, pointerCursor: true },
      activate: (e) => {
        const m = state.input.linkClick;
        if (m === 'off' || (m === 'ctrl' && !e.ctrlKey)) return;
        openFileLink(p, file, ln, col);
      },
    });
  };
  for (const m of text.matchAll(RE_LINE)) add(m.index, m[0].length, m[1], m[2] || m[4], m[3] || m[5]);
  for (const m of text.matchAll(RE_PATH)) add(m.index, m[1].length, m[1], null, null);
  return out;
}
async function openFileLink(p, file, line, col) {
  const r = await nx.openFile({ file, line, col, cwd: p.node.cwd, editor: state.input.editor, template: state.input.editorTemplate });
  if (!r) return;
  if (r.error === 'notfound') toast(T('DATEI NICHT GEFUNDEN: ', 'FILE NOT FOUND: ') + file);
  else if (r.error === 'editor') toast(T('EDITOR NICHT GEFUNDEN: ', 'EDITOR NOT FOUND: ') + (r.exe || ''));
  else if (r.error) toast(String(r.error).slice(0, 80));
}

/* ====================== settings: PROFILES section ====================== */
SECTIONS.profiles = ['PROFILE', 'PROFILES'];
(function addTab() {
  const nav = document.querySelector('#settings .st-tabs');
  if (!nav || nav.querySelector('[data-st="profiles"]')) return;
  const b = document.createElement('button');
  b.dataset.st = 'profiles';
  nav.insertBefore(b, nav.querySelector('[data-st="input"]'));
})();
const PR = { edit: null };
const HAVE = {};   // installed programs for the templates
nx.which(['python', 'py', 'node', 'ssh']).then((r) => { HAVE.python = r.python ? 'python' : r.py ? 'py' : null; HAVE.node = !!r.node; HAVE.ssh = !!r.ssh; }).catch(() => {});
const PROFILE_TEMPLATES = () => [
  { name: 'SSH', base: shells.some((s) => s.id === 'pwsh') ? 'pwsh' : 'powershell', startCmd: 'ssh user@server', color: '#4d8bff' },
  ...(HAVE.python ? [{ name: 'Python', base: 'custom', exe: HAVE.python, args: '', color: '#ffd60a' }] : []),
  ...(HAVE.node ? [{ name: 'Node', base: 'custom', exe: 'node', args: '', color: '#3ddc84' }] : []),
  { name: T('PowerShell ohne Profil', 'PowerShell without profile'), base: shells.some((s) => s.id === 'pwsh') ? 'pwsh' : 'powershell', args: '-NoProfile', color: '#9d4dff' },
  ...(shells.some((s) => s.id === 'wsl') ? [{ name: 'WSL Ubuntu', base: 'wsl', args: '-d Ubuntu', color: '#ff9f1c' }] : []),
];
const baseLabel = (b) => (b === 'custom' ? T('EIGENES PROGRAMM', 'CUSTOM PROGRAM') : ((shells.find((s) => s.id === b) || {}).label || b));

function renderProfiles(body) {
  if (PR.edit) return renderProfileEdit(body);
  const list = state.profiles;
  body.innerHTML = `
    <div class="ed-note">${T('Profile sind gespeicherte Startvorlagen: eine Shell oder ein beliebiges Programm, mit Argumenten, Startordner, Umgebungsvariablen, Startbefehl und Farbe. Sie erscheinen im ▾-Menü neben NEUE SESSION und in der Befehlspalette.', 'Profiles are saved launch templates: a shell or any program, with arguments, start folder, environment variables, start command and color. They appear in the ▾ menu next to NEW SESSION and in the command palette.')}</div>
    <div class="st-actions"><button class="btn-primary" data-pnew="1">${T('+ NEUES PROFIL', '+ NEW PROFILE')}</button></div>
    <h4>${T('VORLAGEN', 'TEMPLATES')}</h4>
    <div class="st-actions">${PROFILE_TEMPLATES().map((t, i) => `<button class="btn-ghost" data-ptpl="${i}">+ ${esc(t.name.toUpperCase())}</button>`).join('')}</div>
    <h4>${T('DEINE PROFILE', 'YOUR PROFILES')} · ${list.length}</h4>
    <div class="pr-list">${list.length ? list.map((pr) => `
      <div class="pr-row" data-pid="${esc(pr.id)}">
        <span class="pdot" style="background:${esc(pr.color || 'transparent')}"></span>
        <div class="pr-main"><b>${esc(pr.name)}</b><span class="muted">${esc(baseLabel(pr.base))}${pr.base === 'custom' ? ' · ' + esc(pr.exe || '') : ''}${pr.args ? ' ' + esc(pr.args) : ''}${pr.startCmd ? ' · ⏵ ' + esc(pr.startCmd) : ''}</span></div>
        <button class="btn-ghost" data-pstart="${esc(pr.id)}">${T('STARTEN', 'START')}</button>
        <button class="btn-ghost" data-pedit="${esc(pr.id)}">${T('BEARB.', 'EDIT')}</button>
        <button class="btn-ghost danger" data-pdel="${esc(pr.id)}">${T('LÖSCHEN', 'DEL')}</button>
      </div>`).join('') : `<div class="ed-note">${T('Noch keine Profile. Starte mit einer Vorlage oben.', 'No profiles yet. Start with a template above.')}</div>`}</div>`;
  body.oninput = null;
  body.onclick = async (e) => {
    const t = e.target;
    if (t.dataset.pnew) { PR.edit = { id: null, name: T('Neues Profil', 'New profile'), base: shells[0] ? shells[0].id : 'custom', exe: '', args: '', cwd: '', env: '', startCmd: '', color: null }; return renderProfiles(body); }
    if (t.dataset.ptpl) { PR.edit = { id: null, exe: '', args: '', cwd: '', env: '', startCmd: '', color: null, ...PROFILE_TEMPLATES()[+t.dataset.ptpl] }; return renderProfiles(body); }
    if (t.dataset.pedit) { PR.edit = { ...state.profiles.find((x) => x.id === t.dataset.pedit) }; return renderProfiles(body); }
    if (t.dataset.pstart) { closeSettings(); newTab(null, null, t.dataset.pstart); return; }
    if (t.dataset.pdel) {
      const pr = state.profiles.find((x) => x.id === t.dataset.pdel);
      const ok = await confirmDialog({ title: T('PROFIL LÖSCHEN', 'DELETE PROFILE'), body: T(`Profil <b>${esc(pr.name)}</b> löschen? Laufende Sessions bleiben offen.`, `Delete profile <b>${esc(pr.name)}</b>? Running sessions stay open.`), ok: T('LÖSCHEN', 'DELETE') });
      if (!ok) return;
      state.profiles = state.profiles.filter((x) => x.id !== pr.id);
      saveSoon(); renderProfiles(body);
    }
  };
}
function renderProfileEdit(body) {
  const d = PR.edit;
  const custom = d.base === 'custom';
  body.innerHTML = `
    <div class="ed-row"><label>NAME</label><input id="pfName" maxlength="40" value="${esc(d.name)}"></div>
    <div class="ctl"><label>${T('BASIS', 'BASE')}</label>${select('pfBase', [...shells.map((s) => [s.id, s.label.toUpperCase()]), ['custom', T('EIGENES PROGRAMM (EXE)', 'CUSTOM PROGRAM (EXE)')]], d.base)}</div>
    <div class="ctl ${custom ? '' : 'hidden'}"><label>${T('PROGRAMM', 'PROGRAM')}</label><input id="pfExe" value="${esc(d.exe || '')}" placeholder="python · ssh · C:\\Tools\\app.exe" spellcheck="false"></div>
    <div class="ctl"><label>${T('ARGUMENTE', 'ARGUMENTS')}</label><input id="pfArgs" value="${esc(d.args || '')}" placeholder="${custom ? '-i' : '-NoProfile'}" spellcheck="false"></div>
    <div class="ctl"><label>${T('STARTORDNER', 'START FOLDER')}</label><input id="pfCwd" value="${esc(d.cwd || '')}" placeholder="%USERPROFILE%\\Projekte" spellcheck="false"></div>
    <div class="ctl"><label>${T('STARTBEFEHL', 'START COMMAND')}</label><input id="pfCmd" value="${esc(d.startCmd || '')}" placeholder="ssh user@server · npm run dev" spellcheck="false"></div>
    <div class="ctl top"><label>${T('UMGEBUNGSVARIABLEN', 'ENVIRONMENT')}</label><textarea id="pfEnv" rows="4" spellcheck="false" placeholder="NODE_ENV=development&#10;PATH=%PATH%;C:\\Tools">${esc(d.env || '')}</textarea></div>
    <div class="ctl"><label>${T('PRIVAT (KEIN INHALT, KEIN VERLAUF GESPEICHERT)', 'PRIVATE (NO CONTENT, NO HISTORY SAVED)')}</label><input type="checkbox" id="pfPriv" ${d.private ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('FARBE', 'COLOR')}</label><div class="pf-cols"><button class="pdot none ${!d.color ? 'sel' : ''}" data-pcol=""></button>${TAB_COLORS.map(([c]) => `<button class="pdot ${d.color === c ? 'sel' : ''}" data-pcol="${c}" style="background:${c}"></button>`).join('')}</div></div>
    <div class="ed-note">${T('ARGUMENTE gehen an die Shell bzw. das Programm (bei CMD nicht möglich – dafür STARTBEFEHL nutzen). STARTBEFEHL wird nach dem Start einmal eingetippt, z. B. eine SSH-Verbindung. Ordner und Variablen dürfen %VARIABLEN% enthalten. Eine Zeile pro Variable: NAME=WERT.', 'ARGUMENTS go to the shell or program (not possible for CMD – use START COMMAND instead). START COMMAND is typed once after start, e.g. an SSH connection. Folder and variables may contain %VARIABLES%. One variable per line: NAME=VALUE.')}</div>
    <div class="st-actions sticky">
      <button class="btn-primary" id="pfSave">${T('SPEICHERN', 'SAVE')}</button>
      <button class="btn-ghost" id="pfTry">${T('SPEICHERN &amp; STARTEN', 'SAVE &amp; START')}</button>
      <button class="btn-ghost" id="pfCancel">${T('ABBRECHEN', 'CANCEL')}</button>
    </div>`;
  const read = () => {
    d.name = $('#pfName').value.trim() || T('Profil', 'Profile');
    d.base = $('#pfBase').value; d.exe = $('#pfExe').value.trim(); d.args = $('#pfArgs').value.trim();
    d.cwd = $('#pfCwd').value.trim(); d.startCmd = $('#pfCmd').value.trim(); d.env = $('#pfEnv').value; d.private = $('#pfPriv').checked;
  };
  const store = () => {
    read();
    if (d.base === 'custom' && !d.exe) { toast(T('BITTE EIN PROGRAMM ANGEBEN', 'PLEASE ENTER A PROGRAM')); return null; }
    if (!d.id) { d.id = 'p-' + uid(); state.profiles.push({ ...d }); }
    else state.profiles = state.profiles.map((x) => (x.id === d.id ? { ...d } : x));
    saveSoon();
    return d.id;
  };
  body.oninput = (e) => { if (e.target.id === 'pfBase') { read(); renderProfileEdit(body); } };
  body.onclick = (e) => {
    const t = e.target;
    if (t.dataset.pcol != null) { read(); d.color = t.dataset.pcol || null; return renderProfileEdit(body); }
    if (t.id === 'pfSave') { if (store()) { PR.edit = null; toast(T('PROFIL GESPEICHERT', 'PROFILE SAVED')); renderProfiles(body); } }
    else if (t.id === 'pfTry') { const id = store(); if (id) { PR.edit = null; closeSettings(); newTab(null, null, id); } }
    else if (t.id === 'pfCancel') { PR.edit = null; renderProfiles(body); }
  };
}

/* ====================== settings: extra INPUT blocks (notifications, editor, global hotkey) ====================== */
let editorList = [];
nx.editors().then((l) => { editorList = l || []; }).catch(() => {});
function extraInputHtml() {
  const I = state.input, H = I.hotkey;
  return `
    <h4>${T('BEFEHLE &amp; BENACHRICHTIGUNG', 'COMMANDS &amp; NOTIFICATIONS')}</h4>
    <div class="ctl"><label>${T('MELDEN, WENN EIN LANGER BEFEHL FERTIG IST', 'NOTIFY WHEN A LONG COMMAND FINISHES')}</label><input type="checkbox" id="xNotify" ${I.notify ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('AB DAUER', 'FROM DURATION')}</label><input type="range" id="xSecs" min="3" max="300" step="1" value="${I.notifySecs}"><code id="xSecsV">${I.notifySecs}s</code></div>
    <div class="ctl"><label>${T('AUCH WENN DAS FENSTER IM FOKUS IST', 'ALSO WHEN THE WINDOW IS FOCUSED')}</label><input type="checkbox" id="xAlways" ${I.notifyAlways ? 'checked' : ''}></div>
    <div class="ed-note">${T('Die Statusleiste zeigt Laufzeit und Ergebnis des letzten Befehls (✓ / ✗ Exit-Code). Mit', 'The status bar shows duration and result of the last command (✓ / ✗ exit code). Use')} ${esc(keyHint('prevCommand') || '—')} / ${esc(keyHint('nextCommand') || '—')} ${T('springst du zwischen früheren Befehlen.', 'to jump between earlier commands.')}</div>
    <h4>${T('MITSCHNITT &amp; PRIVATSPHÄRE', 'RECORDING &amp; PRIVACY')}</h4>
    <div class="ctl"><label>${T('JEDE NEUE SESSION MITSCHNEIDEN', 'RECORD EVERY NEW SESSION')}</label><input type="checkbox" id="xRecAll" ${I.recAll ? 'checked' : ''}></div>
    <div class="st-actions"><button class="btn-ghost" id="xRecDir">${T('MITSCHNITT-ORDNER ÖFFNEN', 'OPEN RECORDINGS FOLDER')}</button></div>
    <div class="ed-note">${T('Ein Mitschnitt schreibt alles, was in einem Pane erscheint (inkl. getippter Befehle), als Text mit Zeitstempel pro Zeile in eine Datei – z. B. als Nachweis für Pentest-Berichte. Ein/aus pro Pane:', 'A recording writes everything that appears in a pane (including typed commands) as text with a timestamp per line to a file – e.g. as evidence for pentest reports. On/off per pane:')} ${esc(keyHint('record') || '—')} ${T('oder Rechtsklick-Menü.', 'or right-click menu.')} ${T('<b>Private Sessions</b>', '<b>Private sessions</b>')} (${esc(keyHint('newPrivate') || '—')}, ${T('Tab-Menü', 'tab menu')}) ${T('speichern keinen Inhalt, archivieren nichts, landen nicht in „Wiederöffnen“ und die Shell schreibt keinen Befehlsverlauf.', 'save no content, archive nothing, are not kept for "reopen" and the shell writes no command history.')}</div>
    <h4>${T('DATEIEN ÖFFNEN (DATEI:ZEILE)', 'OPEN FILES (FILE:LINE)')}</h4>
    <div class="ctl"><label>${T('ÖFFNEN MIT', 'OPEN WITH')}</label>${select('xEditor', [['auto', T('AUTOMATISCH', 'AUTOMATIC') + (editorList[0] ? ` (${editorList[0].label.toUpperCase()})` : ` (${T('WINDOWS-STANDARD', 'WINDOWS DEFAULT')})`)], ...editorList.map((e) => [e.id, e.label.toUpperCase()]), ['default', T('WINDOWS-STANDARDPROGRAMM', 'WINDOWS DEFAULT APP')], ['custom', T('EIGENER BEFEHL …', 'CUSTOM COMMAND …')]], I.editor)}</div>
    <div class="ctl ${I.editor === 'custom' ? '' : 'hidden'}" id="xTplRow"><label>${T('BEFEHL', 'COMMAND')}</label><input id="xTpl" value="${esc(I.editorTemplate)}" placeholder="&quot;C:\\Program Files\\Sublime Text\\subl.exe&quot; {file}:{line}:{col}" spellcheck="false"></div>
    <div class="ed-note">${T('Pfade wie <code>src\\app.js:42:7</code>, <code>./main.py:10</code> oder <code>Program.cs(12,5)</code> im Terminal werden zu Links (Klick wie bei LINKS ÖFFNEN). Platzhalter: {file} {line} {col}.', 'Paths like <code>src\\app.js:42:7</code>, <code>./main.py:10</code> or <code>Program.cs(12,5)</code> in the terminal become links (click as set in OPEN LINKS). Placeholders: {file} {line} {col}.')}</div>
    <h4>${T('GLOBALER HOTKEY', 'GLOBAL HOTKEY')}</h4>
    <div class="ctl"><label>${T('AKTIV (AUCH WENN EV-TERMINAL NICHT IM FOKUS IST)', 'ACTIVE (EVEN WHEN EV-TERMINAL IS NOT FOCUSED)')}</label><input type="checkbox" id="xHk" ${H.enabled ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('TASTENKOMBINATION', 'KEY COMBINATION')}</label><div class="kb-keys"><span class="kb-chip">${esc(H.combo || '—')}</span><button class="kb-add" id="xHkRec">${T('ÄNDERN', 'CHANGE')}</button></div></div>
    <div class="ctl"><label>${T('VERHALTEN', 'BEHAVIOR')}</label>${select('xHkMode', [['toggle', T('FENSTER EIN- / AUSBLENDEN', 'SHOW / HIDE WINDOW')], ['quake', T('QUAKE – GLEITET VON OBEN HEREIN', 'QUAKE – SLIDES IN FROM THE TOP')]], H.mode)}</div>
    <div class="ctl ${H.mode === 'quake' ? '' : 'hidden'}"><label>${T('HÖHE (QUAKE)', 'HEIGHT (QUAKE)')}</label><input type="range" id="xHkH" min="25" max="100" step="5" value="${H.height}"><code id="xHkHV">${H.height}%</code></div>
    <div class="ctl ${H.mode === 'quake' ? '' : 'hidden'}"><label>${T('AUSBLENDEN, WENN WOANDERS GEKLICKT WIRD', 'HIDE WHEN CLICKING ELSEWHERE')}</label><input type="checkbox" id="xHkBlur" ${H.hideOnBlur ? 'checked' : ''}></div>`;
}
function extraInputChange(t, body) {
  const I = state.input, H = I.hotkey;
  switch (t.id) {
    case 'xRecAll': I.recAll = t.checked; return true;
    case 'xNotify': I.notify = t.checked; if (t.checked && window.Notification && Notification.permission === 'default') Notification.requestPermission(); return true;
    case 'xSecs': I.notifySecs = +t.value; $('#xSecsV').textContent = t.value + 's'; return true;
    case 'xAlways': I.notifyAlways = t.checked; return true;
    case 'xEditor': I.editor = t.value; $('#xTplRow').classList.toggle('hidden', t.value !== 'custom'); return true;
    case 'xTpl': I.editorTemplate = t.value; return true;
    case 'xHk': H.enabled = t.checked; applyHotkey(true); return true;
    case 'xHkMode': H.mode = t.value; applyHotkey(); setTimeout(() => body && openSettings('input'), 0); return true;
    case 'xHkH': H.height = +t.value; $('#xHkHV').textContent = t.value + '%'; applyHotkey(); return true;
    case 'xHkBlur': H.hideOnBlur = t.checked; applyHotkey(); return true;
    default: return false;
  }
}
function extraInputClick(e, body) {
  if (e.target.id === 'xRecDir') { nx.recDir(); return true; }
  if (e.target.id !== 'xHkRec') return false;
  const btn = e.target;
  btn.classList.add('rec');
  btn.textContent = T('TASTEN DRÜCKEN …', 'PRESS KEYS …');
  window.__hkRec = true;
  const onKey = (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (ev.key === 'Escape' && !ev.ctrlKey && !ev.altKey) return done();
    const c = comboOf(ev);
    if (!c) return;
    if (!/^(Ctrl|Alt)\+/.test(c) && !/^(Ctrl\+|Alt\+|Shift\+)*F\d{1,2}$/.test(c)) { toast(T('BITTE MIT CTRL ODER ALT', 'PLEASE USE CTRL OR ALT')); return; }
    state.input.hotkey.combo = c;
    applyHotkey(true); saveSoon();
    done();
  };
  const done = () => { window.removeEventListener('keydown', onKey, true); window.__hkRec = false; openSettings('input'); };
  window.addEventListener('keydown', onKey, true);
  return true;
}

/* ====================== session recording ====================== */
const tabRec = (t) => paneNodes(t.layout).some((n) => panes.get(n.id)?.rec);
async function startRec(p, quiet) {
  if (!p || p.rec) return;
  const tab = tabById(p.tabId);
  const r = await nx.recStart(p.node.id, tab ? tab.name : 'session');
  if (r && r.ok) { p.rec = true; p.node.rec = true; if (!quiet) toast(T('● MITSCHNITT LÄUFT – ', '● RECORDING – ') + r.file.split(/[\\/]/).pop()); }
  else if (r && r.error) toast(T('MITSCHNITT FEHLGESCHLAGEN: ', 'RECORDING FAILED: ') + r.error);
  render(); saveSoon();
}
async function stopRec(p) {
  if (!p || !p.rec) return;
  await nx.recStop(p.node.id);
  p.rec = false; p.node.rec = false;
  toast(T('MITSCHNITT GESTOPPT', 'RECORDING STOPPED'));
  render(); saveSoon();
}
const toggleRec = (p) => (p && p.rec ? stopRec(p) : startRec(p));

/* ====================== private sessions ====================== */
function togglePrivate(tab) {
  tab = tab || activeTab();
  if (!tab) return;
  tab.private = !tab.private;
  render(); saveSoon();
  toast(tab.private
    ? T('🔒 PRIVAT: INHALT WIRD NICHT GESPEICHERT ODER ARCHIVIERT (BEFEHLSVERLAUF AB DEM NÄCHSTEN SHELL-START)', '🔒 PRIVATE: CONTENT IS NOT SAVED OR ARCHIVED (COMMAND HISTORY FROM THE NEXT SHELL START)')
    : T('PRIVAT AUS – INHALT WIRD WIEDER GESPEICHERT', 'PRIVATE OFF – CONTENT IS SAVED AGAIN'));
}

/* ====================== update check ====================== */
async function checkUpdate(manual) {
  const I = state.input;
  if (!manual && (I.updateCheck === false || Date.now() - (I.lastUpdateCheck || 0) < 20 * 3600 * 1000)) return null;
  const r = await nx.updateCheck();
  I.lastUpdateCheck = Date.now(); saveSoon();
  const b = $('#updBtn');
  if (r && r.newer) {
    b.textContent = '⬆ v' + r.latest;
    b.title = T(`Neue Version ${r.latest} verfügbar (installiert: ${r.current}) – klicken öffnet die Download-Seite`, `New version ${r.latest} available (installed: ${r.current}) – click to open the download page`);
    b.onclick = () => nx.openExternal(r.url);
    b.classList.remove('hidden');
  }
  if (manual) toast(r && r.error ? T('UPDATE-PRÜFUNG FEHLGESCHLAGEN (OFFLINE?)', 'UPDATE CHECK FAILED (OFFLINE?)') : r.newer ? T(`NEUE VERSION ${r.latest} VERFÜGBAR`, `NEW VERSION ${r.latest} AVAILABLE`) : T(`AKTUELL (v${r.current})`, `UP TO DATE (v${r.current})`));
  return r;
}

/* ====================== settings: SYSTEM block (DISPLAY section) ====================== */
const SYS = { explorer: null, admin: null };
nx.explorerGet().then((v) => { SYS.explorer = v; }).catch(() => {});
nx.isAdmin().then((v) => { SYS.admin = v; }).catch(() => {});
const SETTINGS_KEYS = ['theme', 'fontSize', 'customThemes', 'look', 'fx', 'syntax', 'input', 'profiles', 'lang', 'defaultShell', 'sidebarWidth'];
function systemHtml() {
  return `
    <h4>SYSTEM</h4>
    <div class="ctl"><label>${T('„IN EV-TERMINAL ÖFFNEN“ IM EXPLORER-RECHTSKLICK', '"OPEN IN EV-TERMINAL" IN THE EXPLORER RIGHT-CLICK')}</label><input type="checkbox" id="sysExp" ${SYS.explorer ? 'checked' : ''}></div>
    <div class="ctl"><label>${T('NACH UPDATES SUCHEN (1× TÄGLICH)', 'CHECK FOR UPDATES (ONCE A DAY)')}</label><input type="checkbox" id="sysUpd" ${state.input.updateCheck !== false ? 'checked' : ''}></div>
    <div class="st-actions">
      ${SYS.admin ? `<span class="sys-admin">${T('● LÄUFT ALS ADMINISTRATOR', '● RUNNING AS ADMINISTRATOR')}</span>` : `<button class="btn-ghost" id="sysAdmin">${T('ALS ADMINISTRATOR NEU STARTEN', 'RESTART AS ADMINISTRATOR')}</button>`}
      <button class="btn-ghost" id="sysUpdNow">${T('JETZT AUF UPDATES PRÜFEN', 'CHECK FOR UPDATES NOW')}</button>
      <button class="btn-ghost" id="sysExport">${T('EINSTELLUNGEN EXPORTIEREN', 'EXPORT SETTINGS')}</button>
      <button class="btn-ghost" id="sysImport">${T('EINSTELLUNGEN IMPORTIEREN', 'IMPORT SETTINGS')}</button>
    </div>
    <div class="ed-note">${T('Windows erlaubt nur Windows Terminal als „Standard-Terminal“. Stattdessen öffnet der Explorer-Eintrag jeden Ordner direkt in EV-TERMINAL. Admin-Rechte gelten immer für das ganze Fenster: Nach dem Neustart als Administrator kommen alle Sessions zurück, laufen aber mit vollen Rechten. Export/Import enthält Themes, Aussehen, Tasten, Profile und alle Einstellungen – keine Sessions oder Inhalte.', 'Windows only allows Windows Terminal as the "default terminal". Instead, the Explorer entry opens any folder directly in EV-TERMINAL. Admin rights always apply to the whole window: after restarting as administrator all sessions come back, but run with full rights. Export/import contains themes, look, keys, profiles and all settings – no sessions or content.')}</div>`;
}
async function systemClick(e, body) {
  const id = e.target.id;
  if (id === 'sysAdmin') {
    const ok = await confirmDialog({ title: T('ALS ADMINISTRATOR NEU STARTEN', 'RESTART AS ADMINISTRATOR'), body: T('EV-TERMINAL speichert alles, startet mit Administratorrechten neu und stellt alle Sessions wieder her. Laufende Programme werden beendet.<div class="sub">Windows fragt gleich nach der Bestätigung (UAC).</div>', 'EV-TERMINAL saves everything, restarts with administrator rights and restores all sessions. Running programs are ended.<div class="sub">Windows will ask for confirmation (UAC).</div>'), ok: T('NEU STARTEN', 'RESTART') });
    if (!ok) return true;
    for (const p of panes.values()) p.dirty = true;
    await save();
    const r = await nx.restartAdmin();
    if (r && r.ok) nx.closeConfirmed();
    else toast(T('ABGEBROCHEN', 'CANCELLED'));
    return true;
  }
  if (id === 'sysUpdNow') { checkUpdate(true); return true; }
  if (id === 'sysExport') {
    const f = await nx.settingsExport(exportData());
    if (f) toast(T('EXPORTIERT: ', 'EXPORTED: ') + f.split(/[\\/]/).pop());
    return true;
  }
  if (id === 'sysImport') {
    const d = await nx.settingsImport();
    if (!d) return true;
    if (d.error || !d.terminalSettings) { toast(T('KEINE GÜLTIGE EV-TERMINAL-EINSTELLUNGSDATEI', 'NOT A VALID EV-TERMINAL SETTINGS FILE')); return true; }
    const ok = await confirmDialog({ title: T('EINSTELLUNGEN IMPORTIEREN', 'IMPORT SETTINGS'), body: T('Alle aktuellen Einstellungen durch die aus der Datei ersetzen? Sessions bleiben unverändert.', 'Replace all current settings with the ones from the file? Sessions stay as they are.'), ok: T('IMPORTIEREN', 'IMPORT') });
    if (!ok) return true;
    importData(d);
    toast(T('EINSTELLUNGEN IMPORTIERT', 'SETTINGS IMPORTED'));
    openSettings('display');
    return true;
  }
  return false;
}
function exportData() {
  const data = { terminalSettings: 1, version: document.querySelector('.brand .ver').textContent };
  for (const k of SETTINGS_KEYS) data[k] = state[k];
  return JSON.parse(JSON.stringify(data));
}
function importData(d) {
  {
    const di = inputDefaults();
    if (d.input) state.input = { ...di, ...d.input, keys: { ...di.keys, ...(d.input.keys || {}) }, hotkey: { ...di.hotkey, ...(d.input.hotkey || {}) }, autosave: { ...di.autosave, ...(d.input.autosave || {}) } };
    if (d.look) state.look = { ...state.look, ...d.look };
    if (d.fx) state.fx = { ...state.fx, ...d.fx };
    if (d.syntax) state.syntax = { ...state.syntax, ...d.syntax };
    if (d.customThemes) for (const [k, t] of Object.entries(d.customThemes)) state.customThemes[k] = normalizeTheme(t);
    if (Array.isArray(d.profiles)) state.profiles = d.profiles;
    for (const k of ['fontSize', 'defaultShell', 'sidebarWidth']) if (d[k] != null) state[k] = d[k];
    document.documentElement.style.setProperty('--sbw', state.sidebarWidth + 'px');
    setFontSize(state.fontSize);
    applyTheme(d.theme || state.theme);
    restartAutosave(); applyHotkey();
    if (d.lang) setLang(d.lang);
    saveSoon();
  }
}
async function systemChange(t) {
  if (t.id === 'sysExp') {
    const ok = await nx.explorerSet(t.checked, T('In EV-TERMINAL öffnen', 'Open in EV-TERMINAL'));
    SYS.explorer = t.checked && ok;
    toast(ok ? (t.checked ? T('EXPLORER-EINTRAG HINZUGEFÜGT', 'EXPLORER ENTRY ADDED') : T('EXPLORER-EINTRAG ENTFERNT', 'EXPLORER ENTRY REMOVED')) : T('KONNTE DEN EINTRAG NICHT SETZEN', 'COULD NOT SET THE ENTRY'));
    return true;
  }
  if (t.id === 'sysUpd') { state.input.updateCheck = t.checked; saveSoon(); return true; }
  return false;
}

/* ====================== boot ====================== */
function featuresBoot() {
  applyHotkey();
  for (const t of state.tabs) if (t.broadcast) hosts.get(t.id)?.classList.add('bcast');
}
