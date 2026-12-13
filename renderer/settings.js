'use strict';
/* global SYNTAX_TOKENS, PROMPT_PARTS, SYNTAX_PRESETS, refHex, pushSyntax, stackOf, loadImportedFonts, state, THEMES, THEME_HELPERS, WALL_PRESETS, allThemes, currentTheme, applyTheme, applyLook,
          saveSoon, confirmDialog, fxActive, fxApply, renderInput, renderHelp, stopRecord, BAR_LIMITS, keyHint, setFocusMode, nx, esc, uid, focusActive, setFontSize, modalOpen, $ */

/* ====================== theme sanitizing (custom + imported) ====================== */
const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
function normalizeTheme(src) {
  const base = THEMES.cyberpunk;
  const o = src && typeof src === 'object' ? src : {};
  const col = (v, fb) => (typeof v === 'string' && COLOR_RE.test(v.trim()) ? v.trim() : fb);
  const ui = {}, term = {};
  for (const k of THEME_HELPERS.UI_KEYS) ui[k] = col(o.ui && o.ui[k], base.ui[k]);
  ui.glow = o.ui && o.ui.glow && o.ui.glow !== 'none' ? `0 0 12px ${THEME_HELPERS.hexA(ui.accent, 0.35)}` : 'none';
  ui.scan = o.ui && o.ui.scan ? 1 : 0;
  const tk = ['background', 'foreground', 'cursor', 'cursorAccent', 'selectionBackground', ...THEME_HELPERS.ANSI_KEYS];
  for (const k of tk) term[k] = col(o.term && o.term[k], base.term[k]);
  return { label: String(o.label || 'CUSTOM').replace(/[<>]/g, '').slice(0, 24), custom: true, ui, term };
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const hex6 = (c) => {
  const h = String(c).replace('#', '');
  return '#' + (h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6));
};

/* ====================== drawer ====================== */
const S = { open: false, section: 'themes', draft: null, draftKey: null };
const SECTIONS = { themes: 'THEMES', editor: 'EDITOR', syntax: 'SYNTAX', fx: 'FX', wallpaper: 'WALLPAPER', display: 'DISPLAY' };

(function buildSettings() {
  const el = document.createElement('aside');
  el.id = 'settings';
  el.className = 'hidden';
  el.innerHTML = `
    <div class="st-head"><span class="label">SYSTEM CONFIG</span><button class="btn-ghost st-close">CLOSE [ESC]</button></div>
    <nav class="st-tabs">${Object.entries(SECTIONS).map(([k, v]) => `<button data-st="${k}">${v}</button>`).join('')}</nav>
    <div class="st-body"></div>`;
  document.body.append(el);
  el.querySelector('.st-close').onclick = closeSettings;
  el.querySelector('.st-tabs').onclick = (e) => { const b = e.target.closest('[data-st]'); if (b) showSection(b.dataset.st); };
  document.addEventListener('keydown', (e) => {
    if (S.open && e.key === 'Escape' && !document.querySelector('#modal:not(.hidden)')) { e.preventDefault(); closeSettings(); }
  });
  $('#cfgBtn').onclick = () => (S.open ? closeSettings() : openSettings('themes'));
  const t = document.createElement('div');
  t.id = 'toast';
  t.className = 'hidden';
  document.body.append(t);
})();

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast.tm);
  toast.tm = setTimeout(() => t.classList.add('hidden'), 1800);
}

function openSettings(section) {
  S.open = true;
  $('#settings').classList.remove('hidden');
  showSection(section || S.section);
}
function closeSettings() {
  if (typeof stopRecord === 'function') stopRecord();
  if (S.draft) { S.draft = null; applyLook(); }
  S.open = false;
  $('#settings').classList.add('hidden');
  focusActive();
}
function showSection(name) {
  if (name !== 'editor' && S.draft) { S.draft = null; S.draftKey = null; applyLook(); }
  S.section = name;
  document.querySelectorAll('#settings [data-st]').forEach((b) => b.classList.toggle('active', b.dataset.st === name));
  const body = $('#settings .st-body');
  body.scrollTop = 0;
  if (typeof stopRecord === 'function') stopRecord();
  ({ themes: renderThemes, editor: renderEditor, syntax: renderSyntax, fx: renderFx, input: renderInput, wallpaper: renderWall, display: renderDisplay, help: renderHelp })[name](body);
}

/* ====================== THEMES ====================== */
function themeCard(k, t) {
  const m = t.term;
  return `<div class="th-card ${k === state.theme ? 'sel' : ''}" data-key="${esc(k)}" style="background:${m.background};border-color:${t.ui.border}">
    <div class="th-bar" style="background:${t.ui.panel}"><i style="background:${t.ui.accent}"></i><i style="background:${t.ui.accent2}"></i></div>
    <div class="th-code" style="color:${m.foreground}"><span style="color:${m.green}">~/nx</span> <span style="color:${t.ui.accent}">❯</span> ls <span style="color:${m.blue}">src</span> <span style="color:${m.yellow}">*.js</span></div>
    <div class="th-ansi">${THEME_HELPERS.ANSI_KEYS.slice(0, 8).map((a) => `<i style="background:${m[a]}"></i>`).join('')}</div>
    <div class="th-name" style="color:${t.ui.text};background:${t.ui.panel}">${esc(t.label)}${t.custom ? '<span class="tag">CUSTOM</span>' : ''}</div>
    ${t.custom ? `<div class="th-ops"><button data-edit="${esc(k)}">EDIT</button><button data-del="${esc(k)}">DEL</button></div>` : ''}
  </div>`;
}

