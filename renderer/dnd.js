'use strict';
/* global state, panes, hosts, activity, elToPane, tabById, paneNodes, replaceNode, removeNode, focusedNode,
          renderLayout, activateTab, markFocused, render, save, uid, pad, $, MIN_COLS, MIN_ROWS, T */

/*
 * Drag & drop layout:
 *  - drag a tab (strip or sidebar) onto another tab/session  -> reorder
 *  - drag a tab onto a pane edge in the terminal area           -> merge it in as a split
 *  - drag a pane by its grip onto a pane edge                    -> move it there (any tab)
 *  - drag a pane onto a tab/session                              -> move it into that tab
 *  - drag a pane onto empty tab strip / session list             -> make it its own tab
 *  - drag a pane onto the middle of another pane                 -> the two swap places (any tab)
 * Shells keep running; nothing is killed.
 */
const DND = { kind: null, tabId: null, paneId: null };
const MIME = 'application/x-terminal-layout';

const zoneEl = document.createElement('div');
zoneEl.id = 'dropZone';
zoneEl.className = 'hidden';
document.body.append(zoneEl);

function startDrag(e, kind, tabId, paneId) {
  DND.kind = kind; DND.tabId = tabId; DND.paneId = paneId || null;
  e.dataTransfer.setData(MIME, kind);
  e.dataTransfer.effectAllowed = 'move';
  document.body.classList.add('dnd');
}
function endDrag() {
  DND.kind = DND.tabId = DND.paneId = null;
  document.body.classList.remove('dnd', 'dropping');
  zoneEl.classList.add('hidden');
  document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-into'));
}
const isInternal = (e) => DND.kind && [...(e.dataTransfer?.types || [])].includes(MIME);

/* ---------- drag sources ---------- */
document.addEventListener('dragstart', (e) => {
  const grip = e.target.closest && e.target.closest('.pane-grip');
  if (grip) {
    const p = elToPane.get(grip.parentElement);
    if (p) startDrag(e, 'pane', p.tabId, p.node.id);
    return;
  }
  const t = e.target.closest && e.target.closest('[data-tab][draggable]');
  if (t) startDrag(e, 'tab', t.dataset.tab);
});
document.addEventListener('dragend', endDrag);

/* ---------- helpers ---------- */
function zoneOf(paneEl, x, y) {
  const r = paneEl.getBoundingClientRect();
  const fx = (x - r.left) / r.width, fy = (y - r.top) / r.height;
  const d = { left: fx, right: 1 - fx, top: fy, bottom: 1 - fy };
  const [side, dist] = Object.entries(d).sort((a, b) => a[1] - b[1])[0];
  return { side: dist < 0.3 ? side : 'center', r };
}
function showZone(r, side) {
  const s = zoneEl.style;
  const half = { left: [r.left, r.top, r.width / 2, r.height], right: [r.left + r.width / 2, r.top, r.width / 2, r.height],
    top: [r.left, r.top, r.width, r.height / 2], bottom: [r.left, r.top + r.height / 2, r.width, r.height / 2],
    center: [r.left, r.top, r.width, r.height] }[side];
  [s.left, s.top, s.width, s.height] = half.map((v) => v + 'px');
  zoneEl.dataset.side = side;
  zoneEl.textContent = side === 'center' ? T('⇄ TAUSCHEN', '⇄ SWAP') : '';
  zoneEl.classList.remove('hidden');
}

// take the dragged thing out of its tab; returns the node (subtree) to insert elsewhere
function detach() {
  const src = tabById(DND.tabId);
  if (!src) return null;
  if (DND.kind === 'tab' || paneNodes(src.layout).length === 1) {
    const node = src.layout;
    dropTab(src);
    return node;
  }
  const node = paneNodes(src.layout).find((n) => n.id === DND.paneId);
  src.layout = removeNode(src.layout, DND.paneId);
  if (src.focusPane === DND.paneId) src.focusPane = paneNodes(src.layout)[0].id;
  renderLayout(src);
  return node;
}
// remove a tab from the list without killing its panes (they are moved elsewhere)
function dropTab(tab) {
  const idx = state.tabs.indexOf(tab);
  if (idx >= 0) state.tabs.splice(idx, 1);
  hosts.get(tab.id)?.remove();
  hosts.delete(tab.id);
  activity.delete(tab.id);
}
function adopt(node, tab) {
  for (const n of paneNodes(node)) { const p = panes.get(n.id); if (p) p.tabId = tab.id; }
}
function finish(tab, focusId) {
  tab.focusPane = focusId || focusedNode(tab).id;
  renderLayout(tab);
  activateTab(tab.id, true);
  markFocused(tab);
  render();
  save();
  requestAnimationFrame(() => panes.get(tab.focusPane)?.term.focus());
}
const splitFor = (side, node, target) => ({
  type: 'split', dir: side === 'left' || side === 'right' ? 'row' : 'col', ratio: 0.5,
  a: side === 'left' || side === 'top' ? node : target,
  b: side === 'left' || side === 'top' ? target : node,
});

