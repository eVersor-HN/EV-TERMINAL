'use strict';
/* global T, toast, onLang, applyStaticText, nx, state, esc, $, uid, pad, openTab, render, saveSoon, confirmDialog, focusActive, shells */

/*
 * Adopt a shell from another terminal (Windows Terminal, classic console, VS Code …):
 * reads its visible text, window title and working directory, opens it as a new session here.
 * Running programs can't be moved between terminals — a fresh shell starts in the same folder.
 */
const AD = { list: [], sel: null, data: null, busy: false };

(function buildAdopt() {
  const el = document.createElement('div');
  el.id = 'adopt';
  el.className = 'modal hidden';
  el.innerHTML = `
    <div class="dialog adopt-dlg">
      <div class="dlg-head adopt-head"><span class="dlg-mark">⇲</span><span data-de="ÜBERNEHMEN" data-en="ADOPT"></span></div>
      <div class="adopt-body">
        <div class="ed-note" data-de="Offene Shells aus anderen Terminals. Übernommen werden sichtbarer Inhalt und Ordner – laufende Programme bleiben im alten Fenster." data-en="Open shells in other terminals. Visible content and folder are taken over – running programs stay in the old window."></div>
        <div class="adopt-cols">
          <div class="adopt-list" id="adList"></div>
          <div class="adopt-prev" id="adPrev"></div>
        </div>
      </div>
      <div class="dlg-actions">
        <label class="adopt-kill"><input type="checkbox" id="adKill"> <span data-de="ORIGINAL DANACH BEENDEN" data-en="CLOSE ORIGINAL AFTERWARDS"></span></label>
        <button class="btn-ghost" id="adRefresh" data-de="AKTUALISIEREN" data-en="REFRESH"></button>
        <button class="btn-ghost" id="adCancel" data-de="ABBRECHEN [ESC]" data-en="CANCEL [ESC]"></button>
        <button class="btn-ghost" id="adAll" disabled data-de="ALLE ÜBERNEHMEN" data-en="ADOPT ALL"></button>
        <button class="btn-primary" id="adOk" disabled data-de="ÜBERNEHMEN" data-en="ADOPT"></button>
      </div>
    </div>`;
  document.body.append(el);
  el.addEventListener('mousedown', (e) => { if (e.target === el) closeAdopt(); });
  el.querySelector('#adCancel').onclick = closeAdopt;
  el.querySelector('#adRefresh').onclick = loadAdoptList;
  el.querySelector('#adOk').onclick = doAdopt;
  el.querySelector('#adAll').onclick = doAdoptAll;
  el.querySelector('#adList').onclick = (e) => { const r = e.target.closest('[data-pid]'); if (r) selectAdopt(+r.dataset.pid); };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.classList.contains('hidden') && document.querySelector('#modal.hidden')) { e.preventDefault(); closeAdopt(); }
  });
})();

function openAdopt() {
  AD.sel = null; AD.data = null;
  $('#adopt').classList.remove('hidden');
  $('#adPrev').innerHTML = `<div class="ed-note">${T('Links eine Shell wählen.', 'Pick a shell on the left.')}</div>`;
  $('#adOk').disabled = true;
  $('#adKill').checked = false;
  $('#adAll').disabled = true;
  loadAdoptList();
}
function closeAdopt() {
  $('#adopt').classList.add('hidden');
  focusActive();
}

