'use strict';
const { app, BrowserWindow, ipcMain, shell, clipboard, dialog, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
const path = require('path');
const fs = require('fs');
const os = require('os');
const pty = require('@lydell/node-pty');

// ---------- paths ----------
app.setName('Terminal');
{
  // data lives in %APPDATA%\Terminal (migrated once from the old NXTerm folder)
  const appData = app.getPath('appData');
  const dir = path.join(appData, 'Terminal');
  const old = path.join(appData, 'NXTerm');
  if (!fs.existsSync(path.join(dir, 'state.json')) && fs.existsSync(path.join(old, 'state.json'))) {
    try { fs.cpSync(old, dir, { recursive: true }); } catch {}
  }
  app.setPath('userData', dir);
}
const DATA = app.getPath('userData');
const STATE_FILE = path.join(DATA, 'state.json');
const WIN_FILE = path.join(DATA, 'window.json');
const HIST_DIR = path.join(DATA, 'history');
const ARCHIVE_DIR = path.join(DATA, 'archive');
const WALL_DIR = path.join(DATA, 'wallpapers');
const FONT_DIR = path.join(DATA, 'fonts');
for (const d of [DATA, HIST_DIR, ARCHIVE_DIR, WALL_DIR, FONT_DIR]) fs.mkdirSync(d, { recursive: true });

if (!app.requestSingleInstanceLock()) { app.quit(); }

// nxwall://<file> serves images from the wallpapers folder only
protocol.registerSchemesAsPrivileged([
  { scheme: 'nxwall', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'nxfont', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);
const IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif'];
const FONT_EXT = ['ttf', 'otf', 'woff', 'woff2'];

let win = null;
let allowClose = false;
const ptys = new Map();

// ---------- helpers ----------
function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function writeJSONAtomic(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  if (fs.existsSync(file)) { try { fs.copyFileSync(file, file + '.bak'); } catch {} }
  fs.renameSync(tmp, file);
}
const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } };
const safeId = (id) => String(id).replace(/[^a-zA-Z0-9_-]/g, '');

// ---------- shells ----------
function detectShells() {
  const sys = process.env.SystemRoot || 'C:\\Windows';
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const candidates = [
    { id: 'pwsh', label: 'PowerShell 7', short: 'PS7', kind: 'ps', file: path.join(pf, 'PowerShell', '7', 'pwsh.exe') },
    { id: 'powershell', label: 'Windows PowerShell', short: 'PS', kind: 'ps', file: path.join(sys, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') },
    { id: 'cmd', label: 'Command Prompt', short: 'CMD', kind: 'cmd', file: path.join(sys, 'System32', 'cmd.exe') },
    { id: 'gitbash', label: 'Git Bash', short: 'BASH', kind: 'bash', file: path.join(pf, 'Git', 'bin', 'bash.exe') },
    { id: 'wsl', label: 'WSL', short: 'WSL', kind: 'wsl', file: path.join(sys, 'System32', 'wsl.exe') },
  ];
  return candidates.filter((c) => exists(c.file));
}
const SHELLS = detectShells();

function psQuote(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }

function buildSpawn(sh, id) {
  const env = { ...process.env, TERM_PROGRAM: 'Terminal', COLORTERM: 'truecolor' };
  const histBase = path.join(HIST_DIR, safeId(id));
  switch (sh.kind) {
    case 'ps': {
      const script = [
        `try { Set-PSReadLineOption -HistorySavePath ${psQuote(histBase + '.ps.txt')} } catch {}`,
        '$global:__nxPrompt = $function:prompt',
        'function global:prompt {',
        '  $l = $executionContext.SessionState.Path.CurrentLocation',
        "  if ($l.Provider.Name -eq 'FileSystem') { [Console]::Write(\"$([char]27)]9;9;`\"$($l.ProviderPath)`\"$([char]7)\") }",
        '  & $global:__nxPrompt',
        '}',
      ].join('\n');
      const enc = Buffer.from(script, 'utf16le').toString('base64');
      return { args: ['-NoLogo', '-NoExit', '-EncodedCommand', enc], env };
    }
    case 'cmd':
      env.PROMPT = '$e]9;9;$P$e\\$P$G';
      return { args: [], env };
    case 'bash':
      env.HISTFILE = (histBase + '.bash_history').replace(/\\/g, '/');
      env.PROMPT_COMMAND = 'history -a; printf "\\033]9;9;\\"%s\\"\\007" "$(pwd -W 2>/dev/null || pwd)"';
      env.CHERE_INVOKING = '1';
      return { args: ['--login', '-i'], env };
    default:
      return { args: [], env };
  }
}

// ---------- pty data batching ----------
const pending = new Map();
let flushTimer = null;
function flush() {
  flushTimer = null;
  if (!win || win.isDestroyed()) { pending.clear(); return; }
  for (const [id, d] of pending) win.webContents.send('pty:data', id, d);
  pending.clear();
}
function queue(id, d) {
  pending.set(id, (pending.get(id) || '') + d);
  if (!flushTimer) flushTimer = setTimeout(flush, 4);
}

// ---------- window ----------
function createWindow() {
  const saved = readJSON(WIN_FILE) || {};
  win = new BrowserWindow({
    width: saved.width || 1280,
    height: saved.height || 780,
    x: saved.x, y: saved.y,
    minWidth: 720, minHeight: 420,
    frame: false,
    backgroundColor: '#07070b',
    show: false,
    title: 'Terminal',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  if (saved.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.setMenu(null);
  // allow the Local Font Access API (list installed fonts in settings)
  win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'local-fonts'));
  win.webContents.session.setPermissionCheckHandler((_wc, perm) => perm === 'local-fonts');

  // block navigation / new windows
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.on('maximize', () => win.webContents.send('win:maximized', true));
  win.on('unmaximize', () => win.webContents.send('win:maximized', false));

  win.on('close', (e) => {
    if (!allowClose) {
      e.preventDefault();
      win.webContents.send('app:request-close');
      return;
    }
    const b = win.getNormalBounds();
    try { writeJSONAtomic(WIN_FILE, { ...b, maximized: win.isMaximized() }); } catch {}
  });
  win.on('closed', () => { win = null; });

  // dev smoke test: NX_SMOKE=<png path> -> log renderer console, screenshot, quit
  if (process.env.NX_SMOKE && !app.isPackaged) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.level, e.message));
    if (process.env.NX_SMOKE_CMD) setTimeout(() => { for (const p of ptys.values()) p.write(process.env.NX_SMOKE_CMD + '\r'); }, 3500);
    win.webContents.on('did-finish-load', () => setTimeout(async () => {
      if (process.env.NX_SMOKE_JS) { await win.webContents.executeJavaScript(process.env.NX_SMOKE_JS).catch(e => console.log(e)); await new Promise(r => setTimeout(r, 800)); }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.NX_SMOKE, img.toPNG());
      allowClose = true; app.quit();
    }, 11000));
  }
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  const serve = (dir) => (req) => {
    const name = path.basename(decodeURIComponent(new URL(req.url).hostname || new URL(req.url).pathname));
    const file = path.join(dir, name);
    if (!exists(file)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  };
  protocol.handle('nxwall', serve(WALL_DIR));
  protocol.handle('nxfont', serve(FONT_DIR));
  createWindow();
});
app.on('window-all-closed', () => {
  for (const p of ptys.values()) { try { p.kill(); } catch {} }
  ptys.clear();
  app.quit();
});