/* ---------- drop into the terminal area (pane edges) ---------- */
const term = $('#terminals');
term.addEventListener('dragover', (e) => {
  if (!isInternal(e)) return;
  const paneEl = e.target.closest && e.target.closest('.pane');
  if (!paneEl) { zoneEl.classList.add('hidden'); return; }
  const p = elToPane.get(paneEl);
  const { side, r } = zoneOf(paneEl, e.clientX, e.clientY);
  const self = DND.kind === 'pane' ? p.node.id === DND.paneId : p.tabId === DND.tabId;
  if (self || (side === 'center' && DND.kind !== 'pane')) { zoneEl.classList.add('hidden'); return; }
  if (side === 'center') { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; showZone(r, side); return; }
  // the target pane must stay usable after being halved
  const t = p.term;
  if (t && ((side === 'left' || side === 'right') ? t.cols < 2 * MIN_COLS + 2 : t.rows < 2 * MIN_ROWS + 1)) { zoneEl.classList.add('hidden'); return; }
  e.preventDefault();
  e.stopPropagation();
  e.dataTransfer.dropEffect = 'move';
  showZone(r, side);
}, true);
term.addEventListener('drop', (e) => {
  if (!isInternal(e)) return;
  e.preventDefault();
  e.stopPropagation();
  const paneEl = e.target.closest && e.target.closest('.pane');
  const side = zoneEl.dataset.side;
  const visible = !zoneEl.classList.contains('hidden');
  if (!paneEl || !visible) return endDrag();
  const target = elToPane.get(paneEl);
  if (side === 'center') {
    if (DND.kind === 'pane' && target && target.node.id !== DND.paneId) swapPanes(DND.tabId, DND.paneId, target.tabId, target.node.id);
    return endDrag();
  }
  const targetTab = tabById(target.tabId);
  const movedPane = DND.kind === 'pane' ? DND.paneId : null;
  const node = detach();
  if (!node || !targetTab) return endDrag();
  targetTab.layout = replaceNode(targetTab.layout, target.node.id, splitFor(side, node, target.node));
  adopt(node, targetTab);
  endDrag();
  finish(targetTab, movedPane || paneNodes(node)[0].id);
}, true);
term.addEventListener('dragleave', (e) => { if (!term.contains(e.relatedTarget)) zoneEl.classList.add('hidden'); });

/* ---------- drop onto tab strip / session list ---------- */
function listTarget(e) {
  const el = e.target.closest && e.target.closest('[data-tab]');
  if (!el) return { el: null };
  const r = el.getBoundingClientRect();
  const vertical = el.classList.contains('sess');
  const before = vertical ? e.clientY < r.top + r.height / 2 : e.clientX < r.left + r.width / 2;
  return { el, before };
}
for (const list of [$('#tabs'), $('#sessList')]) {
  list.addEventListener('dragover', (e) => {
    if (!isInternal(e)) return;
    e.preventDefault();
    e.stopPropagation();
    document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-into'));
    list.classList.remove('drop-into');
    const { el, before } = listTarget(e);
    if (DND.kind === 'tab') { if (el && el.dataset.tab !== DND.tabId) el.classList.add(before ? 'drop-before' : 'drop-after'); }
    else if (el) { if (el.dataset.tab !== DND.tabId || paneNodes(tabById(DND.tabId).layout).length > 1) el.classList.add('drop-into'); }
    else list.classList.add('drop-into');
  });
  list.addEventListener('dragleave', (e) => { if (!list.contains(e.relatedTarget)) list.classList.remove('drop-into'); });
  list.addEventListener('drop', (e) => {
    if (!isInternal(e)) return;
    e.preventDefault();
    e.stopPropagation();
    list.classList.remove('drop-into');
    const { el, before } = listTarget(e);

    if (DND.kind === 'tab') {                     // reorder
      if (!el || el.dataset.tab === DND.tabId) return endDrag();
      const moving = tabById(DND.tabId);
      state.tabs.splice(state.tabs.indexOf(moving), 1);
      const at = state.tabs.indexOf(tabById(el.dataset.tab)) + (before ? 0 : 1);
      state.tabs.splice(at, 0, moving);
      endDrag();
      render(); save();
      return;
    }

    // pane dropped on a list
    const paneId = DND.paneId;
    const src = tabById(DND.tabId);
    if (el) {                                     // into an existing tab (split right of its focused pane)
      const targetTab = tabById(el.dataset.tab);
      if (!targetTab || (targetTab === src && paneNodes(src.layout).length === 1)) return endDrag();
      if (targetTab === src) return endDrag();
      const node = detach();
      const f = focusedNode(targetTab);
      targetTab.layout = replaceNode(targetTab.layout, f.id, splitFor('right', node, f));
      adopt(node, targetTab);
      endDrag();
      finish(targetTab, paneId);
    } else {                                      // empty area -> own tab
      if (paneNodes(src.layout).length === 1) return endDrag();
      const node = detach();
      state.counter++;
      const tab = { id: uid(), name: 'SESSION-' + pad(state.counter), created: Date.now(), focusPane: paneId, layout: node };
      state.tabs.push(tab);
      adopt(node, tab);
      endDrag();
      finish(tab, paneId);
    }
  });
}

/* ---------- swap two panes (same tab or across tabs) ---------- */
function swapPanes(tabA, idA, tabB, idB) {
  const ta = tabById(tabA), tb = tabById(tabB);
  if (!ta || !tb) return;
  const na = paneNodes(ta.layout).find((n) => n.id === idA), nb = paneNodes(tb.layout).find((n) => n.id === idB);
  if (!na || !nb) return;
  if (ta === tb) {
    const tmp = { type: 'pane', id: '__swap__' };
    ta.layout = replaceNode(ta.layout, idA, tmp);
    ta.layout = replaceNode(ta.layout, idB, na);
    ta.layout = replaceNode(ta.layout, '__swap__', nb);
  } else {
    ta.layout = replaceNode(ta.layout, idA, nb);
    tb.layout = replaceNode(tb.layout, idB, na);
    panes.get(idA).tabId = tb.id;
    panes.get(idB).tabId = ta.id;
    if (ta.focusPane === idA) ta.focusPane = idB;
    if (tb.focusPane === idB) tb.focusPane = idA;
    renderLayout(ta);
  }
  tb.zoomPane = ta.zoomPane = null;
  finish(tb, idA);
}