const shellLabel = (id) => (shells.find((s) => s.id === id) || {}).short || id.toUpperCase();
const timeOf = (iso) => { try { return new Date(iso).toLocaleTimeString(T('de-DE', 'en-GB'), { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

async function loadAdoptList() {
  $('#adList').innerHTML = `<div class="ed-note">${T('Suche offene Shells …', 'Looking for open shells …')}</div>`;
  const r = await nx.adoptList();
  if (r.error) { $('#adList').innerHTML = `<div class="ed-note">${esc(r.error)}</div>`; return; }
  AD.list = r;
  $('#adAll').disabled = !r.length;
  if (!r.length) { $('#adList').innerHTML = `<div class="ed-note">${T('Keine offenen Shells in anderen Terminals gefunden.', 'No open shells found in other terminals.')}</div>`; return; }
  $('#adList').innerHTML = r.map((p) => `
    <div class="ad-row ${AD.sel === p.pid ? 'sel' : ''}" data-pid="${p.pid}">
      <div><b>${esc(shellLabel(p.shellId))}</b> <span class="muted">PID ${p.pid}</span></div>
      <div class="muted">${esc(p.host)}${p.start ? T(' · seit ', ' · since ') + esc(timeOf(p.start)) : ''}</div>
    </div>`).join('');
}

// prompt line tells PowerShell's real location (PowerShell doesn't sync the process directory)
function cwdFromText(text) {
  const lines = String(text || '').split('\n').map((l) => l.trimEnd()).filter(Boolean).reverse();
  for (const l of lines) {
    const m = l.match(/^PS ([A-Za-z]:\\[^>]*)>/) || l.match(/^([A-Za-z]:\\[^>]*)>/);
    if (m) return m[1];
  }
  return null;
}

async function selectAdopt(pid) {
  if (AD.busy) return;
  AD.busy = true;
  AD.sel = pid; AD.data = null;
  $('#adOk').disabled = true;
  document.querySelectorAll('#adList .ad-row').forEach((r) => r.classList.toggle('sel', +r.dataset.pid === pid));
  $('#adPrev').innerHTML = `<div class="ed-note">${T('Lese Konsole …', 'Reading console …')}</div>`;
  const d = await nx.adoptRead(pid);
  AD.busy = false;
  if (AD.sel !== pid) return;
  if (d.error) { $('#adPrev').innerHTML = `<div class="ed-note">${esc(d.error)}</div>`; return; }
  const text = String(d.text || '').replace(/\n+$/, '');
  const cwd = cwdFromText(text) || (d.cwd ? d.cwd.replace(/\\$/, '') : null);
  AD.data = { ...d, text, cwd };
  const tail = text.split('\n').slice(-18).join('\n');
  $('#adPrev').innerHTML = `
    <div class="ad-meta"><span class="muted">${T('TITEL', 'TITLE')}</span> ${esc(d.title || '—')}</div>
    <div class="ad-meta"><span class="muted">${T('ORDNER', 'FOLDER')}</span> ${esc(cwd || '—')}</div>
    <pre class="ad-text">${esc(tail) || `<span class="muted">${T('(leer)', '(empty)')}</span>`}</pre>`;
  $('#adOk').disabled = false;
}

// prompt line tells PowerShell's real location; used for "adopt all" (no preview step)
function adoptedData(d) {
  const text = String(d.text || '').replace(/\n+$/, '');
  return { ...d, text, cwd: cwdFromText(text) || (d.cwd ? d.cwd.replace(/\\$/, '') : null) };
}
async function openAdopted(p, d) {
  const shellId = shells.some((s) => s.id === p.shellId) ? p.shellId : (state.defaultShell || shells[0].id);
  const name = (d.title || '').replace(/^(Administrator|Administrador):\s*/i, '').replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').trim();
  const pn = { type: 'pane', id: uid(), shellId, cwd: d.cwd || null, buffer: d.text.replace(/\r?\n/g, '\r\n'), importLabel: `${T('ÜBERNOMMEN', 'IMPORTED')} · ${p.host} · PID ${p.pid}` };
  state.counter++;
  const tab = { id: uid(), name: (name ? name.toUpperCase().slice(0, 18) : 'IMPORT-' + pad(state.counter)), created: Date.now(), focusPane: pn.id, layout: pn };
  await openTab(tab, true);
}

async function doAdopt() {
  const p = AD.list.find((x) => x.pid === AD.sel);
  const d = AD.data;
  if (!p || !d) return;
  const killIt = $('#adKill').checked;
  if (killIt) {
    const ok = await confirmDialog({
      title: T('ORIGINAL BEENDEN', 'TERMINATE ORIGINAL'),
      body: T(`Die Shell <b>PID ${p.pid}</b> im anderen Terminal nach der Übernahme beenden?<div class="sub">Laufende Programme in diesem Fenster werden dabei ebenfalls beendet.</div>`, `Close the shell <b>PID ${p.pid}</b> in the other terminal after adopting it?<div class="sub">Running programs in that window are ended as well.</div>`),
      ok: T('BEENDEN', 'TERMINATE'),
    });
    if (!ok) return;
  }
  closeAdopt();
  await openAdopted(p, d);
  render();
  saveSoon();
  if (killIt) await nx.adoptKill(p.pid);
}

// take over every listed shell at once (each becomes its own session)
async function doAdoptAll() {
  const list = AD.list.slice();
  if (!list.length || AD.busy) return;
  const killIt = $('#adKill').checked;
  if (killIt) {
    const ok = await confirmDialog({
      title: T('ORIGINALE BEENDEN', 'TERMINATE ORIGINALS'),
      body: T(`Alle <b>${list.length} Shells</b> übernehmen und in den anderen Terminals beenden?<div class="sub">Laufende Programme in diesen Fenstern werden dabei ebenfalls beendet.</div>`, `Adopt all <b>${list.length} shells</b> and close them in the other terminals?<div class="sub">Running programs in those windows are ended as well.</div>`),
      ok: T('ALLE ÜBERNEHMEN', 'ADOPT ALL'),
    });
    if (!ok) return;
  }
  AD.busy = true;
  const btn = $('#adAll');
  btn.disabled = true; $('#adOk').disabled = true;
  let done = 0, failed = 0;
  for (let i = 0; i < list.length; i++) {
    btn.textContent = T(`ÜBERNEHME ${i + 1}/${list.length} …`, `ADOPTING ${i + 1}/${list.length} …`);
    const p = list[i];
    let d;
    try { d = await nx.adoptRead(p.pid); } catch { d = { error: 'x' }; }
    if (!d || d.error) { failed++; continue; }
    await openAdopted(p, adoptedData(d));
    done++;
    if (killIt) await nx.adoptKill(p.pid);
  }
  AD.busy = false;
  btn.textContent = T('ALLE ÜBERNEHMEN', 'ADOPT ALL');
  closeAdopt();
  render();
  saveSoon();
  toast(failed
    ? T(`${done} ÜBERNOMMEN · ${failed} NICHT LESBAR (KEIN SICHTBARES FENSTER ODER KEINE BERECHTIGUNG)`, `${done} ADOPTED · ${failed} NOT READABLE (NO VISIBLE WINDOW OR NO PERMISSION)`)
    : T(`${done} SHELLS ÜBERNOMMEN`, `${done} SHELLS ADOPTED`));
}