function renderThemes(body) {
  const all = allThemes();
  const custom = Object.entries(all).filter(([, t]) => t.custom);
  const builtin = Object.entries(all).filter(([, t]) => !t.custom);
  body.innerHTML = `
    <div class="st-actions">
      <button class="btn-primary" data-act="new">+ NEW THEME FROM CURRENT</button>
      <button class="btn-ghost" data-act="import">IMPORT JSON (CLIPBOARD)</button>
    </div>
    ${custom.length ? `<h4>CUSTOM · ${custom.length}</h4><div class="th-grid">${custom.map(([k, t]) => themeCard(k, t)).join('')}</div>` : ''}
    <h4>BUILT-IN · ${builtin.length}</h4>
    <div class="th-grid">${builtin.map(([k, t]) => themeCard(k, t)).join('')}</div>`;
  body.onclick = async (e) => {
    const act = e.target.closest('[data-act]');
    if (act && act.dataset.act === 'new') return startEdit(state.theme, true);
    if (act && act.dataset.act === 'import') return importTheme();
    const ed = e.target.closest('[data-edit]');
    if (ed) return startEdit(ed.dataset.edit, false);
    const del = e.target.closest('[data-del]');
    if (del) {
      const k = del.dataset.del, t = state.customThemes[k];
      const ok = await confirmDialog({ title: 'DELETE THEME', body: `Eigenes Theme <b>${esc(t.label)}</b> löschen?`, ok: 'DELETE' });
      if (!ok) return;
      delete state.customThemes[k];
      if (state.theme === k) applyTheme('cyberpunk');
      saveSoon();
      return renderThemes(body);
    }
    const card = e.target.closest('.th-card');
    if (card) {
      applyTheme(card.dataset.key);
      saveSoon();
      body.querySelectorAll('.th-card').forEach((c) => c.classList.toggle('sel', c === card));
    }
  };
}

async function importTheme() {
  try {
    const raw = await nx.clipRead();
    const t = normalizeTheme(JSON.parse(raw));
    const k = 'custom-' + uid();
    state.customThemes[k] = t;
    applyTheme(k);
    saveSoon();
    toast(`IMPORTED · ${t.label}`);
    showSection('themes');
  } catch {
    toast('CLIPBOARD ENTHÄLT KEIN GÜLTIGES THEME-JSON');
  }
}

/* ====================== EDITOR ====================== */
function startEdit(key, asNew) {
  const base = allThemes()[key] || currentTheme();
  S.draft = clone(base);
  S.draftKey = base.custom && !asNew ? key : null;
  if (!S.draftKey) S.draft.label = (base.label + ' MOD').slice(0, 24);
  S.section = 'editor';
  openSettings('editor');
}

const UI_LABELS = { bg: 'BACKGROUND', panel: 'PANEL', panel2: 'PANEL HOVER', border: 'BORDER', text: 'TEXT', muted: 'MUTED', accent: 'ACCENT', accent2: 'ACCENT 2', danger: 'DANGER', ok: 'OK / SHELL AKTIV' };
const TERM_LABELS = { background: 'BACKGROUND', foreground: 'FOREGROUND', cursor: 'CURSOR', selectionBackground: 'SELECTION' };

function field(path, label, value) {
  return `<label class="cf"><input type="color" data-path="${path}" value="${hex6(value)}"><span>${label}</span><code>${hex6(value)}</code></label>`;
}

