# What's New in TERMINAL

Built forward. Tracked clearly. Newest first.

---

## 1.4.0 — 2026-12-12

NEW

- 20 animated background effects (⚙ CONFIG → FX): Neuro-Links, Glitch, Data Rain, Scan Sweep,
  Hex Grid, Horizon Grid, Radar, Circuit, Embers, Warp, Static, Oscilloscope, Orbits, Helix,
  Pulse Rings, Binary Stream, Data Packets, Laser Grid, Equalizer, Aurora.
- Visibility, speed, density and frame rate are adjustable. Colors follow the active theme by
  default and can be overridden.
- Effects run only inside the terminal area, behind the text, and pause while the window is
  minimized.

## 1.3.0 — 2026-12-12

NEW

- Tab completion menu: Tab shows every match (commands, parameters, paths, variables) to pick from,
  Shift+Tab goes back — PowerShell and Bash. Switchable to classic cycling.
- Suggestions while typing from your history, inline (→ accepts) or as a list (PowerShell 7).
- Case-insensitive completion for Bash (switchable).
- All in ⚙ CONFIG → SYNTAX → TAB-VERVOLLSTÄNDIGUNG; changes apply at the next prompt.

## 1.2.0 — 2026-12-12

NEW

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

NEW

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

CHANGED

- Renamed to TERMINAL. Data moved to `%APPDATA%\Terminal`; existing sessions are migrated
  automatically on first start.
- Restarting without typing in a session no longer stacks "restored" markers.

## 1.0.0 — 2026-12-12

NEW

- Session list on the left, tab strip on the right — tabs have no close button.
- Sessions are terminated only from the list, and every close asks for confirmation first.
- All tabs reopen after a restart with scrollback, working directory and per-tab command history.
- Terminated sessions are archived instead of deleted.
- Themes: Cyberpunk, Corpo, Dark, Light, OLED, Neon Ice, Amber CRT.
- PowerShell 7, Windows PowerShell, CMD, Git Bash and WSL support.
