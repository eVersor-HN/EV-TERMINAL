'use strict';
/* global state, nx, render, saveSoon */

/*
 * Two languages: German (de) and English (en).
 * In code:      T('Deutsch', 'English')
 * In HTML:      data-de="…" data-en="…"   (text)   ·   data-tde="…" data-ten="…"   (tooltip)
 * Switch:       setLang('de' | 'en')  — re-renders everything, remembered in state.lang.
 */
const I18N = { lang: /^de\b/i.test(navigator.language || '') ? 'de' : 'en' };
function T(de, en) { return I18N.lang === 'en' ? en : de; }

function applyStaticText(root = document) {
  root.querySelectorAll('[data-de]').forEach((el) => { el.textContent = T(el.dataset.de, el.dataset.en); });
  root.querySelectorAll('[data-tde]').forEach((el) => { el.title = T(el.dataset.tde, el.dataset.ten); });
  document.documentElement.lang = I18N.lang;
}

const langHooks = [];   // modules register a re-render for language changes
const onLang = (fn) => langHooks.push(fn);

function setLang(l, silent) {
  I18N.lang = l === 'en' ? 'en' : 'de';
  if (typeof state !== 'undefined') state.lang = I18N.lang;
  applyStaticText();
  for (const fn of langHooks) { try { fn(); } catch (e) { console.warn('lang hook', e); } }
  if (nx.setLang) nx.setLang(I18N.lang);
  if (!silent && typeof saveSoon === 'function') saveSoon();
}
