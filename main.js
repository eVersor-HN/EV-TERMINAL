'use strict';
const { app, BrowserWindow, ipcMain, shell, clipboard, dialog, protocol, net, screen, globalShortcut } = require('electron');
const { pathToFileURL } = require('url');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');
const pty = require('@lydell/node-pty');

// ---------- paths ----------
app.setName('Terminal');
app.setAppUserModelId('app.terminal.desktop');   // needed for Windows notifications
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
const LOG_DIR = path.join(DATA, 'logs');
const WALL_DIR = path.join(DATA, 'wallpapers');
const FONT_DIR = path.join(DATA, 'fonts');
for (const d of [DATA, HIST_DIR, ARCHIVE_DIR, WALL_DIR, FONT_DIR, LOG_DIR]) fs.mkdirSync(d, { recursive: true });

// folder to open (Explorer "Open in EV-TERMINAL" passes --cwd)
const argCwd = (argv) => { const i = argv.indexOf('--cwd'); return i >= 0 && argv[i + 1] ? argv[i + 1].replace(/"$/, '') : null; };
let primary = app.requestSingleInstanceLock();
if (!primary && process.argv.includes('--elevated-restart')) {
  const wait = new Int32Array(new SharedArrayBuffer(4));
  for (let i = 0; i < 40 && !primary; i++) { Atomics.wait(wait, 0, 0, 250); primary = app.requestSingleInstanceLock(); }
}
if (!primary) app.quit();

// nxwall://<file> serves images from the wallpapers folder only
protocol.registerSchemesAsPrivileged([
  { scheme: 'nxwall', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'nxfont', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);
const IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif'];
const FONT_EXT = ['ttf', 'otf', 'woff', 'woff2'];

let win = null;
let lang = 'de';
const T = (de, en) => (lang === 'en' ? en : de);
let allowClose = false;
const ptys = new Map();

// ---------- helpers ----------
function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function writeJSONAtomic(file, data) {
  const tmp = file + '.tmp';
  // write + fsync, then rename: after a power cut either the old or the new file is complete on disk
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, JSON.stringify(data)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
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

// ---------- syntax colors (written by the renderer, re-read by every shell at its next prompt) ----------
const SYN_PS = path.join(DATA, 'syntax.ps1');
const SYN_SH = path.join(DATA, 'syntax.sh');
let synCfg = null;
const sgr = (v, fb) => (typeof v === 'string' && /^[\d;]{1,40}$/.test(v) ? v : fb);

function writeIfChanged(file, content) {
  try { if (fs.readFileSync(file, 'utf8') === content) return; } catch {}
  fs.writeFileSync(file, content);
}

function writeSyntax(cfg) {
  synCfg = cfg && typeof cfg === 'object' ? cfg : null;
  const t = (synCfg && synCfg.tokens) || {};
  const p = (synCfg && synCfg.prompt) || {};
  const E = '$([char]27)';
  const psColors = Object.entries({
    Command: '93', Parameter: '90', String: '36', Variable: '92', Operator: '90', Keyword: '92', Number: '97',
    Type: '37', Member: '97', Comment: '32', Error: '91', Default: '39', InlinePrediction: '90', Emphasis: '96',
  }).map(([k, fb]) => `  '${k}' = "${E}[${sgr(t[k], fb)}m"`).join('\n');
  const colorPrompt = !!(synCfg && synCfg.colorPrompt);
  const git = !!(synCfg && synCfg.git);
  const c = (k, fb) => `${E}[${sgr(p[k], fb)}m`;
  const comp = { mode: 'menu', predict: 'inline', ignoreCase: true, ...((cfg && cfg.complete) || {}) };
  const ps = [
    '# generated by EV-TERMINAL — do not edit, use ⚙ CONFIG → SYNTAX',
    '$__c = @{',
    psColors,
    '}',
    'foreach ($k in $__c.Keys) { try { Set-PSReadLineOption -Colors @{ $k = $__c[$k] } } catch {} }',
    // tab completion + history predictions (predictions need PSReadLine 2.1+, i.e. PowerShell 7)
    `try { Set-PSReadLineKeyHandler -Key Tab -Function ${comp.mode === 'cycle' ? 'TabCompleteNext' : 'MenuComplete'} } catch {}`,
    'try { Set-PSReadLineKeyHandler -Key Shift+Tab -Function ' + (comp.mode === 'cycle' ? 'TabCompletePrevious' : 'MenuComplete') + ' } catch {}',
    comp.predict === 'off' ? 'try { Set-PSReadLineOption -PredictionSource None } catch {}'
      : `try { Set-PSReadLineOption -PredictionSource History; Set-PSReadLineOption -PredictionViewStyle ${comp.predict === 'list' ? 'ListView' : 'InlineView'} } catch {}`,
    colorPrompt ? [
      '$global:NxPrompt = {',
      '  $l = $executionContext.SessionState.Path.CurrentLocation',
      `  $s = ''`,
      `  if ($global:__nxAdmin) { $s += "${c('admin', '1;91')}ADMIN${E}[0m " }`,
      `  $s += "${c('prefix', '90')}PS${E}[0m ${c('path', '1;94')}$l${E}[0m"`,
      git ? [
        '  if ($global:__nxHasGit -and $l.Provider.Name -eq \'FileSystem\') {',
        '    $d = $l.ProviderPath; while ($d -and -not (Test-Path -LiteralPath (Join-Path $d \'.git\'))) { $d = Split-Path $d -Parent }',
        '    if ($d) { $b = git branch --show-current 2>$null; if ($b) { $s += " ' + c('git', '35') + '($b)' + E + '[0m" } }',
        '  }',
      ].join('\n') : '',
      `  $s += "${c('symbol', '39')}" + ('>' * ($nestedPromptLevel + 1)) + "${E}[0m "`,
      '  $s',
      '}',
    ].join('\n') : '$global:NxPrompt = $null',
    '',
  ].join('\n');
  writeIfChanged(SYN_PS, ps);

  const b = (k, fb) => `\\[\\e[${sgr(p[k], fb)}m\\]`;
  const sh = [
    '# generated by EV-TERMINAL — do not edit, use ⚙ CONFIG → SYNTAX',
    '__nx_git() { local b; b=$(git branch --show-current 2>/dev/null) && [ -n "$b" ] && printf \' (%s)\' "$b"; }',
    "  bind 'set show-all-if-ambiguous on' 2>/dev/null; bind 'set colored-stats on' 2>/dev/null",
    `  bind 'set completion-ignore-case ${comp.ignoreCase ? 'on' : 'off'}' 2>/dev/null`,
    comp.mode === 'menu' ? "  bind 'TAB:menu-complete' 2>/dev/null; bind '\"\\e[Z\":menu-complete-backward' 2>/dev/null" : "  bind 'TAB:complete' 2>/dev/null",
    colorPrompt
      ? `PS1='${b('prefix', '90')}\\u@\\h\\[\\e[0m\\] ${b('path', '1;94')}\\w\\[\\e[0m\\]${git ? b('git', '35') + '$(__nx_git)\\[\\e[0m\\]' : ''} ${b('symbol', '39')}\\$\\[\\e[0m\\] '`
      : '',
    '',
  ].join('\n');
  writeIfChanged(SYN_SH, sh);
}

function buildSpawn(sh, id, priv) {
  const env = { ...process.env, TERM_PROGRAM: 'Terminal', COLORTERM: 'truecolor' };
  const histBase = path.join(HIST_DIR, safeId(id));
  switch (sh.kind) {
    case 'ps': {
      const script = [
        // UTF-8 console: native tools (nano, git, python …) show umlauts, €, – correctly
        'try { [Console]::InputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); $global:OutputEncoding = [Console]::OutputEncoding } catch {}',
        priv ? 'try { Set-PSReadLineOption -HistorySaveStyle SaveNothing } catch {}' : `try { Set-PSReadLineOption -HistorySavePath ${psQuote(histBase + '.ps.txt')} } catch {}`,
        `$global:__nxSynFile = ${psQuote(SYN_PS)}`,
        '$global:__nxSynT = $null',
        '$global:__nxAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)',
        '$global:__nxHasGit = [bool](Get-Command git -ErrorAction SilentlyContinue)',
        '$global:__nxPrompt = $function:prompt',
        // only replace the stock prompt; custom prompts (oh-my-posh, starship …) stay untouched
        "$global:__nxDefaultPrompt = $global:__nxPrompt.ToString() -match 'PS \\$\\(\\$executionContext\\.SessionState\\.Path\\.CurrentLocation\\)'",
        'function global:prompt {',
        '  $__ok = $?; $__ec = if ($__ok) { 0 } elseif ($global:LASTEXITCODE) { $global:LASTEXITCODE } else { 1 }',
        '  [Console]::Write("$([char]27)]133;D;$__ec$([char]7)$([char]27)]133;A$([char]7)")',
        '  $l = $executionContext.SessionState.Path.CurrentLocation',
        "  if ($l.Provider.Name -eq 'FileSystem') { [Console]::Write(\"$([char]27)]9;9;`\"$($l.ProviderPath)`\"$([char]7)\") }",
        '  if (Test-Path -LiteralPath $global:__nxSynFile) {',
        '    $t = (Get-Item -LiteralPath $global:__nxSynFile).LastWriteTimeUtc',
        '    if ($t -ne $global:__nxSynT) { $global:__nxSynT = $t; try { . ([ScriptBlock]::Create([IO.File]::ReadAllText($global:__nxSynFile))) } catch {} }',
        '  }',
        '  if ($global:__nxDefaultPrompt -and $global:NxPrompt) { $__p = (& $global:NxPrompt) } else { $__p = (& $global:__nxPrompt) }',
        '  "$(-join $__p)$([char]27)]133;B$([char]7)"',
        '}',
      ].join('\n');
      const enc = Buffer.from(script, 'utf16le').toString('base64');
      return { args: ['-NoLogo', '-NoExit', '-EncodedCommand', enc], env };
    }
    case 'cmd': {
      const p = (synCfg && synCfg.colorPrompt && synCfg.prompt) || null;
      env.PROMPT = '$e]133;D$e\\$e]133;A$e\\$e]9;9;$P$e\\' + (p
        ? `$e[${sgr(p.path, '1;94')}m$P$e[0m$e[${sgr(p.symbol, '39')}m$G$e[0m`
        : '$P$G') + '$e]133;B$e\\';
      return { args: ['/K', 'chcp 65001>nul'], env };
    }
    case 'bash': {
      env.HISTFILE = priv ? '/dev/null' : (histBase + '.bash_history').replace(/\\/g, '/');
      const syn = SYN_SH.replace(/\\/g, '/');
      env.PROMPT_COMMAND = `__nx_ec=$?; printf "\\033]133;D;%s\\007\\033]133;A\\007" "$__nx_ec"; history -a; [ -f "${syn}" ] && . "${syn}"; printf "\\033]9;9;\\"%s\\"\\007" "$(pwd -W 2>/dev/null || pwd)"; case "$PS1" in *'133;B'*) ;; *) PS1="$PS1"'\\[\\033]133;B\\007\\]';; esac`;
      env.CHERE_INVOKING = '1';
      return { args: ['--login', '-i'], env };
    }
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
  // forget the position if it is no longer on any screen (monitor unplugged, resolution changed)
  if (saved.x != null && saved.y != null) {
    const onScreen = screen.getAllDisplays().some(({ workArea: a }) =>
      saved.x + 100 > a.x && saved.x < a.x + a.width - 100 && saved.y >= a.y - 10 && saved.y < a.y + a.height - 60);
    if (!onScreen) { delete saved.x; delete saved.y; }
  }
  win = new BrowserWindow({
    width: saved.width || 1280,
    height: saved.height || 780,
    x: saved.x, y: saved.y,
    minWidth: 720, minHeight: 420,
    frame: false,
    backgroundColor: '#07070b',
    show: false,
    title: 'EV-TERMINAL',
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

  win.on('enter-full-screen', () => win.webContents.send('win:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('win:fullscreen', false));
  win.on('maximize', () => win.webContents.send('win:maximized', true));
  win.on('unmaximize', () => win.webContents.send('win:maximized', false));

  win.on('close', (e) => {
    if (!allowClose) {
      e.preventDefault();
      win.webContents.send('app:request-close');
      return;
    }
    const b = HK.quake && HK.normal ? HK.normal.bounds : win.getNormalBounds();
    try { writeJSONAtomic(WIN_FILE, { ...b, maximized: win.isMaximized() }); } catch {}
  });
  win.on('blur', () => { if (HK.quake && HK.shown && HK.hideOnBlur) { win.hide(); HK.shown = false; } });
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

app.on('second-instance', (_e, argv) => { const d = argCwd(argv); if (win && d) win.webContents.send('app:open-dir', d); if (win) { if (!win.isVisible()) win.show(); if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.whenReady().then(() => {
  if (!primary) return;   // a second launch only focuses the running window
  setTimeout(() => refreshExplorerEntry().catch(() => {}), 5000);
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

// ---------- profiles: custom programs / extra args / env ----------
const expandEnv = (s) => String(s || '').replace(/%([^%]+)%/g, (m, k) => process.env[k] ?? m);
const splitArgs = (s) => [...String(s || '').matchAll(/"([^"]*)"|(\S+)/g)].map((m) => (m[1] != null ? m[1] : m[2]));
function resolveExe(name) {
  const n = expandEnv(name).trim().replace(/^"|"$/g, '');
  if (!n) return null;
  if (path.isAbsolute(n)) return exists(n) ? n : null;
  const exts = /\.[a-z0-9]+$/i.test(n) ? [''] : ['.exe', '.com'];
  for (const dir of String(process.env.PATH || '').split(';').filter(Boolean)) {
    for (const ext of exts) { const f = path.join(expandEnv(dir), n + ext); if (exists(f)) return f; }
  }
  return null;
}
// real installed program? (the Microsoft Store 'python' stub in WindowsApps does not count)
ipcMain.handle('which', (_e, names) => Object.fromEntries((names || []).map((n) => { const f = resolveExe(n); return [n, !!f && !/\\WindowsApps\\/i.test(f)]; })));
const parseEnv = (txt) => Object.fromEntries(String(txt || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('='))
  .map((l) => [l.slice(0, l.indexOf('=')).trim(), expandEnv(l.slice(l.indexOf('=') + 1).trim())]));

ipcMain.handle('pty:create', (_e, { id, shellId, profile, cwd, cols, rows, priv }) => {
  const pr = profile && typeof profile === 'object' ? profile : null;
  let file, args, env, sh = null;
  if (pr && pr.base === 'custom') {
    file = resolveExe(pr.exe);
    if (!file) return { error: T(`Programm nicht gefunden: ${pr.exe || '?'} – installiert? Sonst im Profil den vollen Pfad zur .exe angeben.`, `Program not found: ${pr.exe || '?'} – installed? Otherwise enter the full path to the .exe in the profile.`) };
    args = splitArgs(expandEnv(pr.args));
    env = { ...process.env, TERM_PROGRAM: 'Terminal', COLORTERM: 'truecolor' };
  } else {
    sh = SHELLS.find((s) => s.id === ((pr && pr.base) || shellId)) || SHELLS[0];
    if (!sh) return { error: T('Keine Shell gefunden.', 'No shell found.') };
    ({ args, env } = buildSpawn(sh, id, !!priv));
    file = sh.file;
    if (pr && pr.args && sh.kind !== 'cmd') args = [...splitArgs(expandEnv(pr.args)), ...args];
  }
  if (pr && pr.env) Object.assign(env, parseEnv(pr.env));
  if (ptys.has(id)) { try { ptys.get(id).kill(); } catch {} ptys.delete(id); }
  const want = expandEnv(cwd);
  let dir = want && exists(want) ? want : os.homedir();
  try {
    const p = pty.spawn(file, args, {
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
      recLine(id, `[ exit ${exitCode} ]`);
      flush();
      if (win && !win.isDestroyed()) win.webContents.send('pty:exit', id, exitCode);
    });
    return { pid: p.pid, shellId: sh ? sh.id : 'custom', cwd: dir };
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
    title: T('Wallpaper wählen', 'Choose wallpaper'),
    properties: ['openFile'],
    filters: [{ name: T('Bilder', 'Images'), extensions: IMG_EXT }],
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
    title: T('Schrift importieren', 'Import font'),
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: T('Schriften', 'Fonts'), extensions: FONT_EXT }],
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
ipcMain.handle('sys:lang', () => { try { return app.getPreferredSystemLanguages()[0] || app.getLocale(); } catch { return app.getLocale(); } });
ipcMain.on('lang:set', (_e, l) => { lang = l === 'en' ? 'en' : 'de'; });
ipcMain.on('ui:zoom', (_e, f) => { if (win) win.webContents.setZoomFactor(Math.min(1.6, Math.max(0.7, Number(f) || 1))); });

// ---------- adopt sessions from other terminals ----------
const SHELL_EXE = { 'powershell.exe': 'powershell', 'pwsh.exe': 'pwsh', 'cmd.exe': 'cmd', 'bash.exe': 'gitbash', 'wsl.exe': 'wsl' };
const HOST_NAMES = { 'windowsterminal.exe': 'Windows Terminal', 'explorer.exe': 'Konsole', 'conhost.exe': 'Konsole', 'code.exe': 'VS Code', 'openconsole.exe': 'Konsole' };
function runPS(script, env = {}, timeout = 20000) {
  return new Promise((resolve) => {
    const enc = Buffer.from(script, 'utf16le').toString('base64');
    execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc],
      { windowsHide: true, timeout, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, ...env } },
      (err, stdout, stderr) => resolve({ err, stdout: String(stdout || ''), stderr: String(stderr || '') }));
  });
}
ipcMain.handle('adopt:list', async () => {
  const r = await runPS("Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine,@{n='Start';e={if($_.CreationDate){$_.CreationDate.ToString('o')}}} | ConvertTo-Json -Compress");
  let all;
  try { all = JSON.parse(r.stdout); } catch { return { error: T('Prozessliste konnte nicht gelesen werden.', 'Could not read the process list.') }; }
  const byPid = new Map(all.map((p) => [p.ProcessId, p]));
  const ours = new Set([process.pid, ...[...ptys.values()].map((p) => p.pid)]);
  const isOurs = (p) => { for (let i = 0, c = p; c && i < 64; i++, c = byPid.get(c.ParentProcessId)) if (ours.has(c.ProcessId)) return true; return false; };
  return all
    .filter((p) => SHELL_EXE[String(p.Name).toLowerCase()] && !isOurs(p))
    // only shells that sit directly in a terminal window (or whose launcher already exited);
    // skips background shells spawned by other tools (node, editors' tasks, nested shells …)
    .filter((p) => { const par = byPid.get(p.ParentProcessId); return !par || HOST_NAMES[String(par.Name).toLowerCase()]; })
    .map((p) => {
      const par = byPid.get(p.ParentProcessId);
      const pn = par ? String(par.Name).toLowerCase() : '';
      return {
        pid: p.ProcessId, name: p.Name, shellId: SHELL_EXE[String(p.Name).toLowerCase()],
        host: (HOST_NAMES[pn] || 'Konsole').replace('Konsole', T('Konsole', 'Console')), cmd: String(p.CommandLine || '').slice(0, 200), start: p.Start || null,
      };
    })
    .sort((a, b) => String(b.start).localeCompare(String(a.start)));
});
ipcMain.handle('adopt:read', async (_e, pid) => {
  const out = path.join(os.tmpdir(), 'nx-adopt-' + process.pid + '-' + Date.now() + '.json');
  const script = fs.readFileSync(path.join(__dirname, 'helpers', 'adopt.ps1'), 'utf8');
  const r = await runPS(script, { NX_PID: String(Number(pid) | 0), NX_OUT: out });
  try {
    const data = JSON.parse(fs.readFileSync(out, 'utf8').replace(/^\uFEFF/, ''));
    return data.text == null ? { error: T('Konsole nicht erreichbar (kein sichtbares Konsolenfenster oder keine Berechtigung).', 'Console not reachable (no visible console window or no permission).') } : data;
  } catch {
    return { error: (r.stderr || T('Auslesen fehlgeschlagen.', 'Reading failed.')).split('\n')[0].slice(0, 300) };
  } finally { try { fs.unlinkSync(out); } catch {} }
});
ipcMain.handle('adopt:kill', (_e, pid) => { try { process.kill(Number(pid)); return true; } catch { return false; } });
ipcMain.handle('fs:isdir', (_e, p) => { try { return fs.statSync(String(p)).isDirectory(); } catch { return false; } });

ipcMain.handle('syntax:write', (_e, cfg) => { try { writeSyntax(cfg); return true; } catch (e) { return String(e); } });

ipcMain.handle('clip:read', () => clipboard.readText());
ipcMain.on('clip:write', (_e, t) => clipboard.writeText(String(t)));
ipcMain.on('open-external', (_e, url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); });
ipcMain.on('open-data-dir', () => shell.openPath(DATA));

ipcMain.on('win:minimize', () => win && win.minimize());
ipcMain.on('win:maximize', () => { if (!win) return; win.isMaximized() ? win.unmaximize() : win.maximize(); });
ipcMain.on('win:close', () => win && win.close());
ipcMain.on('win:fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); });
ipcMain.on('app:close-confirmed', () => {
  allowClose = true;
  for (const p of ptys.values()) { try { p.kill(); } catch {} }
  ptys.clear();
  if (win) win.close();
});

// ---------- attention / notifications ----------
ipcMain.on('win:attention', () => { if (win && !win.isFocused()) win.flashFrame(true); });
ipcMain.on('win:focus', () => { if (!win) return; if (!win.isVisible()) win.show(); if (win.isMinimized()) win.restore(); win.focus(); win.flashFrame(false); });

// ---------- global hotkey (toggle window / quake drop-down) ----------
const HK = { mode: 'toggle', height: 50, hideOnBlur: false, quake: false, shown: false, normal: null };
const toAccel = (combo) => String(combo).replace(/\+\+$/, '+Plus').split('+').map((k) => ({ Ctrl: 'Control', Esc: 'Escape' }[k] || k)).join('+');
function leaveQuake() {
  if (!HK.quake || !win) return;
  HK.quake = false; HK.shown = false;
  win.setAlwaysOnTop(false);
  const n = HK.normal;
  if (n) { win.setBounds(n.bounds); if (n.max) win.maximize(); }
  win.show();
}
function enterQuake() {
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  if (!HK.quake) {
    HK.normal = { bounds: win.getNormalBounds(), max: win.isMaximized() };
    HK.quake = true;
    if (win.isFullScreen()) win.setFullScreen(false);
    if (win.isMaximized()) win.unmaximize();
  }
  const h = Math.max(300, Math.round(wa.height * HK.height / 100));
  const target = { x: wa.x, y: wa.y, width: wa.width, height: h };
  win.setAlwaysOnTop(true, 'floating');
  win.setBounds({ ...target, y: wa.y - h });
  win.show(); win.focus();
  let i = 0;
  const t = setInterval(() => { i++; if (!win) return clearInterval(t); win.setBounds({ ...target, y: Math.round(wa.y - h + (h * i) / 6) }); if (i >= 6) clearInterval(t); }, 12);
  HK.shown = true;
}
function hotkeyPressed() {
  if (!win) return;
  if (HK.mode === 'quake') {
    if (HK.quake && HK.shown && win.isVisible() && win.isFocused()) { win.hide(); HK.shown = false; return; }
    enterQuake();
    return;
  }
  if (win.isVisible() && !win.isMinimized() && win.isFocused()) win.minimize();
  else { if (!win.isVisible()) win.show(); if (win.isMinimized()) win.restore(); win.focus(); }
}
ipcMain.handle('hotkey:set', (_e, cfg) => {
  globalShortcut.unregisterAll();
  const c = cfg || {};
  HK.mode = c.mode === 'quake' ? 'quake' : 'toggle';
  HK.height = Math.min(100, Math.max(20, Number(c.height) || 50));
  HK.hideOnBlur = !!c.hideOnBlur;
  if (HK.mode !== 'quake') leaveQuake();
  if (!c.enabled || !c.combo) { leaveQuake(); return { ok: true }; }
  let ok = false;
  try { ok = globalShortcut.register(toAccel(c.combo), hotkeyPressed); } catch { ok = false; }
  return { ok };
});

// ---------- open file:line in an editor ----------
function detectEditors() {
  const L = process.env.LOCALAPPDATA || '', PF = process.env.ProgramFiles || 'C:\\Program Files', PF86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  return [
    { id: 'vscode', label: 'VS Code', exe: [path.join(L, 'Programs', 'Microsoft VS Code', 'Code.exe'), path.join(PF, 'Microsoft VS Code', 'Code.exe')], args: ['-g', '{file}:{line}:{col}'] },
    { id: 'cursor', label: 'Cursor', exe: [path.join(L, 'Programs', 'cursor', 'Cursor.exe')], args: ['-g', '{file}:{line}:{col}'] },
    { id: 'npp', label: 'Notepad++', exe: [path.join(PF, 'Notepad++', 'notepad++.exe'), path.join(PF86, 'Notepad++', 'notepad++.exe')], args: ['-n{line}', '-c{col}', '{file}'] },
  ].map((e) => ({ ...e, file: e.exe.find(exists) })).filter((e) => e.file);
}
ipcMain.handle('editors', () => detectEditors().map(({ id, label }) => ({ id, label })));
ipcMain.handle('open:file', async (_e, { file, line, col, cwd, editor, template }) => {
  let f = String(file || '').trim().replace(/^["']|["']$/g, '');
  if (/^[A-Za-z]:\//.test(f) || f.startsWith('./') || f.startsWith('../') || f.includes('/')) f = f.replace(/\//g, path.sep);
  const base = cwd && exists(expandEnv(cwd)) ? expandEnv(cwd) : os.homedir();
  if (!path.isAbsolute(f)) f = path.resolve(base, f);
  if (!exists(f)) return { error: 'notfound', file: f };
  if (fs.statSync(f).isDirectory()) { shell.openPath(f); return { ok: true, via: 'explorer' }; }
  const Ln = Math.max(1, Number(line) | 0 || 1), Cn = Math.max(1, Number(col) | 0 || 1);
  const fill = (a) => a.replace(/\{file\}/g, f).replace(/\{line\}/g, String(Ln)).replace(/\{col\}/g, String(Cn));
  const run = (exe, args) => { const c = spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: false }); c.on('error', () => {}); c.unref(); };
  if (editor === 'custom' && template) {
    const parts = splitArgs(template);
    const exe = resolveExe(parts[0]);
    if (!exe) return { error: 'editor', exe: parts[0] };
    run(exe, (parts.length > 1 ? parts.slice(1) : ['{file}']).map(fill));
    return { ok: true, via: path.basename(exe) };
  }
  if (editor !== 'default') {
    const eds = detectEditors();
    const e = editor === 'auto' || !editor ? eds[0] : eds.find((x) => x.id === editor);
    if (e) { run(e.file, e.args.map(fill)); return { ok: true, via: e.label }; }
  }
  const r = await shell.openPath(f);
  return r ? { error: r } : { ok: true, via: 'default' };
});

// ---------- session recording (plain text with timestamps, ANSI removed) ----------
const recs = new Map();   // pane id -> { fd, file }
const ANSI = /\x1b\[[0-9;?<>=]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[PX^_][^\x1b]*\x1b\\|\x1b[()][0-9A-Za-z]|\x1b[@-Z\\-_=>]/g;
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
// the renderer sends every finished screen line (after the shell has redrawn it), so the log reads like the screen
function recLine(id, text) {
  const r = recs.get(id);
  if (!r) return;
  try { fs.writeSync(r.fd, `[${stamp()}] ${String(text).replace(ANSI, '')}\n`); } catch {}
}
ipcMain.on('rec:line', (_e, id, text) => recLine(id, text));
ipcMain.handle('rec:start', (_e, id, name) => {
  if (recs.has(id)) return { ok: true, file: recs.get(id).file };
  const st = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const file = path.join(LOG_DIR, `${st}_${safeId(name) || 'session'}_${safeId(id).slice(-6)}.log`);
  try {
    const fd = fs.openSync(file, 'a');
    fs.writeSync(fd, `# EV-TERMINAL session log · ${name} · started ${stamp()}\n`);
    recs.set(id, { fd, file });
    return { ok: true, file };
  } catch (e) { return { error: String(e.message || e) }; }
});
ipcMain.handle('rec:stop', (_e, id) => { const r = recs.get(id); if (r) { try { fs.writeSync(r.fd, `\n# stopped ${stamp()}\n`); fs.closeSync(r.fd); } catch {} recs.delete(id); } return true; });
ipcMain.on('rec:dir', () => shell.openPath(LOG_DIR));
app.on('will-quit', () => { for (const r of recs.values()) { try { fs.writeSync(r.fd, `\n# closed ${stamp()}\n`); fs.closeSync(r.fd); } catch {} } });

// ---------- Windows integration: Explorer "Open in EV-TERMINAL" ----------
const REG_KEYS = ['HKCU\\Software\\Classes\\Directory\\shell\\TERMINAL', 'HKCU\\Software\\Classes\\Directory\\Background\\shell\\TERMINAL'];
const reg = (args) => new Promise((res) => execFile('reg.exe', args, { windowsHide: true }, (err, out) => res({ ok: !err, out: String(out || '') })));
const launchCmd = () => (app.isPackaged ? `"${process.execPath}"` : `"${process.execPath}" "${app.getAppPath()}"`);
ipcMain.handle('explorer:get', async () => (await reg(['query', REG_KEYS[0]])).ok);
ipcMain.handle('explorer:set', async (_e, on, label) => {
  for (const k of REG_KEYS) {
    if (!on) { await reg(['delete', k, '/f']); continue; }
    const arg = k.includes('Background') ? '%V' : '%1';
    const a = await reg(['add', k, '/ve', '/d', String(label || 'Open in EV-TERMINAL'), '/f']);
    await reg(['add', k, '/v', 'Icon', '/d', process.execPath, '/f']);
    const b = await reg(['add', k + '\\command', '/ve', '/d', `${launchCmd()} --cwd "${arg}"`, '/f']);
    if (!a.ok || !b.ok) return false;
  }
  return true;
});
// installed builds: refresh label and program path of an existing entry (rename, moved install folder)
async function refreshExplorerEntry() {
  if (!app.isPackaged || !(await reg(['query', REG_KEYS[0]])).ok) return;
  const st = readJSON(STATE_FILE) || {};
  const label = st.lang === 'en' ? 'Open in EV-TERMINAL' : 'In EV-TERMINAL öffnen';
  for (const k of REG_KEYS) {
    const arg = k.includes('Background') ? '%V' : '%1';
    await reg(['add', k, '/ve', '/d', label, '/f']);
    await reg(['add', k, '/v', 'Icon', '/d', process.execPath, '/f']);
    await reg(['add', k + '\\command', '/ve', '/d', `${launchCmd()} --cwd "${arg}"`, '/f']);
  }
}
ipcMain.handle('startup:dir', () => argCwd(process.argv));

// ---------- administrator ----------
ipcMain.handle('app:is-admin', () => new Promise((res) => execFile('net.exe', ['session'], { windowsHide: true }, (err) => res(!err))));
ipcMain.handle('app:restart-admin', () => new Promise((res) => {
  const args = app.isPackaged ? ['--elevated-restart'] : [app.getAppPath(), '--elevated-restart'];
  const ps = `Start-Process -FilePath ${psQuote(process.execPath)} -ArgumentList ${args.map(psQuote).join(',')} -Verb RunAs`;
  execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true }, (err) => res(err ? { error: 'cancelled' } : { ok: true }));
}));

// ---------- settings export / import ----------
ipcMain.handle('settings:export', async (_e, data) => {
  const r = await dialog.showSaveDialog(win, { title: T('Einstellungen exportieren', 'Export settings'), defaultPath: 'terminal-settings.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2));
  return r.filePath;
});
ipcMain.handle('settings:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: T('Einstellungen importieren', 'Import settings'), properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  try { return JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); } catch { return { error: 'invalid' }; }
});

// ---------- update check (GitHub releases) ----------
const APP_VERSION = (() => { try { return require('./package.json').version; } catch { return app.getVersion(); } })();
const cmpVer = (a, b) => { const x = String(a).replace(/^v/, '').split('.').map(Number), y = String(b).replace(/^v/, '').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
ipcMain.handle('update:check', async () => {
  try {
    const r = await net.fetch('https://api.github.com/repos/eVersor-HN/EV-TERMINAL/releases/latest', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'EV-TERMINAL-app' } });
    if (!r.ok) return { error: 'http ' + r.status, current: APP_VERSION };
    const j = await r.json();
    return { current: APP_VERSION, latest: String(j.tag_name || '').replace(/^v/, ''), url: j.html_url, newer: cmpVer(j.tag_name, APP_VERSION) > 0 };
  } catch (e) { return { error: String(e.message || e), current: APP_VERSION }; }
});
