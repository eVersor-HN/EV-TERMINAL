# What's New in TERMINAL

Built forward. Tracked clearly. Newest first.

---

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
