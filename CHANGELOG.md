# Changelog

## 2.0.0 — 2026-12-20

### Changed

- Renamed to EV-TERMINAL; new default look.
- Default theme CORP RED (dark), light variant CORP RED LIGHT. A theme chosen earlier is kept.
- Bundled fonts: IBM Plex Mono for terminal and interface, IBM Plex Sans for dialogs and help, Chakra Petch for the wordmark. Fonts chosen earlier are kept.
- New app icon. Dialogs and session cards have one cut corner top right; buttons are square.
- Installer, shortcuts and release files are named EV-TERMINAL. Install folder, data folder `%APPDATA%\Terminal` and all settings are kept on update.
- The Explorer entry "Open in EV-TERMINAL" refreshes its label and program path at start.
- The update check uses the repository eVersor-HN/EV-TERMINAL.

### Fixed

- A session that was quit while a full-screen program ran (Claude Code, vim, less) restored that screen as the active screen: the new prompt appeared inside it, and the next full-screen program erased it. The screen is now restored as history and the prompt starts below it.
- Mouse tracking, bracketed paste and a hidden cursor of the program running at quit no longer carry over to the new shell.

## 1.9.0 — 2026-12-18

### Added

- Session recording (Ctrl+Shift+L or right-click): every finished line of a pane is written to a log file
  with a timestamp, exactly as it reads on screen – e.g. as evidence for pentest reports. ● REC on tab and
  status bar; optionally record every new session automatically.
- Private sessions (Ctrl+Shift+Y, tab menu, or a private profile): content is never saved or archived,
  not kept for reopen, and the shell writes no command history.
- "Open in TERMINAL" in the Explorer right-click menu for folders (SETTINGS → DISPLAY → SYSTEM).
- Restart as administrator with all sessions restored.
- Export and import of all settings (themes, look, keys, profiles …) as a JSON file.
- Update check against GitHub releases once a day (can be turned off); a green ⬆ button appears when a
  new version exists.
- Own colors for the wallpaper scenes.

### Removed