// ---------- IPC ----------
ipcMain.handle('shells', () => SHELLS.map(({ id, label, short, kind }) => ({ id, label, short, kind })));

ipcMain.handle('pty:create', (_e, { id, shellId, cwd, cols, rows }) => {
  const sh = SHELLS.find((s) => s.id === shellId) || SHELLS[0];
  if (!sh) return { error: 'Keine Shell gefunden.' };
  if (ptys.has(id)) { try { ptys.get(id).kill(); } catch {} ptys.delete(id); }
  const { args, env } = buildSpawn(sh, id);
  let dir = cwd && exists(cwd) ? cwd : os.homedir();
  try {
    const p = pty.spawn(sh.file, args, {
      name: 'xterm-256color',
      cols: Math.max(2, cols | 0 || 80),
      rows: Math.max(2, rows | 0 || 24),
      cwd: dir,
      env,
      useConpty: true,
      conptyInheritCursor: true,
    });
    ptys.set(id, p);
    p.onData((d) => queue(id, d));
    p.onExit(({ exitCode }) => {
      if (ptys.get(id) === p) ptys.delete(id);
      flush();
      if (win && !win.isDestroyed()) win.webContents.send('pty:exit', id, exitCode);
    });
    return { pid: p.pid, shellId: sh.id, cwd: dir };
  } catch (err) {
    return { error: String(err && err.message || err) };
  }
});