function renderEditor(body) {
  if (!S.draft) {
    const cur = currentTheme();
    S.draft = clone(cur);
    S.draftKey = cur.custom ? state.theme : null;
    if (!S.draftKey) S.draft.label = (cur.label + ' MOD').slice(0, 24);
  }
  const d = S.draft;
  applyLook(d);
  body.innerHTML = `
    <div class="ed-row"><label>NAME</label><input id="edName" maxlength="24" value="${esc(d.label)}"></div>
    <div class="ed-note">${S.draftKey ? 'Du bearbeitest ein eigenes Theme. Änderungen sind live sichtbar.' : 'Built-in Themes bleiben unverändert – SAVE legt ein neues eigenes Theme an. Änderungen sind live sichtbar.'}</div>
    <h4>INTERFACE</h4>
    <div class="ed-grid">${THEME_HELPERS.UI_KEYS.map((k) => field('ui.' + k, UI_LABELS[k], d.ui[k])).join('')}</div>
    <h4>TERMINAL</h4>
    <div class="ed-grid">${Object.entries(TERM_LABELS).map(([k, l]) => field('term.' + k, l, d.term[k])).join('')}</div>
    <h4>ANSI COLORS</h4>
    <div class="ed-grid ansi">${THEME_HELPERS.ANSI_KEYS.map((k) => field('term.' + k, k.replace('bright', 'BR ').toUpperCase(), d.term[k])).join('')}</div>
    <h4>EFFECTS</h4>
    <div class="ed-checks">
      <label><input type="checkbox" id="edGlow" ${d.ui.glow && d.ui.glow !== 'none' ? 'checked' : ''}> NEON GLOW</label>
      <label><input type="checkbox" id="edScan" ${d.ui.scan ? 'checked' : ''}> SCANLINES</label>
    </div>
    <div class="st-actions sticky">
      <button class="btn-primary" id="edSave">SAVE</button>
      ${S.draftKey ? '<button class="btn-ghost" id="edSaveNew">SAVE AS NEW</button>' : ''}
      <button class="btn-ghost" id="edCopy">COPY JSON</button>
      <button class="btn-ghost" id="edCancel">DISCARD</button>
    </div>`;

  body.oninput = (e) => {
    const inp = e.target;
    if (inp.id === 'edName') { d.label = inp.value; return; }
    if (inp.id === 'edGlow') { d.ui.glow = inp.checked ? 'on' : 'none'; applyLook(d); return; }
    if (inp.id === 'edScan') { d.ui.scan = inp.checked ? 1 : 0; applyLook(d); return; }
    const path = inp.dataset.path;
    if (!path) return;
    const [grp, key] = path.split('.');
    d[grp][key] = key === 'selectionBackground' ? inp.value + '55' : inp.value;
    if (grp === 'ui' && key === 'bg' && hex6(d.term.background) === hex6(inp.dataset.prev || '')) d.term.background = inp.value;
    inp.dataset.prev = inp.value;
    inp.parentElement.querySelector('code').textContent = inp.value;
    applyLook(d);
  };
  body.querySelectorAll('input[type=color]').forEach((i) => { i.dataset.prev = i.value; });
  body.onclick = (e) => {
    const id = e.target.id;
    if (id === 'edSave' || id === 'edSaveNew') {
      const key = id === 'edSave' && S.draftKey ? S.draftKey : 'custom-' + uid();
      const t = normalizeTheme({ ...d, label: d.label || 'CUSTOM' });
      state.customThemes[key] = t;
      S.draft = null;
      S.draftKey = null;
      applyTheme(key);
      saveSoon();
      toast(`SAVED · ${t.label}`);
      showSection('themes');
    } else if (id === 'edCopy') {
      const t = normalizeTheme(d);
      delete t.custom;
      nx.clipWrite(JSON.stringify(t, null, 2));
      toast('THEME-JSON KOPIERT');
    } else if (id === 'edCancel') {
      S.draft = null;
      S.draftKey = null;
      applyLook();
      showSection('themes');
    }
  };
  body.onchange = null;
}

/* ====================== WALLPAPER ====================== */
async function renderWall(body) {
  const L = state.look, cur = L.wallpaper;
  const ui = currentTheme().ui;
  const images = await nx.wallList();
  const isSel = (w) => (!cur && !w) || (cur && w && cur.kind === w.kind && (cur.id === w.id && cur.name === w.name));
  body.innerHTML = `
    <div class="st-actions"><button class="btn-primary" id="wlAdd">+ BILD WÄHLEN …</button></div>
    <h4>WALLPAPER</h4>
    <div class="wl-grid">
      <div class="wl-card ${isSel(null) ? 'sel' : ''}" data-none="1" style="background:${ui.bg}"><span>NONE</span></div>
      ${Object.entries(WALL_PRESETS).map(([id, p]) => `<div class="wl-card ${isSel({ kind: 'preset', id }) ? 'sel' : ''}" data-preset="${id}" style="background:${p.css(ui)}"><span>${p.label}</span></div>`).join('')}
      ${images.map((n) => `<div class="wl-card ${isSel({ kind: 'image', name: n }) ? 'sel' : ''}" data-img="${esc(n)}" style="background:url('nxwall://${encodeURIComponent(n)}') center / cover no-repeat, ${ui.bg}"><span>IMAGE</span><button class="wl-del" data-delimg="${esc(n)}" title="Bild löschen">DEL</button></div>`).join('')}
    </div>
    <h4>ANPASSEN</h4>
    <div class="ctl"><label>ABDUNKELN</label><input type="range" id="wlTint" min="0" max="95" value="${Math.round(L.wallTint * 100)}"><code id="wlTintV">${Math.round(L.wallTint * 100)}%</code></div>
    <div class="ctl"><label>UNSCHÄRFE</label><input type="range" id="wlBlur" min="0" max="24" value="${L.wallBlur}"><code id="wlBlurV">${L.wallBlur}px</code></div>
    <div class="ctl"><label>DARSTELLUNG</label>${select('wlFit', [['cover', 'FÜLLEN'], ['contain', 'EINPASSEN'], ['tile', 'KACHELN'], ['center', 'ZENTRIERT']], L.wallFit)}</div>
    <div class="ctl"><label>BEREICH</label>${select('wlScope', [['terminal', 'NUR TERMINAL'], ['window', 'GANZES FENSTER']], L.wallScope)}</div>
    <div class="ed-note">Bilder werden nach <code>%APPDATA%\\Terminal\\wallpapers</code> kopiert. Presets nutzen die Farben des aktiven Themes.</div>`;

  const set = (wp) => { L.wallpaper = wp; applyLook(); saveSoon(); renderWall(body); };
  body.onclick = async (e) => {
    if (e.target.id === 'wlAdd') { const n = await nx.wallPick(); if (n) set({ kind: 'image', name: n }); return; }
    const del = e.target.closest('[data-delimg]');
    if (del) {
      e.stopPropagation();
      const ok = await confirmDialog({ title: 'DELETE WALLPAPER', body: 'Dieses Bild aus der Wallpaper-Sammlung löschen?', ok: 'DELETE' });
      if (!ok) return;
      await nx.wallDelete(del.dataset.delimg);
      if (cur && cur.kind === 'image' && cur.name === del.dataset.delimg) L.wallpaper = null;
      applyLook(); saveSoon(); renderWall(body);
      return;
    }
    const c = e.target.closest('.wl-card');
    if (!c) return;
    if (c.dataset.none) set(null);
    else if (c.dataset.preset) set({ kind: 'preset', id: c.dataset.preset });
    else if (c.dataset.img) set({ kind: 'image', name: c.dataset.img });
  };
  body.oninput = (e) => {
    const t = e.target;
    if (t.id === 'wlTint') { L.wallTint = t.value / 100; $('#wlTintV').textContent = t.value + '%'; }
    else if (t.id === 'wlBlur') { L.wallBlur = +t.value; $('#wlBlurV').textContent = t.value + 'px'; }
    else if (t.id === 'wlFit') L.wallFit = t.value;
    else if (t.id === 'wlScope') L.wallScope = t.value;
    else return;
    applyLook(); saveSoon();
  };
}