- Sixel images (too unreliable under Windows' ConPTY).
- Six plain effects (Scan Sweep, Oscilloscope, Equalizer, Pulse Rings, Binary Stream, Static); 18 remain.

## 1.8.0 — 2026-12-18

### Added

- New wallpapers: nine cyberpunk scenes painted in the colors of the active theme instead of simple
  gradients – calm: Neon Skyline, Night Rain, Neural Mesh, Deep Circuit, Kanji Alley; action: Glitch City,
  Data Storm, Hyperdrive, HUD Lock. Marked CALM / ACTION.
- Four new animated cyberpunk effects: Night City (skyline with flying cars), Rain on Glass (calm),
  Synapse Storm, Netrun (action). All 24 effects are marked CALM or ACTION.
- Saving survives power cuts: the state is flushed to disk before it replaces the old file (plus .bak).
  Autosave interval, on/off and the number of saved lines per pane are adjustable (SETTINGS → INPUT →
  SAVING), with SAVE NOW.

## 1.7.3 — 2026-12-18

### Fixed

- Renaming a session while the tab bar is hidden (focus mode) failed; it now opens a small name field.
- Panes that come back too small (e.g. reopening a session) are spread evenly faster.
- Profile templates only offer Python / Node when they are really installed (the Microsoft Store
  placeholder does not count); a missing program now says how to fix it.

## 1.7.2 — 2026-12-18

### Added

- ADOPT ALL: take over every open shell from Windows Terminal and other consoles at once, each as its
  own session (optionally closing the originals).
- Swap panes by drag & drop: drag a pane by its grip ⠿ onto the middle of another pane (⇄ SWAP) and
  the two trade places – e.g. bottom left with top right, also across sessions. Shells keep running.

## 1.7.1 — 2026-12-18

### Fixed

- Panes could still become tiny: dividers could be dragged to the edge and a narrow pane could then
  be split again and again. Now every pane keeps at least 20 × 5 characters – dividers stop there,
  splitting checks width and height, and dropping a dragged pane respects it too.
- If a pane gets too small anyway (smaller window, old saved layout), the space is spread evenly again
  automatically.

### Added

- ✕ on every pane (on mouse-over) closes exactly that pane.
- SPREAD EVENLY in the pane's right-click menu, the command palette and as an assignable shortcut.

## 1.7.0 — 2026-12-13

### Added

- Profiles (⚙ SETTINGS → PROFILES): any shell or program (python, ssh, node …) with arguments,
  start folder, environment variables, a start command typed after launch, and a color. Templates
  for SSH, Python, Node, PowerShell without profile and WSL. Start from the ▾ menu or the palette.
- Shell integration for PowerShell, Git Bash and CMD: the status bar shows the running time and the
  result of the last command (✓ / ✗ exit code). Jump between earlier commands with Ctrl+Up / Ctrl+Down.
- Windows notification when a long command finishes while you look elsewhere (threshold adjustable);
  clicking it jumps to the pane.
- Broadcast input (Ctrl+Shift+I): typing goes to all panes of a session at once.
- Tab menu on right-click: rename (Ctrl+Shift+N), color, duplicate, broadcast, terminate. Colored tabs
  and list entries.
- Command palette (Ctrl+Shift+P): search and run every action, session, profile, theme, effect and setting.
- Reopen closed sessions (Ctrl+Shift+R) with name, color, splits, folders and history; the last 10
  survive a restart.
- Global hotkey (off by default): bring TERMINAL up from anywhere, or as a quake console sliding in
  from the top.
- File links: `src\\app.js:42:7`, `main.py:10`, `Program.cs(12,5)` open in VS Code, Cursor,
  Notepad++, the Windows default app or a custom command, at that line.
- Font ligatures (e.g. Cascadia Code, Fira Code).
- Sixel images in the terminal (experimental, uses the bundled newer ConPTY).

### Changed

- Splitting stops when a pane would get smaller than 20 × 5 characters (with a note) instead of
  producing unusable slivers.

## 1.6.0 — 2026-12-13

### Added

- German and English: every label, button, tooltip, dialog, menu, message in the terminal and the
  whole help exist in both languages. Switch in ⚙ SETTINGS → DISPLAY → LANGUAGE; everything
  changes immediately. New installs follow the Windows display language, existing ones stay German.

### Changed

- German interface wording is consistent now (EINSTELLUNGEN, EINGABE, ANZEIGE, NEUE SESSION …).

## 1.5.0 — 2026-12-13

### Added

- ⚙ CONFIG → INPUT: every keyboard shortcut can be reassigned, added or removed (record by
  pressing the keys; a combo always belongs to one action). Mouse options: right-click action
  (smart / paste / context menu / nothing), middle-click paste, copy on select, link opening
  (Ctrl+click / click / never), scroll speed, word boundaries, bell (flash / sound / off),
  scrollback length, renderer (GPU / DOM).
- Search the scrollback: Ctrl+Shift+F, with match count, case, whole word and regex.
- Zoom a pane to full size and back: Ctrl+Shift+Z.
- Right-click context menu (copy, paste, select all, search, clear, split, zoom, close).
- Multi-line paste asks first, with a preview (each line would run immediately).
- Select all (Ctrl+Shift+A) and clear scrollback (Ctrl+Shift+K).
- GPU rendering via WebGL, with automatic fallback to DOM.
- Scroll arrows for the tab strip (◀ ▶) and the session list (▲ ▼), click or hold; the tab strip
  also has a visible scrollbar now.
- Real fullscreen with F11; the title bar slides in when the mouse touches the top edge.
- Focus mode (Ctrl+Shift+M): hides title bar, session list, tab bar and status bar – only the
  terminal is left. Together with F11 everything is gone.
- Collapsible session list (Ctrl+Shift+B, « / » buttons).
- Resize the bars with the mouse: session list width, title bar, tab bar and status bar height
  (double-click an edge = default). Can be locked in ⚙ CONFIG → DISPLAY → LEISTEN.
- ⚙ CONFIG → HILFE: every area, button and option explained, searchable, with a table of your
  current shortcuts.
- UI scaling by keyboard: Ctrl+Shift+Up / Down, Ctrl+Shift+Home resets (range 70–160 %).

### Changed

- The theme picker moved from the title bar into ⚙ CONFIG → THEMES.
- Status bar says SHELL AKTIV / SHELL BEENDET instead of ONLINE / TERMINATED.
- Links open with Ctrl+click by default (no accidental opening while selecting).

### Fixed

- nano, git, node and other tools showed ß, €, – as garbage in PowerShell and CMD: consoles now
  run in UTF-8.
- Emoji and CJK characters overlapped (correct Unicode 11 cell widths).
- With a background effect or wallpaper a second, grey scrollbar with arrows showed through.
- Light default scrollbars in settings and lists now follow the theme.
- A save requested while another was running could be dropped.
- The window could open off-screen after a monitor was disconnected.
- Git Bash paths are shown with backslashes like the other shells.
- Dragging the FX sliders no longer re-themes every terminal on each step.
- With many sessions the list grew out of the window and pushed NEW SESSION and the status bar
  off-screen.
- Startup could run before all scripts were loaded.
- GPU rendering recovers after a lost WebGL context instead of staying on the slower renderer.

## 1.4.0 — 2026-12-12

### Added

- 20 animated background effects (⚙ CONFIG → FX): Neuro-Links, Glitch, Data Rain, Scan Sweep,
  Hex Grid, Horizon Grid, Radar, Circuit, Embers, Warp, Static, Oscilloscope, Orbits, Helix,
  Pulse Rings, Binary Stream, Data Packets, Laser Grid, Equalizer, Aurora.
- Visibility, speed, density and frame rate are adjustable. Colors follow the active theme by
  default and can be overridden.
- Effects run only inside the terminal area, behind the text, and pause while the window is
  minimized.

## 1.3.0 — 2026-12-12

### Added

- Tab completion menu: Tab shows every match (commands, parameters, paths, variables) to pick from,
  Shift+Tab goes back — PowerShell and Bash. Switchable to classic cycling.
- Suggestions while typing from your history, inline (→ accepts) or as a list (PowerShell 7).
- Case-insensitive completion for Bash (switchable).
- All in ⚙ CONFIG → SYNTAX → TAB-VERVOLLSTÄNDIGUNG; changes apply at the next prompt.

## 1.2.0 — 2026-12-12

### Added

- Drag & drop layout: drag tabs or sessions to reorder them; drag a tab onto the edge of a pane to
  merge it in as a split; drag a pane by its ⠿ grip to another edge, onto another tab, or into the
  empty tab strip / session list to make it its own tab. Shells keep running.
- Syntax colors: commands, parameters, strings, variables, keywords, numbers, types, comments,
  errors and suggestions are colored while you type (PowerShell). Colored prompt with ADMIN marker
  and git branch (PowerShell, Bash; CMD path). Defaults follow the active theme; every part can be
  set individually, with presets THEME / NEON / MINIMAL / CLASSIC. Custom prompts (oh-my-posh,
  starship) are left alone.
- ⇲ ÜBERNEHMEN: take over a shell that is open in another terminal (Windows Terminal, classic
  console, VS Code). Its visible text, title and folder come over as a new session; optionally the
  original is closed. Running programs can't be moved between terminals.
- Dim inactive panes from 0 % (off) to 100 % (hidden) to focus on the active one
  (⚙ CONFIG → DISPLAY). Single panes can be pinned to stay lit with the ◉ button on hover, e.g. to
  keep two panes in view while the rest are dimmed.
- Drop a folder on the window to open a session there; drop files to paste their quoted paths;
  drop text to paste it.

## 1.1.0 — 2026-12-12

### Added

- Split panes inside a tab: side by side (Ctrl+Shift+D) or stacked (Ctrl+Shift+E). Drag the
  divider to resize, double-click it for 50/50, Alt+Arrow to move between panes. Layout and
  divider positions are saved and restored.
- The active pane is marked subtly (hairline accent frame, inactive panes slightly dimmed).
- 30 built-in themes (up from 7).
- Theme editor: every interface color and all 16 terminal colors, glow and scanlines, with live
  preview. Export / import themes as JSON.
- Wallpapers: your own images or 7 procedural backgrounds that follow the active theme, with dim,
  blur, fit and terminal-only / whole-window scope.
- Fonts: pick any installed font or import `.ttf` / `.otf` / `.woff`. Size, line height, letter
  spacing, normal and bold weight, separate interface font, UI scaling, cursor style.
- Settings panel (⚙ CONFIG or Ctrl+,).

### Changed

- Renamed to TERMINAL. Data moved to `%APPDATA%\Terminal`; existing sessions are migrated
  automatically on first start.
- Restarting without typing in a session no longer stacks "restored" markers.

## 1.0.0 — 2026-12-12

### Added

- Session list on the left, tab strip on the right — tabs have no close button.
- Sessions are terminated only from the list, and every close asks for confirmation first.
- All tabs reopen after a restart with scrollback, working directory and per-tab command history.
- Terminated sessions are archived instead of deleted.
- Themes: Cyberpunk, Corpo, Dark, Light, OLED, Neon Ice, Amber CRT.
- PowerShell 7, Windows PowerShell, CMD, Git Bash and WSL support.
