# EV-TERMINAL

Terminal for Windows. Persistent sessions, split panes, profiles, session recording, 32 themes with editor. Offline, no account, no telemetry. GPL-3.0.

Version 2.0.0 · Windows 10/11 x64 · GPL-3.0 · active

![EV-TERMINAL](docs/screenshot-main.png)

## Download

[Latest release](https://github.com/eVersor-HN/EV-TERMINAL/releases/latest)

1. Download `EV-TERMINAL-2.0.0-setup.exe` (installer, Start menu and desktop shortcut) or `EV-TERMINAL-2.0.0-portable.exe` (no installation).
2. Start the file. The builds are not code-signed; SmartScreen asks on first start: "More info" → "Run anyway".
3. Updating: install the new version over the old one. Sessions and settings are kept, also from TERMINAL 1.x.

## Verify

```
166b3db1ae037180373d12b22977007c1cc66aaa397349c297873d957902b740  EV-TERMINAL-2.0.0-setup.exe
52c8d47f2a9cfadf145a3ed0535f86515a7ecacf305daca2fefb929874709dd5  EV-TERMINAL-2.0.0-portable.exe
```

```
Get-FileHash .\EV-TERMINAL-2.0.0-setup.exe -Algorithm SHA256
```

The hash must match. Reference: release notes and SHA256SUMS.txt.

## Features

### Sessions
- Session list on the left, tab strip on the right. Tabs have no close button.
- Sessions end only from the session list (KILL), always after confirmation. Confirmation dialogs default to CANCEL.
- Closing the window asks first, then saves all sessions.
- An exited shell stays visible; ENTER restarts it.
- Terminated sessions are archived with scrollback and history. Closed sessions can be reopened.
- Private sessions: content is not saved, not archived, and the shell writes no history.
- Session recording: each finished line of a pane is written with timestamp to a log file.
- Takeover of shells from other terminals: visible text, title and folder become a new session.

### Panes
- Split side by side or stacked, any depth. Drag dividers; double-click sets 50/50.
- Focus with Alt+Arrow. Inactive panes dimmable from 0 to 100 %; single panes can be pinned.
- Drag and drop: reorder tabs and sessions, merge a tab into a pane, move a pane to another tab or into its own tab.
- Zoom a pane to full size. Broadcast input to all panes of a session.

### Shell integration
- PowerShell 7, Windows PowerShell, CMD, Git Bash, WSL — whichever is installed.
- Profiles for any shell or program (SSH, Python, Node) with arguments, start folder, environment variables, start command and color.
- Completion menu with all matches (PowerShell, Bash). Suggestions from history while typing (PowerShell 7).
- Command duration and exit code in the status bar. Notification when long commands finish. Jump between commands.
- Live working directory per pane. Clickable `file:line` links open in the editor.
- Drop a folder to open a session there; drop files to paste their paths.
- Warning before pasting several lines.
- UTF-8 consoles: umlauts, €, emoji and CJK display correctly, also in nano, vim, git, node and Python.
- Command palette, colored tabs, global hotkey with quake mode.
- "Open in EV-TERMINAL" in the Explorer context menu. Restart as administrator with all sessions.

### Persistence
- After a restart every tab and pane returns: scrollback, directory, layout, divider positions.
- The last screen of a full-screen program (Claude Code, vim, less) is restored as history; the new prompt starts below it.
- Per-pane command history (PowerShell, Bash).
- Autosave with adjustable interval. The state is flushed to disk before it replaces the previous file; a `.bak` copy is kept.
- Export and import of all settings as JSON.

### Appearance
- 32 built-in themes. Default CORP RED (dark), light variant CORP RED LIGHT. Theme editor for all interface colors and the 16 terminal colors, glow and scanlines, live preview, JSON export and import.
- Syntax colors while typing (PowerShell). Colored prompt with ADMIN marker and git branch (PowerShell, Bash, CMD).
- 18 animated background effects inside the terminal area, marked CALM or ACTION, with visibility, speed, density and frame-rate controls.
- Wallpapers: own images or 9 scenes painted in the theme colors. Dim, blur, fit, terminal-only or whole window.
- Bundled IBM Plex Mono, IBM Plex Sans and Chakra Petch. Any installed font or imported `.ttf` / `.otf` / `.woff`. Size, line height, letter spacing, weights, separate interface font, UI scaling, cursor style, ligatures.
- German and English interface.
- GPU rendering (WebGL) with automatic fallback.

## Requirements

- Windows 10 (1809) or Windows 11, x64.
- No GPU requirement.

## Privacy

- Network: one update check per day against GitHub releases; can be turned off. No other connections. Links clicked in the terminal open in the default browser.
- Rights: shells run with normal user rights. Takeover reads another console's text and directory through the Windows console API (same user only) and never injects input.
- Renderer sandboxed with context isolation; access to shells only through a preload bridge.
- Storage: `%APPDATA%\Terminal` — session state, per-pane history, archive, recordings, imported wallpapers and fonts. Deleting the folder resets everything.
- Saved scrollback contains everything printed in a terminal, including secrets. Private sessions are not saved.

## Limitations

- Running programs do not survive a restart. Screen content, directory and history are restored; a new shell starts.
- Builds are not code-signed.
- Sixel images are not supported.
- Git Bash: pasting several KB into a program that reads raw input (e.g. `cat > file`) can lose data. ConPTY/MSYS limit; PowerShell and CMD are not affected.

## Controls

```
Ctrl+Shift+T        new session
Ctrl+Tab            next / previous session (with Shift)
Ctrl+Shift+D        split side by side
Ctrl+Shift+E        split stacked
Ctrl+Shift+Z        zoom active pane
Alt+Arrow           move focus between panes
Ctrl+Shift+W        close active pane / session (with confirmation)
Ctrl+C / Ctrl+V     copy (with selection) / paste
Ctrl+Shift+F        search scrollback (case, word, regex)
Ctrl+Shift+A        select all
Ctrl+Shift+K        clear scrollback
Right click         copy selection, paste or context menu
Middle click        paste
Ctrl+Plus / Minus   font size, Ctrl+0 resets
Ctrl+Shift+Up/Down  UI scaling, Ctrl+Shift+Home resets
F11                 fullscreen
Ctrl+Shift+M        focus mode
Ctrl+Shift+B        show / hide session list
Ctrl+Shift+P        command palette
Ctrl+Shift+R        reopen last closed session
Ctrl+Shift+N        rename session
Ctrl+Shift+I        input to all panes of the session
Ctrl+Up / Down      previous / next command
Ctrl+Shift+L        start / stop recording
Ctrl+Shift+Y        new private session
Tab / Shift+Tab     completion menu
Ctrl+,              settings
```

All shortcuts and mouse actions can be reassigned in SETTINGS → INPUT.

## Build

Node.js 20 or newer, Windows 10/11 x64.

```
git clone https://github.com/eVersor-HN/EV-TERMINAL.git
cd EV-TERMINAL
npm install
npm start          # run from source
npm run icon       # build/icon.png and build/icon.ico
npm run dist       # setup and portable .exe into dist/
```

## Architecture

- Electron main process: window, session state, persistence, ConPTY via node-pty (prebuilt binaries, no native build step).
- Renderer: xterm.js with fit, search, serialize, unicode11, web-links and WebGL addons.
- Preload bridge as the only channel between renderer and shells.

## License

GPL-3.0. See LICENSE. Third-party components: THIRD_PARTY_NOTICES.md.

Support: Ko-fi ko-fi.com/eversorhn · PayPal paypal.me/FAMarco · Bitcoin bc1qv92c3eyeqvhgfnez7spfd7v2aytkhpshsl65yv
