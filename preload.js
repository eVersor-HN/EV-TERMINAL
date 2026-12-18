'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('nx', {
  shells: () => ipcRenderer.invoke('shells'),
  create: (opts) => ipcRenderer.invoke('pty:create', opts),
  write: (id, d) => ipcRenderer.send('pty:write', id, d),
  resize: (id, c, r) => ipcRenderer.send('pty:resize', id, c, r),
  kill: (id) => ipcRenderer.invoke('pty:kill', id),
  onData: (cb) => ipcRenderer.on('pty:data', (_e, id, d) => cb(id, d)),
  onExit: (cb) => ipcRenderer.on('pty:exit', (_e, id, code) => cb(id, code)),

  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (s) => ipcRenderer.invoke('state:save', s),
  archive: (id, name, content) => ipcRenderer.invoke('archive:write', id, name, content),

  adoptList: () => ipcRenderer.invoke('adopt:list'),
  adoptRead: (pid) => ipcRenderer.invoke('adopt:read', pid),
  adoptKill: (pid) => ipcRenderer.invoke('adopt:kill', pid),
  isDir: (p) => ipcRenderer.invoke('fs:isdir', p),
  pathForFile: (f) => { try { return webUtils.getPathForFile(f); } catch { return ''; } },

  syntaxWrite: (cfg) => ipcRenderer.invoke('syntax:write', cfg),
  fontPick: () => ipcRenderer.invoke('font:pick'),
  fontList: () => ipcRenderer.invoke('font:list'),
  fontDelete: (n) => ipcRenderer.invoke('font:delete', n),
  setZoom: (f) => ipcRenderer.send('ui:zoom', f),
  setLang: (l) => ipcRenderer.send('lang:set', l),
  sysLang: () => ipcRenderer.invoke('sys:lang'),
  attention: () => ipcRenderer.send('win:attention'),
  focusWindow: () => ipcRenderer.send('win:focus'),
  hotkeySet: (cfg) => ipcRenderer.invoke('hotkey:set', cfg),
  editors: () => ipcRenderer.invoke('editors'),
  which: (names) => ipcRenderer.invoke('which', names),
  openFile: (o) => ipcRenderer.invoke('open:file', o),

  wallPick: () => ipcRenderer.invoke('wall:pick'),
  wallList: () => ipcRenderer.invoke('wall:list'),
  wallDelete: (n) => ipcRenderer.invoke('wall:delete', n),

  clipRead: () => ipcRenderer.invoke('clip:read'),
  clipWrite: (t) => ipcRenderer.send('clip:write', t),
  openExternal: (u) => ipcRenderer.send('open-external', u),
  openDataDir: () => ipcRenderer.send('open-data-dir'),

  minimize: () => ipcRenderer.send('win:minimize'),
  maximize: () => ipcRenderer.send('win:maximize'),
  close: () => ipcRenderer.send('win:close'),
  onMaximized: (cb) => ipcRenderer.on('win:maximized', (_e, v) => cb(v)),
  fullscreen: () => ipcRenderer.send('win:fullscreen'),
  onFullscreen: (cb) => ipcRenderer.on('win:fullscreen', (_e, v) => cb(v)),
  onRequestClose: (cb) => ipcRenderer.on('app:request-close', () => cb()),
  closeConfirmed: () => ipcRenderer.send('app:close-confirmed'),
});