function select(id, opts, val) {
  return `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}

/* ====================== DISPLAY ====================== */
const FONTS = ['Cascadia Mono', 'Cascadia Code', 'Consolas', 'Lucida Console', 'Courier New', 'JetBrains Mono', 'Fira Code', 'Hack', 'Source Code Pro', 'IBM Plex Mono', 'Iosevka'];
let systemFonts = null;
async function getSystemFonts() {
  if (systemFonts) return systemFonts;
  try {
    const list = await window.queryLocalFonts();
    systemFonts = [...new Set(list.map((f) => f.family))].sort((a, b) => a.localeCompare(b));
  } catch { systemFonts = []; }
  return systemFonts;
}
const importedFamilies = () => [...new Set(Object.values(state.look.importedFonts))];

const LOOK_RESET = { fontFamily: 'Cascadia Mono', lineHeight: 1.15, letterSpacing: 0, fontWeight: 'normal', fontWeightBold: 'bold',
  cursorStyle: 'bar', cursorBlink: true, scan: 'theme', glow: 'theme', paneDim: true, paneDimLevel: 22, uiFont: 'Cascadia Mono', uiScale: 1,
  sidebar: true, barResize: true, titleH: 34, tabH: 30, statusH: 24 };
const WEIGHTS = [['100', '100 THIN'], ['200', '200'], ['300', '300 LIGHT'], ['normal', '400 NORMAL'], ['500', '500 MEDIUM'], ['600', '600'], ['bold', '700 BOLD'], ['800', '800'], ['900', '900 BLACK']];

async function renderDisplay(body) {
  const L = state.look;
  const sys = await getSystemFonts();
  const all = [...new Set([...importedFamilies(), ...FONTS, ...sys])];
  const files = await nx.fontList();
  const famOf = (f) => L.importedFonts[f] || f;
  body.innerHTML = `
    <datalist id="fontList">${all.map((f) => `<option value="${esc(f)}"></option>`).join('')}</datalist>
    <h4>TERMINAL-SCHRIFT</h4>
    <div class="ctl"><label>FONT</label><input id="dsFont" list="fontList" value="${esc(L.fontFamily)}" spellcheck="false"></div>
    <div class="font-preview" id="dsPreview">PS C:\\&gt; ls -la | grep <b>*.js</b> &nbsp;0O 1lI {}[]() =&gt; != ===</div>
    <div class="ctl"><label>GRÖSSE</label><input type="range" id="dsSize" min="8" max="32" value="${state.fontSize}"><code id="dsSizeV">${state.fontSize}px</code></div>
    <div class="ctl"><label>ZEILENHÖHE</label><input type="range" id="dsLine" min="0.9" max="1.8" step="0.05" value="${L.lineHeight}"><code id="dsLineV">${L.lineHeight}</code></div>
    <div class="ctl"><label>ZEICHENABSTAND</label><input type="range" id="dsSpacing" min="-1" max="4" step="0.5" value="${L.letterSpacing}"><code id="dsSpacingV">${L.letterSpacing}px</code></div>
    <div class="ctl"><label>STÄRKE</label>${select('dsWeight', WEIGHTS, String(L.fontWeight))}</div>
    <div class="ctl"><label>STÄRKE FETT</label>${select('dsWeightBold', WEIGHTS, String(L.fontWeightBold))}</div>

    <h4>INTERFACE</h4>
    <div class="ctl"><label>UI-SCHRIFT</label><input id="dsUiFont" list="fontList" value="${esc(L.uiFont)}" spellcheck="false"></div>
    <div class="ctl"><label>UI-SKALIERUNG</label><input type="range" id="dsScale" min="0.7" max="1.6" step="0.05" value="${L.uiScale}"><code id="dsScaleV">${Math.round(L.uiScale * 100)}%</code></div>

    <h4>EIGENE SCHRIFTEN</h4>
    <div class="st-actions"><button class="btn-primary" id="dsImport">+ SCHRIFT IMPORTIEREN (TTF / OTF / WOFF)</button></div>
    <div class="font-files">${files.length
      ? files.map((f) => `<div class="ff"><span data-fam="${esc(famOf(f))}">${esc(famOf(f))}</span><code>${esc(f)}</code><button data-usefont="${esc(famOf(f))}">NUTZEN</button><button class="danger" data-delfont="${esc(f)}">DEL</button></div>`).join('')
      : '<div class="ed-note">Noch keine importiert. Installierte Systemschriften stehen oben im Font-Feld zur Auswahl.</div>'}</div>

    <h4>CURSOR</h4>
    <div class="ctl"><label>FORM</label>${select('dsCursor', [['bar', 'BALKEN'], ['block', 'BLOCK'], ['underline', 'UNTERSTRICH']], L.cursorStyle)}</div>
    <div class="ctl"><label>BLINKEN</label><input type="checkbox" id="dsBlink" ${L.cursorBlink ? 'checked' : ''}></div>
    <h4>EFFEKTE</h4>
    <div class="ctl"><label>SCANLINES</label>${select('dsScan', [['theme', 'WIE THEME'], ['on', 'AN'], ['off', 'AUS']], L.scan)}</div>
    <div class="ctl"><label>NEON GLOW</label>${select('dsGlow', [['theme', 'WIE THEME'], ['on', 'AN'], ['off', 'AUS']], L.glow)}</div>
    <div class="ctl"><label>INAKTIVE PANES DIMMEN</label><input type="range" id="dsDim" min="0" max="100" step="1" value="${L.paneDim === false ? 0 : L.paneDimLevel}"><code id="dsDimV">${L.paneDim === false ? 0 : L.paneDimLevel}%</code></div>
    <h4>LEISTEN</h4>
    <div class="ctl"><label>SEITENLEISTE ANZEIGEN</label><input type="checkbox" id="dsSidebar" ${L.sidebar !== false ? 'checked' : ''}></div>
    <div class="ctl"><label>MIT DER MAUS ANPASSBAR</label><input type="checkbox" id="dsBarResize" ${L.barResize !== false ? 'checked' : ''}></div>
    <div class="ctl"><label>TITELLEISTE</label><input type="range" id="dsTitleH" min="${BAR_LIMITS.titleH[0]}" max="${BAR_LIMITS.titleH[1]}" value="${L.titleH}"><code id="dsTitleHV">${L.titleH}px</code></div>
    <div class="ctl"><label>TAB-LEISTE</label><input type="range" id="dsTabH" min="${BAR_LIMITS.tabH[0]}" max="${BAR_LIMITS.tabH[1]}" value="${L.tabH}"><code id="dsTabHV">${L.tabH}px</code></div>
    <div class="ctl"><label>STATUSLEISTE</label><input type="range" id="dsStatusH" min="${BAR_LIMITS.statusH[0]}" max="${BAR_LIMITS.statusH[1]}" value="${L.statusH}"><code id="dsStatusHV">${L.statusH}px</code></div>
    <div class="ed-note">Ziehen: rechter Rand der Seitenleiste, unterer Rand von Titel- und Tab-Leiste, oberer Rand der Statusleiste. Doppelklick auf den Rand = Standard.</div>
    <div class="st-actions"><button class="btn-ghost" id="dsFull">VOLLBILD (${esc(keyHint('fullscreen') || '—')})</button><button class="btn-ghost" id="dsFocus">FOKUS-MODUS (${esc(keyHint('focusMode') || '—')})</button><button class="btn-ghost" id="dsBarsReset">LEISTEN ZURÜCKSETZEN</button></div>
    <div class="st-actions sticky"><button class="btn-ghost" id="dsReset">RESET DISPLAY</button></div>`;

  // font previews are styled via JS (not inline HTML) so font names can't break out of the style attribute
  body.querySelectorAll('[data-fam]').forEach((el) => { el.style.fontFamily = stackOf(el.dataset.fam); });
  const preview = () => {
    const p = $('#dsPreview');
    if (!p) return;
    p.style.fontFamily = stackOf(L.fontFamily);
    p.style.fontSize = state.fontSize + 'px';
    p.style.fontWeight = L.fontWeight;
    p.style.letterSpacing = L.letterSpacing + 'px';
    p.querySelector('b').style.fontWeight = L.fontWeightBold;
  };
  preview();

  body.onclick = async (e) => {
    const t = e.target;
    if (t.id === 'dsFull') { nx.fullscreen(); return; }
    if (t.id === 'dsFocus') { closeSettings(); setFocusMode(true); return; }
    if (t.id === 'dsBarsReset') { Object.assign(L, { titleH: 34, tabH: 30, statusH: 24, sidebar: true }); state.sidebarWidth = 260; document.documentElement.style.setProperty('--sbw', '260px'); applyLook(); saveSoon(); renderDisplay(body); return; }
    if (t.id === 'dsReset') {
      Object.assign(L, LOOK_RESET);
      setFontSize(14);
      applyLook(); saveSoon(); renderDisplay(body);
    } else if (t.id === 'dsImport') {
      const added = await nx.fontPick();
      if (!added.length) return;
      for (const f of added) L.importedFonts[f.file] = f.family;
      await loadImportedFonts();
      L.fontFamily = added[0].family;
      applyLook(); saveSoon();
      toast(`${added.length} SCHRIFT${added.length > 1 ? 'EN' : ''} IMPORTIERT`);
      renderDisplay(body);
    } else if (t.dataset.usefont) {
      L.fontFamily = t.dataset.usefont;
      applyLook(); saveSoon(); renderDisplay(body);
    } else if (t.dataset.delfont) {
      const f = t.dataset.delfont;
      const ok = await confirmDialog({ title: 'DELETE FONT', body: `Importierte Schrift <b>${esc(famOf(f))}</b> entfernen?`, ok: 'DELETE' });
      if (!ok) return;
      await nx.fontDelete(f);
      delete L.importedFonts[f];
      saveSoon(); renderDisplay(body);
    }
  };
  body.oninput = (e) => {
    const t = e.target;
    switch (t.id) {
      case 'dsFont': if (t.value.trim()) L.fontFamily = t.value.trim(); break;
      case 'dsUiFont': if (t.value.trim()) L.uiFont = t.value.trim(); break;
      case 'dsSize': $('#dsSizeV').textContent = t.value + 'px'; setFontSize(+t.value); break;
      case 'dsLine': L.lineHeight = +t.value; $('#dsLineV').textContent = t.value; break;
      case 'dsSpacing': L.letterSpacing = +t.value; $('#dsSpacingV').textContent = t.value + 'px'; break;
      case 'dsWeight': L.fontWeight = t.value; break;
      case 'dsWeightBold': L.fontWeightBold = t.value; break;
      case 'dsScale': L.uiScale = +t.value; $('#dsScaleV').textContent = Math.round(t.value * 100) + '%'; break;
      case 'dsCursor': L.cursorStyle = t.value; break;
      case 'dsBlink': L.cursorBlink = t.checked; break;
      case 'dsScan': L.scan = t.value; break;
      case 'dsGlow': L.glow = t.value; break;
      case 'dsSidebar': L.sidebar = t.checked; break;
      case 'dsBarResize': L.barResize = t.checked; break;
      case 'dsTitleH': L.titleH = +t.value; $('#dsTitleHV').textContent = t.value + 'px'; break;
      case 'dsTabH': L.tabH = +t.value; $('#dsTabHV').textContent = t.value + 'px'; break;
      case 'dsStatusH': L.statusH = +t.value; $('#dsStatusHV').textContent = t.value + 'px'; break;
      case 'dsDim': L.paneDim = true; L.paneDimLevel = +t.value; $('#dsDimV').textContent = t.value + '%'; break;
      default: return;
    }
    preview();
    applyLook(); saveSoon();
  };
}

/* ====================== SYNTAX ====================== */
const TOKEN_LABELS = {
  Command: 'BEFEHL', Parameter: 'PARAMETER', String: 'STRING', Variable: 'VARIABLE', Operator: 'OPERATOR', Keyword: 'KEYWORD',
  Number: 'ZAHL', Type: 'TYP', Member: 'MEMBER', Comment: 'KOMMENTAR', Error: 'FEHLER', Default: 'STANDARD', InlinePrediction: 'VORSCHLAG',
};
const PROMPT_LABELS = { admin: 'ADMIN-MARKER', prefix: 'PRÄFIX (PS / USER)', path: 'PFAD', git: 'GIT-BRANCH', symbol: 'PROMPT-ZEICHEN' };
const REF_OPTIONS = [
  ['ui:accent', 'THEME · ACCENT'], ['ui:accent2', 'THEME · ACCENT 2'], ['ui:text', 'THEME · TEXT'], ['ui:muted', 'THEME · MUTED'],
  ['ui:danger', 'THEME · DANGER'], ['ui:ok', 'THEME · OK'],
  ...THEME_HELPERS.ANSI_KEYS.map((k) => [k, 'ANSI · ' + k.replace('bright', 'BRIGHT ').toUpperCase()]),
  ['#', 'EIGENE FARBE …'],
];

function synRow(group, key, label, spec) {
  const t = currentTheme();
  const isHex = (spec.c || '').startsWith('#');
  return `<div class="syn-row" data-g="${group}" data-k="${key}">
    <span class="syn-sw" style="background:${refHex(spec.c, t)}"></span>
    <label>${label}</label>
    ${select('', REF_OPTIONS, isHex ? '#' : spec.c).replace('<select id="">', '<select data-f="c">')}
    <input type="color" data-f="hex" value="${hex6(refHex(spec.c, t))}" class="${isHex ? '' : 'hidden'}">
    <label class="syn-chk"><input type="checkbox" data-f="b" ${spec.b ? 'checked' : ''}>B</label>
    <label class="syn-chk"><input type="checkbox" data-f="i" ${spec.i ? 'checked' : ''}>I</label>
  </div>`;
}

function synPreview() {
  const t = currentTheme(), S = state.syntax;
  const sp = (spec, txt) => {
    if (!S.enabled) return esc(txt);
    return `<span style="color:${refHex(spec.c, t)};font-weight:${spec.b ? 700 : 400};font-style:${spec.i ? 'italic' : 'normal'}">${esc(txt)}</span>`;
  };
  const T = S.tokens, P = S.prompt;
  const prompt = S.enabled && S.colorPrompt
    ? `${sp(P.admin, 'ADMIN')} ${sp(P.prefix, 'PS')} ${sp(P.path, 'C:\\Projects\\api')}${S.git ? ' ' + sp(P.git, '(main)') : ''}${sp(P.symbol, '>')} `
    : esc('PS C:\\Projects\\api> ');
  return `<div class="syn-preview" style="background:${state.look.wallpaper ? t.ui.bg : t.term.background};color:${t.term.foreground}">
    <div>${prompt}${sp(T.Command, 'sudo')} ${sp(T.Command, 'Get-ChildItem')} ${sp(T.Parameter, '-Path')} ${sp(T.String, '"./src"')} ${sp(T.Parameter, '-Recurse')} ${sp(T.Operator, '|')} ${sp(T.Command, 'Where-Object')} ${sp(T.Default, '{')} ${sp(T.Variable, '$_')}${sp(T.Operator, '.')}${sp(T.Member, 'Length')} ${sp(T.Operator, '-gt')} ${sp(T.Number, '1024')} ${sp(T.Default, '}')} ${sp(T.Comment, '# big files')}</div>
    <div>${prompt}${sp(T.Keyword, 'foreach')} ${sp(T.Default, '(')}${sp(T.Variable, '$f')} ${sp(T.Keyword, 'in')} ${sp(T.Type, '[IO.File]')}${sp(T.Operator, '::')}${sp(T.Member, 'ReadAllLines')}${sp(T.Default, '(')}${sp(T.Variable, '$path')}${sp(T.Default, '))')} ${sp(T.Error, '"unclosed')}</div>
    <div>${prompt}${sp(T.Command, 'git')} ${sp(T.Default, 'status')}${sp(T.InlinePrediction, ' --short --branch')}</div>
  </div>`;
}

function renderSyntax(body) {
  const S = state.syntax;
  body.innerHTML = `
    <div class="ed-note">Färbt Befehle, Parameter, Strings usw. beim Tippen (PowerShell) und den Prompt (PowerShell, Bash, CMD).
      Theme-Farben wechseln automatisch mit dem Theme. Änderungen greifen beim nächsten Prompt – einfach Enter drücken.</div>
    <div id="synPrev">${synPreview()}</div>
    <h4>PRESET</h4>
    <div class="st-actions">${Object.entries(SYNTAX_PRESETS).map(([k, p]) => `<button class="btn-ghost" data-preset="${k}">${p.label}</button>`).join('')}</div>
    <h4>OPTIONEN</h4>
    <div class="ed-checks">
      <label><input type="checkbox" id="synOn" ${S.enabled ? 'checked' : ''}> SYNTAX-FARBEN</label>
      <label><input type="checkbox" id="synPrompt" ${S.colorPrompt ? 'checked' : ''}> PROMPT EINFÄRBEN</label>
      <label><input type="checkbox" id="synGit" ${S.git ? 'checked' : ''}> GIT-BRANCH IM PROMPT</label>
    </div>
    <h4>TAB-VERVOLLSTÄNDIGUNG</h4>
    <div class="ctl"><label>TAB-TASTE</label>${select('cmpMode', [['menu', 'MENÜ – ALLE TREFFER ZUM AUSWÄHLEN'], ['cycle', 'DURCHSCHALTEN – EINER NACH DEM ANDEREN']], (S.complete || {}).mode || 'menu')}</div>
    <div class="ctl"><label>VORSCHLÄGE BEIM TIPPEN</label>${select('cmpPredict', [['inline', 'INLINE (GRAU, → ÜBERNIMMT)'], ['list', 'LISTE (↑↓ AUSWÄHLEN)'], ['off', 'AUS']], (S.complete || {}).predict || 'inline')}</div>
    <div class="ctl"><label>GROSS/KLEIN IGNORIEREN</label><input type="checkbox" id="cmpCase" ${(S.complete || {}).ignoreCase !== false ? 'checked' : ''}></div>
    <div class="ed-note">Tab ergänzt Befehle, Parameter, Pfade und Variablen. Shift+Tab geht zurück. Vorschläge aus der History brauchen PowerShell 7 (in Windows PowerShell 5.1 nicht verfügbar). Bash nutzt Menü und Groß/Klein-Einstellung; CMD ergänzt Pfade wie gewohnt.</div>
    <h4>EINGABE (POWERSHELL)</h4>
    <div class="syn-grid">${SYNTAX_TOKENS.map((k) => synRow('tokens', k, TOKEN_LABELS[k], S.tokens[k])).join('')}</div>
    <h4>PROMPT</h4>
    <div class="syn-grid">${PROMPT_PARTS.map((k) => synRow('prompt', k, PROMPT_LABELS[k], S.prompt[k])).join('')}</div>
    <div class="ed-note">Eigene Prompts (z.B. oh-my-posh, starship) bleiben unangetastet – dann gelten nur die Eingabe-Farben.
      ADMIN erscheint in Sessions mit Administratorrechten (z.B. nach <code>sudo</code> / „Als Administrator ausführen“).</div>`;

  const refresh = () => { $('#synPrev').innerHTML = synPreview(); pushSyntax(); saveSoon(); };
  body.onclick = (e) => {
    const p = e.target.closest('[data-preset]');
    if (!p) return;
    const pr = JSON.parse(JSON.stringify(SYNTAX_PRESETS[p.dataset.preset]));
    state.syntax.tokens = pr.tokens;
    state.syntax.prompt = pr.prompt;
    pushSyntax(); saveSoon();
    renderSyntax(body);
  };
  body.oninput = (e) => {
    const t = e.target;
    if (t.id === 'synOn') { S.enabled = t.checked; return refresh(); }
    if (t.id === 'synPrompt') { S.colorPrompt = t.checked; return refresh(); }
    if (t.id === 'synGit') { S.git = t.checked; return refresh(); }
    S.complete = S.complete || {};
    if (t.id === 'cmpMode') { S.complete.mode = t.value; return refresh(); }
    if (t.id === 'cmpPredict') { S.complete.predict = t.value; return refresh(); }
    if (t.id === 'cmpCase') { S.complete.ignoreCase = t.checked; return refresh(); }
    const row = t.closest('.syn-row');
    if (!row) return;
    const spec = S[row.dataset.g][row.dataset.k];
    const f = t.dataset.f;
    if (f === 'c') {
      const hexIn = row.querySelector('[data-f="hex"]');
      if (t.value === '#') { hexIn.classList.remove('hidden'); spec.c = hexIn.value; }
      else { hexIn.classList.add('hidden'); spec.c = t.value; hexIn.value = hex6(refHex(spec.c, currentTheme())); }
    } else if (f === 'hex') spec.c = t.value;
    else if (f === 'b') spec.b = t.checked ? 1 : 0;
    else if (f === 'i') spec.i = t.checked ? 1 : 0;
    row.querySelector('.syn-sw').style.background = refHex(spec.c, currentTheme());
    refresh();
  };
}

/* ====================== FX (animated backgrounds) ====================== */
function renderFx(body) {
  const F = state.fx, th = currentTheme();
  const themeCols = !F.color1 && !F.color2;
  body.innerHTML = `
    <div class="ed-note">Animierte Hintergründe – nur im Terminalbereich, hinter dem Text. Farben folgen dem aktiven Theme, solange keine eigenen gesetzt sind. Läuft nicht, während das Fenster minimiert ist.</div>
    <h4>EFFEKT</h4>
    <div class="fx-grid">
      <div class="fx-card ${!F.id ? 'sel' : ''}" data-fx=""><b>NONE</b><span>Kein Effekt</span></div>
      ${Object.entries(window.FX).map(([k, e]) => `<div class="fx-card ${F.id === k ? 'sel' : ''}" data-fx="${k}"><b>${esc(e.label)}</b><span>${esc(e.desc)}</span></div>`).join('')}
    </div>
    <h4>REGLER</h4>
    <div class="ctl"><label>SICHTBARKEIT</label><input type="range" id="fxOp" min="0" max="100" value="${Math.round(F.opacity * 100)}"><code id="fxOpV">${Math.round(F.opacity * 100)}%</code></div>
    <div class="ctl"><label>TEMPO</label><input type="range" id="fxSp" min="10" max="300" step="5" value="${Math.round(F.speed * 100)}"><code id="fxSpV">${Math.round(F.speed * 100)}%</code></div>
    <div class="ctl"><label>DICHTE</label><input type="range" id="fxDe" min="25" max="200" step="5" value="${Math.round(F.density * 100)}"><code id="fxDeV">${Math.round(F.density * 100)}%</code></div>
    <div class="ctl"><label>BILDRATE</label>${select('fxFps', [['24', '24 FPS (SPARSAM)'], ['30', '30 FPS'], ['60', '60 FPS (FLÜSSIG)']], String(F.fps || 30))}</div>
    <h4>FARBEN</h4>
    <div class="ctl"><label>THEME-FARBEN NUTZEN</label><input type="checkbox" id="fxTheme" ${themeCols ? 'checked' : ''}></div>
    <div class="fx-cols ${themeCols ? 'off' : ''}">
      <label class="cf"><input type="color" id="fxC1" value="${hex6(F.color1 || th.ui.accent)}"><span>FARBE 1</span><code>${hex6(F.color1 || th.ui.accent)}</code></label>
      <label class="cf"><input type="color" id="fxC2" value="${hex6(F.color2 || th.ui.accent2)}"><span>FARBE 2</span><code>${hex6(F.color2 || th.ui.accent2)}</code></label>
    </div>`;
  // full applyLook (re-themes every terminal) only when the terminals' transparency must change;
  // slider drags otherwise just reconfigure the effect
  const update = (wasOn) => { if (fxActive() !== wasOn) applyLook(); else fxApply(); saveSoon(); };
  body.onclick = (e) => {
    const card = e.target.closest('[data-fx]');
    if (!card) return;
    const wasOn = fxActive();
    F.id = card.dataset.fx || null;
    if (F.id && F.opacity === 0) F.opacity = 0.35;
    update(wasOn);
    body.querySelectorAll('.fx-card').forEach((c) => c.classList.toggle('sel', c === card));
  };
  body.oninput = (e) => {
    const t = e.target;
    const wasOn = fxActive();
    switch (t.id) {
      case 'fxOp': F.opacity = t.value / 100; $('#fxOpV').textContent = t.value + '%'; break;
      case 'fxSp': F.speed = t.value / 100; $('#fxSpV').textContent = t.value + '%'; break;
      case 'fxDe': F.density = t.value / 100; $('#fxDeV').textContent = t.value + '%'; break;
      case 'fxFps': F.fps = +t.value; break;
      case 'fxTheme':
        if (t.checked) { F.color1 = F.color2 = null; } else { F.color1 = $('#fxC1').value; F.color2 = $('#fxC2').value; }
        body.querySelector('.fx-cols').classList.toggle('off', t.checked);
        break;
      case 'fxC1': case 'fxC2':
        $('#fxTheme').checked = false;
        body.querySelector('.fx-cols').classList.remove('off');
        F.color1 = $('#fxC1').value; F.color2 = $('#fxC2').value;
        t.parentElement.querySelector('code').textContent = t.value;
        break;
      default: return;
    }
    update(wasOn);
  };
}
