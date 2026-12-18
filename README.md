# TERMINAL

Nothing closes by accident. Everything comes back.

**Download:** [latest release (TERMINAL releases)](https://github.com/eVersor-HN/TERMINAL/releases/latest)
— grab `Terminal-vX.Y.Z-setup.exe` to install (Start menu + desktop shortcut), or
`Terminal-vX.Y.Z-portable.exe` to run it without installing.

![TERMINAL — sessions on the left, split panes on the right](docs/screenshot-main.png)

TERMINAL is a minimalist, cyberpunk-corpo terminal for Windows. Sessions live in
a list on the left, the normal tab view sits on the right — and there is no
little X on any tab. Terminating a session is a deliberate action from the
session list, and every close (session, pane or the whole window) asks for
confirmation first, with CANCEL as the default.

When you quit, every tab is saved: its scrollback, its working directory, its
split layout and its own command history. The next start reopens exactly what
you left.

------------------------------------------------------------
STATUS / LICENSE
------------------------------------------------------------

Open-source software licensed under the GNU General Public License v3.0.

Actively developed and daily-driven on Windows 11. Sessions, split panes,
persistence, themes, the theme editor, wallpapers and font import are done.
Running programs cannot survive a restart (no terminal can do that) — the
screen content, directory and history are restored and a fresh shell starts.

------------------------------------------------------------
SUPPORT THE PROJECT
------------------------------------------------------------

Ko-fi: https://ko-fi.com/eversorhn
PayPal: https://paypal.me/FAMarco
Bitcoin: `bc1qv92c3eyeqvhgfnez7spfd7v2aytkhpshsl65yv`

------------------------------------------------------------
LOCAL FIRST / PRIVATE BY DESIGN
------------------------------------------------------------

- Runs entirely on your machine. No backend, no server component.
- No account, no telemetry, no analytics, no update pings.
- The app itself makes no network connections. Links you click in the
  terminal open in your default browser.
- Everything is stored locally in `%APPDATA%\Terminal`.

------------------------------------------------------------
OFFICIAL SOURCE
------------------------------------------------------------

Author: eVersor-HN
Official repository: https://github.com/eVersor-HN/TERMINAL

------------------------------------------------------------
DOWNLOAD / INSTALL
------------------------------------------------------------

1. Open the [latest release](https://github.com/eVersor-HN/TERMINAL/releases/latest).
2. Download `Terminal-vX.Y.Z-setup.exe` (installer) or
   `Terminal-vX.Y.Z-portable.exe` (no install).
3. The builds are not code-signed, so Windows SmartScreen may warn on first
   start: click "More info" → "Run anyway".

------------------------------------------------------------
FEATURES
------------------------------------------------------------

CONTROL
- Session list on the left, tab strip on the right — tabs have no close button.
- Terminate sessions only from the list (⏻ KILL), always behind a confirmation.
- Closing the window (X, Alt+F4) asks first, then saves everything.
- Confirmation dialogs default to CANCEL: Enter cancels, Y confirms.
- A shell that exits stays visible; ENTER restarts it.
- Terminated sessions are archived (scrollback + history), not deleted.

WORKFLOW
- Split panes inside a tab: side by side (Ctrl+Shift+D) or stacked
  (Ctrl+Shift+E), as deep as you like.
- Drag dividers to resize, double-click a divider for 50/50.
- Alt+Arrow moves focus between panes; the active pane is marked subtly, and
  inactive panes can be dimmed anywhere from 0 to 100 % — pin single panes with
  ◉ to keep them lit.
- PowerShell 7, Windows PowerShell, CMD, Git Bash and WSL — whatever is
  installed.
- Drag & drop layout: reorder tabs and sessions, drag a tab onto a pane edge to
  merge it in as a split, drag a pane by its ⠿ grip somewhere else, onto another
  tab, or into the empty tab strip to make it its own tab.
- Take over shells from other terminals (⇲ ÜBERNEHMEN): visible text, title and
  folder come over as a new session.
- Drop a folder on the window to open a session there, drop files to paste
  their paths.
- Tab completion with a menu of all matches (PowerShell, Bash) and suggestions
  from your history while typing (PowerShell 7).
- Rename sessions by double-clicking them.
- Live working-directory tracking per pane.
- Search the scrollback (Ctrl+Shift+F), zoom a pane to full size
  (Ctrl+Shift+Z), right-click context menu.
- Warns before pasting several lines at once (each would run immediately).
- UTF-8 consoles: umlauts, €, emoji and CJK display correctly, also in
  nano, vim, git, node and Python.
- GPU rendering (WebGL) with automatic fallback.

- German and English interface (switch any time, help included).
- Profiles for any shell or program (SSH, Python, Node …) with arguments, folder, env vars,
  start command and color.
- Command durations and exit codes in the status bar, notification when long commands finish,
  jump between commands (Ctrl+Up / Ctrl+Down).
- Command palette, colored tabs, tab menu, reopen closed sessions, broadcast input to all panes.
- Global hotkey with quake mode, clickable file:line links that open in your editor.
- Font ligatures.
- Session recording to timestamped log files, private sessions that leave no trace.
- "Open in TERMINAL" in the Explorer, restart as administrator, settings export/import,
  update check.

PERSISTENCE
- Every tab and pane comes back after a restart: scrollback, directory,
  layout, divider positions.
- Per-pane command history (arrow-up) for PowerShell and Bash.
- Autosave every few seconds, so even a crash loses almost nothing.

LOOK
- 30 built-in themes: Cyberpunk, Corpo, Executive, Clinic, Dark, Light, OLED,
  Ghost, Neon Ice, Amber CRT, Phosphor, Toxic, Synthwave, Vaporwave,
  Neo Tokyo, Noir Rain, Blood Moon, Ember, Abyss, Polar, Solar Dusk,
  Solar Dawn, Vampire, Retro Earth, Monolith, Pastel Mocha, Paper, Rose Gold,
  Mainframe, Tactical.
- Theme editor: every interface color and all 16 terminal colors, glow and
  scanlines, live preview. Export and import themes as JSON.
- Syntax colors while typing (PowerShell) and a colored prompt with ADMIN
  marker and git branch (PowerShell, Bash, CMD). Follows the theme by default,
  every token individually adjustable, presets included.
- 18 animated background effects (Neuro-Links, Glitch, Data Rain, Radar,
  Circuit, Warp, Helix, Aurora …) inside the terminal area only, with
  visibility, speed, density and frame-rate controls; colors follow the theme
  or are set by hand.
- Wallpapers: your own images or 9 cyberpunk scenes painted in the theme colors (calm and action) that follow the
  active theme. Dim, blur, fit, and terminal-only or whole-window scope.
- Fonts: any installed font, or import your own `.ttf` / `.otf` / `.woff`.
  Size, line height, letter spacing, normal and bold weight, separate
  interface font, UI scaling, cursor style.

![Theme browser with 30 built-in themes](docs/screenshot-themes.png)

------------------------------------------------------------
KEYBOARD
------------------------------------------------------------

```
Ctrl+Shift+T        new session
Ctrl+Tab            next / previous session (with Shift)
Ctrl+Shift+D        split side by side
Ctrl+Shift+E        split stacked
Ctrl+Shift+Z        zoom the active pane (toggle)
Alt+Arrow           move focus between panes
Ctrl+Shift+W        close active pane / session (asks first)
Ctrl+C / Ctrl+V     copy (when text is selected) / paste
Ctrl+Shift+F        search the scrollback (case, word, regex)
Ctrl+Shift+A        select all, Ctrl+Shift+K clears the scrollback
Right click         copy selection, or paste (or a context menu)
Middle click        paste
Ctrl+Plus / Minus   font size, Ctrl+0 resets
Ctrl+Shift+Up/Down  UI scaling, Ctrl+Shift+Home resets
F11                 fullscreen
Ctrl+Shift+M        focus mode (only the terminal, no bars)
Ctrl+Shift+B        show / hide the session list
Ctrl+Shift+P        command palette
Ctrl+Shift+R        reopen the last closed session
Ctrl+Shift+N        rename the session
Ctrl+Shift+I        type into all panes of the session at once
Ctrl+Up / Down      jump to the previous / next command
Ctrl+Shift+L        start / stop recording the pane
Ctrl+Shift+Y        new private session
Tab / Shift+Tab     completion menu (all matches), forward / back
Ctrl+,              settings
```

Every shortcut can be reassigned or removed in ⚙ SETTINGS → INPUT, together
with the mouse: right-click action, middle click, copy on select, Ctrl+click
or plain click for links, scroll speed, word boundaries for double-click.

------------------------------------------------------------
BUILD FROM SOURCE
------------------------------------------------------------

Requirements: Node.js 20 or newer, Windows 10/11 x64.

```
git clone https://github.com/eVersor-HN/TERMINAL.git
cd TERMINAL
npm install
npm start          # run from source
npm run dist       # build setup + portable .exe into dist/
```

Stack: Electron, xterm.js, node-pty (ConPTY). No native build step is needed —
node-pty ships prebuilt Windows binaries.

------------------------------------------------------------
SECURITY / PRIVACY NOTES
------------------------------------------------------------

- Shells run with your normal user rights, exactly like any other terminal.
- ⇲ ÜBERNEHMEN reads another console's screen text and working directory via
  the Windows console API (same user only). It never injects input into the
  other process; it only ends it if you tick "Original danach beenden".
- The renderer is sandboxed with context isolation; it talks to the shells
  only through a small preload bridge.
- Stored locally in `%APPDATA%\Terminal`: session state (`state.json`),
  per-pane history, the archive of terminated sessions, imported wallpapers
  and fonts. Delete that folder to reset everything.
- Saved scrollback can contain anything that was printed in a terminal,
  including secrets you echoed. Treat the data folder accordingly.
- No user data is collected, stored remotely, or transmitted.

------------------------------------------------------------
SYSTEM REQUIREMENTS
------------------------------------------------------------

- Windows 10 (1809) or Windows 11, x64.
- No GPU or special hardware requirement.