ipcMain.on('pty:write', (_e, id, d) => { const p = ptys.get(id); if (p) p.write(d); });
ipcMain.on('pty:resize', (_e, id, c, r) => { const p = ptys.get(id); if (p) { try { p.resize(Math.max(2, c), Math.max(2, r)); } catch {} } });
ipcMain.handle('pty:kill', (_e, id) => {
  const p = ptys.get(id);
  ptys.delete(id);
  if (p) { try { p.kill(); } catch {} }
  return true;
});

ipcMain.handle('state:load', () => readJSON(STATE_FILE) || readJSON(STATE_FILE + '.bak'));
ipcMain.handle('state:save', (_e, state) => { try { writeJSONAtomic(STATE_FILE, state); return true; } catch (e) { return String(e); } });

ipcMain.handle('archive:write', (_e, id, name, content) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fname = `${stamp}_${safeId(name) || 'session'}_${safeId(id)}.log`;
  try { fs.writeFileSync(path.join(ARCHIVE_DIR, fname), content || ''); } catch {}
  for (const ext of ['.ps.txt', '.bash_history']) {
    const h = path.join(HIST_DIR, safeId(id) + ext);
    if (exists(h)) { try { fs.renameSync(h, path.join(ARCHIVE_DIR, `${stamp}_${safeId(id)}${ext}`)); } catch {} }
  }
  return true;
});

ipcMain.handle('wall:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Wallpaper wählen',
    properties: ['openFile'],
    filters: [{ name: 'Bilder', extensions: IMG_EXT }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const src = r.filePaths[0];
  const ext = path.extname(src).toLowerCase().replace('.', '');
  if (!IMG_EXT.includes(ext)) return null;
  const name = Date.now().toString(36) + '.' + ext;
  fs.copyFileSync(src, path.join(WALL_DIR, name));
  return name;
});
ipcMain.handle('wall:list', () => {
  try { return fs.readdirSync(WALL_DIR).filter((f) => IMG_EXT.includes(path.extname(f).slice(1).toLowerCase())); } catch { return []; }
});
ipcMain.handle('wall:delete', (_e, name) => {
  const f = path.join(WALL_DIR, path.basename(String(name)));
  try { fs.unlinkSync(f); } catch {}
  return true;
});

// ---------- fonts ----------
const fontFamilyOf = (file) => path.basename(file, path.extname(file)).replace(/[-_ ]?(regular|book|normal)$/i, '').replace(/[_]+/g, ' ').replace(/[^\w\- .]/g, '').trim() || 'Imported Font';
ipcMain.handle('font:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Schrift importieren',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Schriften', extensions: FONT_EXT }],
  });
  if (r.canceled) return [];
  const out = [];
  for (const src of r.filePaths) {
    const ext = path.extname(src).slice(1).toLowerCase();
    if (!FONT_EXT.includes(ext)) continue;
    // lowercase, url-safe file name (protocol host names are case-insensitive)
    const base = path.basename(src, path.extname(src)).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 60) || 'font';
    const name = base + '.' + ext;
    fs.copyFileSync(src, path.join(FONT_DIR, name));
    out.push({ file: name, family: fontFamilyOf(src) });
  }
  return out;
});
ipcMain.handle('font:list', () => {
  try { return fs.readdirSync(FONT_DIR).filter((f) => FONT_EXT.includes(path.extname(f).slice(1).toLowerCase())); } catch { return []; }
});
ipcMain.handle('font:delete', (_e, name) => {
  try { fs.unlinkSync(path.join(FONT_DIR, path.basename(String(name)))); } catch {}
  return true;
});
ipcMain.on('ui:zoom', (_e, f) => { if (win) win.webContents.setZoomFactor(Math.min(1.6, Math.max(0.7, Number(f) || 1))); });

ipcMain.handle('clip:read', () => clipboard.readText());
ipcMain.on('clip:write', (_e, t) => clipboard.writeText(String(t)));
ipcMain.on('open-external', (_e, url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); });
ipcMain.on('open-data-dir', () => shell.openPath(DATA));

ipcMain.on('win:minimize', () => win && win.minimize());
ipcMain.on('win:maximize', () => { if (!win) return; win.isMaximized() ? win.unmaximize() : win.maximize(); });
ipcMain.on('win:close', () => win && win.close());
ipcMain.on('app:close-confirmed', () => {
  allowClose = true;
  for (const p of ptys.values()) { try { p.kill(); } catch {} }
  ptys.clear();
  if (win) win.close();
});
