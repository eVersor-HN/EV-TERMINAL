'use strict';
/*
 * Theme format (also used for custom themes):
 *   { label, light?, ui: { bg, panel, panel2, border, text, muted, accent, accent2, danger, ok, glow, scan },
 *     term: { background, foreground, cursor, cursorAccent, selectionBackground, black … brightWhite } }
 */
const ANSI_KEYS = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite'];
const UI_KEYS = ['bg', 'panel', 'panel2', 'border', 'text', 'muted', 'accent', 'accent2', 'danger', 'ok'];

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  return '#' + f + Math.round(a * 255).toString(16).padStart(2, '0');
}

// T(label, [bg, panel, panel2, border, text, muted, accent, accent2, danger, ok], 16 ansi colors, opts)
function T(label, ui, ansi, o = {}) {
  const u = Object.fromEntries(UI_KEYS.map((k, i) => [k, ui[i]]));
  u.glow = o.glow ? `0 0 12px ${hexA(u.accent, 0.35)}` : 'none';
  u.scan = o.scan ? 1 : 0;
  const term = {
    background: u.bg,
    foreground: o.fg || u.text,
    cursor: o.cursor || u.accent,
    cursorAccent: u.bg,
    selectionBackground: hexA(o.sel || u.accent, o.light ? 0.22 : 0.3),
  };
  ANSI_KEYS.forEach((k, i) => { term[k] = ansi[i]; });
  return { label, light: !!o.light, ui: u, term };
}

window.THEME_HELPERS = { ANSI_KEYS, UI_KEYS, hexA };

window.THEMES = {
  cyberpunk: T('CYBERPUNK',
    ['#0a0614', '#110a20', '#1a1030', '#2e1f4d', '#e6e1ff', '#7d70a8', '#fcee0a', '#ff2a6d', '#ff2a6d', '#05d9e8'],
    ['#1a1030', '#ff2a6d', '#00ff9f', '#fcee0a', '#4d7cff', '#d300c5', '#05d9e8', '#d1c8ff',
     '#5a4a85', '#ff5c8d', '#5effc0', '#fff566', '#7d9eff', '#f24bff', '#65f0fb', '#ffffff'], { glow: 1, scan: 1 }),
  corpo: T('CORPO',
    ['#0c0e11', '#12151a', '#191d24', '#262c35', '#d9dee5', '#6b7685', '#e8e8e8', '#d4202c', '#d4202c', '#8fb3d9'],
    ['#191d24', '#d4202c', '#7fa88a', '#c9a65b', '#6c8fb8', '#9a7fb0', '#7aa8b0', '#c5ccd5',
     '#4c5664', '#ef4a55', '#9cc7a7', '#e2c47e', '#8fb3d9', '#b99bd0', '#9ccbd3', '#ffffff'], { cursor: '#d4202c', sel: '#d4202c' }),
  executive: T('EXECUTIVE',
    ['#0b1220', '#0f182a', '#142036', '#22304a', '#dfe6f2', '#7083a3', '#d4af37', '#5b8def', '#e0565b', '#6cc2a0'],
    ['#142036', '#e0565b', '#6cc2a0', '#d4af37', '#5b8def', '#a07ee0', '#5bc0d8', '#c8d2e3',
     '#4a5d80', '#f07a7e', '#8ed8b9', '#ecc95c', '#86aaf5', '#bca0ee', '#86d6e8', '#ffffff']),
  clinic: T('CLINIC',
    ['#f7fafa', '#eef3f3', '#e2eaea', '#cbd8d8', '#1c2b2e', '#6d8285', '#00897b', '#00897b', '#c62828', '#00897b'],
    ['#1c2b2e', '#c62828', '#00796b', '#9e6a00', '#1565c0', '#7b1fa2', '#00838f', '#5f7275',
     '#455a5e', '#e53935', '#009688', '#bf8600', '#1e88e5', '#8e24aa', '#0097a7', '#8fa3a6'], { light: 1 }),
  dark: T('DARK',
    ['#111318', '#16191f', '#1d2128', '#2a2f38', '#d4d9e1', '#6e7785', '#4fd1c5', '#4fd1c5', '#f0656a', '#7bd88f'],
    ['#1d2128', '#f0656a', '#7bd88f', '#e5c07b', '#61afef', '#c678dd', '#4fd1c5', '#c8ccd4',
     '#5c6370', '#ff8a8f', '#9ee6ac', '#f0d399', '#8cc7ff', '#dc9eef', '#7ee8de', '#ffffff']),
  light: T('LIGHT',
    ['#f4f4f1', '#ebebe7', '#e0e0db', '#cfcfc8', '#1d2026', '#7a7d84', '#0a5cd6', '#0a5cd6', '#c62828', '#2e7d32'],
    ['#1d2026', '#c62828', '#2e7d32', '#a06800', '#0a5cd6', '#8e24aa', '#00838f', '#6b6e75',
     '#555861', '#e53935', '#43a047', '#c08000', '#1e74f0', '#ab47bc', '#0097a7', '#9a9da4'], { light: 1 }),
  oled: T('OLED',
    ['#000000', '#000000', '#0a0a0a', '#1a1a1a', '#d6d6d6', '#5c5c5c', '#ffffff', '#00d2ff', '#ff4d4d', '#00d2ff'],
    ['#000000', '#ff4d4d', '#4dff88', '#ffd24d', '#4da6ff', '#d24dff', '#00d2ff', '#cccccc',
     '#4d4d4d', '#ff8080', '#80ffaa', '#ffe080', '#80c0ff', '#e080ff', '#66e5ff', '#ffffff'], { sel: '#ffffff' }),
  ghost: T('GHOST',
    ['#0e0e0e', '#131313', '#1a1a1a', '#262626', '#cfcfcf', '#666666', '#f2f2f2', '#9a9a9a', '#e06c6c', '#bdbdbd'],
    ['#1a1a1a', '#bdbdbd', '#d6d6d6', '#e6e6e6', '#a6a6a6', '#b3b3b3', '#c4c4c4', '#cfcfcf',
     '#4a4a4a', '#d9d9d9', '#e6e6e6', '#f2f2f2', '#c2c2c2', '#cccccc', '#dedede', '#ffffff']),
  neonice: T('NEON ICE',
    ['#05121a', '#081a25', '#0c2330', '#143446', '#d5f4ff', '#5d8aa0', '#7df9ff', '#3d8bff', '#ff4f81', '#7df9ff'],
    ['#0c2330', '#ff4f81', '#5dffc4', '#ffe98a', '#3d8bff', '#b78bff', '#7df9ff', '#c2e3f0',
     '#3f6a80', '#ff7fa3', '#93ffd8', '#fff2b0', '#73adff', '#d0b3ff', '#b0fcff', '#ffffff'], { glow: 1, scan: 1 }),
  amber: T('AMBER CRT',
    ['#0f0a02', '#150e03', '#1e1505', '#3a2908', '#ffb000', '#8a6100', '#ffb000', '#ff7a00', '#ff5a1f', '#ffcc55'],
    ['#1e1505', '#ff5a1f', '#ffc23d', '#ffd27a', '#d99000', '#ff8f40', '#ffcc55', '#ffb000',
     '#6b4a00', '#ff7a45', '#ffd46b', '#ffe3a3', '#f0a500', '#ffab6b', '#ffdb80', '#fff0cc'], { glow: 1, scan: 1, cursor: '#ffcc55' }),
  matrix: T('PHOSPHOR',
    ['#020a04', '#04110a', '#071a0e', '#0f3a1c', '#33ff66', '#1d8a3c', '#33ff66', '#a6ff00', '#ff4040', '#33ff66'],
    ['#071a0e', '#5cff5c', '#33ff66', '#a6ff00', '#22cc55', '#66ff99', '#00ffaa', '#33ff66',
     '#1d6b34', '#88ff88', '#66ff99', '#ccff66', '#44ee77', '#99ffbb', '#66ffcc', '#ccffdd'], { glow: 1, scan: 1 }),
  toxic: T('TOXIC',
    ['#080a04', '#0d1006', '#131808', '#26300d', '#e4f5c8', '#7a8a55', '#b6ff00', '#ff00a8', '#ff3355', '#b6ff00'],
    ['#131808', '#ff3355', '#b6ff00', '#f5ff3d', '#3dd6ff', '#ff00a8', '#00ffc8', '#d8e8b8',
     '#4a5a26', '#ff6680', '#d0ff5c', '#faff85', '#80e6ff', '#ff5cc8', '#5cffde', '#ffffff'], { glow: 1 }),
  synthwave: T('SYNTHWAVE',
    ['#1a0b2e', '#221038', '#2c1546', '#44206b', '#f5e1ff', '#9a7ab8', '#ff6ec7', '#00e5ff', '#ff4d6d', '#72f1b8'],
    ['#2c1546', '#fe4450', '#72f1b8', '#fede5d', '#36a2ff', '#ff6ec7', '#00e5ff', '#e8d6ff',
     '#6b4a8f', '#ff7a84', '#9cf5cf', '#ffe98c', '#6bbcff', '#ff99d8', '#66efff', '#ffffff'], { glow: 1, scan: 1 }),
  vaporwave: T('VAPORWAVE',
    ['#1d1a2f', '#242038', '#2d2844', '#453d66', '#f0e6ff', '#9a8fc0', '#ff9de2', '#7af3ff', '#ff6b9a', '#a0ffcf'],
    ['#2d2844', '#ff6b9a', '#a0ffcf', '#fff59d', '#8fa8ff', '#ff9de2', '#7af3ff', '#e0d6f5',
     '#5e5585', '#ff94b7', '#c2ffe0', '#fffac2', '#b3c4ff', '#ffbfeb', '#a8f8ff', '#ffffff'], { glow: 1 }),
  neotokyo: T('NEO TOKYO',
    ['#1a1b26', '#1f2030', '#24283b', '#33384f', '#c0caf5', '#565f89', '#7aa2f7', '#bb9af7', '#f7768e', '#9ece6a'],
    ['#24283b', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#a9b1d6',
     '#414868', '#ff8fa3', '#b3e08a', '#ecc58c', '#9ab8ff', '#cdb3ff', '#a0dcff', '#c0caf5']),
  noir: T('NOIR RAIN',
    ['#0b1114', '#0f171b', '#142026', '#20323a', '#cfdde2', '#5f7a85', '#ff8c42', '#2ec4b6', '#ff5e5b', '#2ec4b6'],
    ['#142026', '#ff5e5b', '#2ec4b6', '#ff8c42', '#3a86ff', '#c77dff', '#4cc9f0', '#b8c9cf',
     '#3d5560', '#ff8583', '#5fd8cc', '#ffab73', '#6aa3ff', '#d9a3ff', '#7ed8f5', '#ffffff'], { glow: 1 }),
  bloodmoon: T('BLOOD MOON',
    ['#120607', '#1a090b', '#240d10', '#3d151a', '#f2d7d9', '#8a5a5f', '#ff2e3f', '#ff9e3d', '#ff2e3f', '#e8c070'],
    ['#240d10', '#ff2e3f', '#c9a14a', '#ff9e3d', '#a14f6e', '#d6456e', '#e07a7a', '#e6c8cb',
     '#5c2a30', '#ff5c69', '#ddbb6a', '#ffb86b', '#c0708e', '#ec6f92', '#f0a0a0', '#ffffff'], { glow: 1 }),
  ember: T('EMBER',
    ['#140d0a', '#1b120e', '#241813', '#3d2a20', '#f2e0d0', '#8f7462', '#ff7b25', '#ffc145', '#ff4b3e', '#c2d96b'],
    ['#241813', '#ff4b3e', '#c2d96b', '#ffc145', '#5e9fd6', '#d97eb3', '#6fc6c0', '#e8d3c2',
     '#5c4436', '#ff7a6e', '#d6e88f', '#ffd47a', '#86b9e3', '#e8a2cb', '#94d8d3', '#ffffff']),
  ocean: T('ABYSS',
    ['#04121f', '#071a2b', '#0b2338', '#143552', '#cfe6f7', '#5c84a3', '#00b4d8', '#48cae4', '#ff6b6b', '#52d1a0'],
    ['#0b2338', '#ff6b6b', '#52d1a0', '#ffd166', '#3a86ff', '#9d8cff', '#00b4d8', '#b8d4e8',
     '#3a5f7d', '#ff9494', '#7ee0bb', '#ffe08f', '#6ea6ff', '#bcb0ff', '#48cae4', '#ffffff']),
  polar: T('POLAR',
    ['#2e3440', '#323946', '#3b4252', '#4c566a', '#e5e9f0', '#7b88a1', '#88c0d0', '#81a1c1', '#bf616a', '#a3be8c'],
    ['#3b4252', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0', '#e5e9f0',
     '#4c566a', '#d0757e', '#b5cf9f', '#f0d8a5', '#94b4d4', '#c4a1be', '#8fbcbb', '#eceff4']),
  solardusk: T('SOLAR DUSK',
    ['#002b36', '#073642', '#0a3f4c', '#1a5563', '#93a1a1', '#586e75', '#b58900', '#2aa198', '#dc322f', '#859900'],
    ['#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#eee8d5',
     '#586e75', '#cb4b16', '#9bb000', '#d4a000', '#4ea3e0', '#6c71c4', '#3cc0b5', '#fdf6e3'], { fg: '#a3b1b1' }),
  solarlight: T('SOLAR DAWN',
    ['#fdf6e3', '#f5eedb', '#eee8d5', '#ddd6c1', '#586e75', '#93a1a1', '#268bd2', '#d33682', '#dc322f', '#859900'],
    ['#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#657b83',
     '#586e75', '#cb4b16', '#6c8000', '#9a7500', '#1a6fb0', '#6c71c4', '#1f8a82', '#93a1a1'], { light: 1 }),
  vampire: T('VAMPIRE',
    ['#1e1f29', '#23242f', '#2b2c3a', '#3d3f52', '#f8f8f2', '#6d6f8a', '#bd93f9', '#ff79c6', '#ff5555', '#50fa7b'],
    ['#21222c', '#ff5555', '#50fa7b', '#f1fa8c', '#bd93f9', '#ff79c6', '#8be9fd', '#f8f8f2',
     '#6272a4', '#ff6e6e', '#69ff94', '#ffffa5', '#d6acff', '#ff92df', '#a4ffff', '#ffffff']),
  retroearth: T('RETRO EARTH',
    ['#282828', '#2e2c2a', '#32302f', '#504945', '#ebdbb2', '#928374', '#fabd2f', '#fe8019', '#fb4934', '#b8bb26'],
    ['#32302f', '#cc241d', '#98971a', '#d79921', '#458588', '#b16286', '#689d6a', '#a89984',
     '#665c54', '#fb4934', '#b8bb26', '#fabd2f', '#83a598', '#d3869b', '#8ec07c', '#ebdbb2']),
  monolith: T('MONOLITH',
    ['#1f201b', '#25261f', '#2d2e27', '#45463c', '#f8f8f2', '#75715e', '#a6e22e', '#f92672', '#f92672', '#a6e22e'],
    ['#2d2e27', '#f92672', '#a6e22e', '#e6db74', '#66d9ef', '#ae81ff', '#a1efe4', '#f8f8f2',
     '#75715e', '#ff5c93', '#beed5f', '#f0e68c', '#8de3f5', '#c4a3ff', '#c0f5ef', '#f9f8f5']),
  mocha: T('PASTEL MOCHA',
    ['#1e1e2e', '#232334', '#2a2a3c', '#3d3d54', '#cdd6f4', '#7f849c', '#cba6f7', '#f5c2e7', '#f38ba8', '#a6e3a1'],
    ['#45475a', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#f5c2e7', '#94e2d5', '#bac2de',
     '#585b70', '#f5a3ba', '#bdebb9', '#fbe9c3', '#a6c6fb', '#f8d4ee', '#b0eade', '#a6adc8']),
  paper: T('PAPER',
    ['#f3ecdc', '#ebe3d0', '#e2d8c2', '#cfc3a8', '#3a3226', '#8a7e68', '#8b4513', '#2f5d8a', '#b3261e', '#4f7a28'],
    ['#3a3226', '#b3261e', '#4f7a28', '#8a6100', '#2f5d8a', '#7b3f8c', '#2a7a7a', '#6b604e',
     '#5c5242', '#d13b30', '#5f9130', '#a87700', '#3c74ab', '#965aa8', '#349494', '#9a8f7a'], { light: 1 }),
  rosegold: T('ROSE GOLD',
    ['#fbf3f1', '#f5e8e5', '#efdcd8', '#e0c4be', '#3d2b2b', '#9c7f7a', '#b76e79', '#c9a227', '#c0392b', '#5b8c5a'],
    ['#3d2b2b', '#c0392b', '#4f7d4e', '#a87e10', '#46699c', '#a8467a', '#3d8a8a', '#7a6560',
     '#5e4846', '#d9544a', '#5b8c5a', '#c9a227', '#5a80b5', '#b76e79', '#4aa0a0', '#a8918c'], { light: 1 }),
  mainframe: T('MAINFRAME',
    ['#001433', '#001a40', '#00224f', '#0a3a7a', '#d0e4ff', '#5a7fb5', '#4dd2ff', '#ffd84d', '#ff5c5c', '#5cff9d'],
    ['#00224f', '#ff5c5c', '#5cff9d', '#ffd84d', '#4d8dff', '#ff7ae0', '#4dd2ff', '#c2d8f5',
     '#2d5a99', '#ff8585', '#8cffbb', '#ffe37f', '#80adff', '#ff9eea', '#80e0ff', '#ffffff'], { scan: 1 }),
  military: T('TACTICAL',
    ['#0e110b', '#13170f', '#1a1f14', '#2f3824', '#d4dcc4', '#76825f', '#c4d36b', '#e8a33d', '#e0533d', '#9cb86b'],
    ['#1a1f14', '#e0533d', '#9cb86b', '#e8a33d', '#6f8fa8', '#a88cb0', '#7fb0a0', '#c2c9b2',
     '#4a5638', '#ec7a66', '#b8d18f', '#f0bd6b', '#93adc2', '#c2aac9', '#a0c9bb', '#eef2e6'], { scan: 1 }),
};

/* Procedural wallpapers: drawn with CSS from the active theme's colors, no image files needed. */
window.WALL_PRESETS = (() => {
  const a = (c, x) => hexA(c, x);
  return {
    grid: { label: 'NEON GRID', css: (u) =>
      `linear-gradient(${a(u.accent, 0.10)} 1px, transparent 1px) 0 0 / 42px 42px, ` +
      `linear-gradient(90deg, ${a(u.accent, 0.10)} 1px, transparent 1px) 0 0 / 42px 42px, ` +
      `radial-gradient(ellipse at 50% 115%, ${a(u.accent2, 0.38)}, transparent 60%), ${u.bg}` },
    horizon: { label: 'HORIZON', css: (u) =>
      `radial-gradient(circle at 50% 72%, ${a(u.accent, 0.55)} 0 9%, ${a(u.accent2, 0.22)} 9.4%, transparent 38%), ` +
      `linear-gradient(180deg, ${u.bg} 0%, ${a(u.accent2, 0.20)} 72%, ${u.bg} 100%)` },
    aurora: { label: 'AURORA', css: (u) =>
      `radial-gradient(ellipse at 18% 22%, ${a(u.accent, 0.26)}, transparent 50%), ` +
      `radial-gradient(ellipse at 82% 30%, ${a(u.accent2, 0.24)}, transparent 50%), ` +
      `radial-gradient(ellipse at 50% 95%, ${a(u.ok, 0.20)}, transparent 55%), ${u.bg}` },
    dots: { label: 'DOT MATRIX', css: (u) =>
      `radial-gradient(${a(u.muted, 0.35)} 1px, transparent 1.6px) 0 0 / 18px 18px, ` +
      `radial-gradient(circle at 85% 10%, ${a(u.accent, 0.16)}, transparent 50%), ${u.bg}` },
    hud: { label: 'HUD RINGS', css: (u) =>
      `repeating-radial-gradient(circle at 88% 88%, transparent 0 38px, ${a(u.accent, 0.12)} 38px 39px), ` +
      `radial-gradient(circle at 88% 88%, ${a(u.accent, 0.14)}, transparent 45%), ${u.bg}` },
    diagonal: { label: 'HAZARD LINES', css: (u) =>
      `repeating-linear-gradient(135deg, ${a(u.border, 0.7)} 0 1px, transparent 1px 14px), ` +
      `linear-gradient(180deg, transparent 60%, ${a(u.accent2, 0.12)}), ${u.bg}` },
    carbon: { label: 'CARBON', css: () =>
      'linear-gradient(27deg, #151515 5px, transparent 5px) 0 5px / 20px 20px, ' +
      'linear-gradient(207deg, #151515 5px, transparent 5px) 10px 0 / 20px 20px, ' +
      'linear-gradient(27deg, #222 5px, transparent 5px) 0 10px / 20px 20px, ' +
      'linear-gradient(207deg, #222 5px, transparent 5px) 10px 5px / 20px 20px, ' +
      'linear-gradient(90deg, #1b1b1b 10px, transparent 10px) 0 0 / 20px 20px, #131313' },
    blueprint: { label: 'BLUEPRINT', css: (u) =>
      `linear-gradient(${a(u.accent, 0.16)} 1px, transparent 1px) 0 0 / 100px 100px, ` +
      `linear-gradient(90deg, ${a(u.accent, 0.16)} 1px, transparent 1px) 0 0 / 100px 100px, ` +
      `linear-gradient(${a(u.accent, 0.07)} 1px, transparent 1px) 0 0 / 20px 20px, ` +
      `linear-gradient(90deg, ${a(u.accent, 0.07)} 1px, transparent 1px) 0 0 / 20px 20px, ${u.bg}` },
    sunset: { label: 'SYNTH SUN', css: (u) =>
      `repeating-linear-gradient(180deg, transparent 0 14px, ${u.bg} 14px 18px) 50% 100% / 34% 30% no-repeat, ` +
      `radial-gradient(circle at 50% 100%, ${a(u.accent, 0.75)} 0 15%, ${a(u.accent2, 0.55)} 15.3% 17%, transparent 17.3%) 50% 100% / 100% 100% no-repeat, ` +
      `linear-gradient(180deg, ${u.bg} 35%, ${a(u.accent2, 0.30)} 100%)` },
    stars: { label: 'STARFIELD', css: (u) =>
      [[23, 37, 1.3, u.text, 0.8], [131, 83, 1, u.text, 0.55], [71, 151, 1.6, u.accent, 0.85], [181, 173, 1, u.text, 0.5], [163, 19, 1.2, u.accent2, 0.7],
        [47, 109, 0.9, u.text, 0.45], [107, 191, 1.1, u.text, 0.6], [197, 61, 0.9, u.accent, 0.5], [9, 181, 1, u.text, 0.5], [143, 131, 1.4, u.text, 0.75]]
        .map(([x, y, r, c, o]) => `radial-gradient(${r + 1.4}px ${r + 1.4}px at ${x}px ${y}px, ${a(c, Math.min(1, o + 0.3))} 40%, transparent) 0 0 / 160px 160px`).join(', ') +
      `, radial-gradient(ellipse at 70% 30%, ${a(u.accent2, 0.14)}, transparent 60%), ${u.bg}` },
    topo: { label: 'TOPOGRAPHY', css: (u) =>
      `repeating-radial-gradient(ellipse at 25% 40%, transparent 0 22px, ${a(u.accent, 0.10)} 22px 23px), ` +
      `repeating-radial-gradient(ellipse at 80% 75%, transparent 0 30px, ${a(u.accent2, 0.09)} 30px 31px), ${u.bg}` },
    crt: { label: 'CRT GLOW', css: (u) =>
      `repeating-linear-gradient(0deg, ${a('#000000', 0.25)} 0 1px, transparent 1px 3px), ` +
      `radial-gradient(ellipse at 50% 50%, ${a(u.accent, 0.18)}, transparent 65%), ` +
      `radial-gradient(ellipse at 50% 50%, transparent 55%, ${a('#000000', 0.7)} 100%), ${u.bg}` },
    circuit: { label: 'CIRCUIT BOARD', css: (u) =>
      `radial-gradient(circle, ${a(u.accent, 0.35)} 2px, transparent 2.5px) 0 0 / 60px 60px, ` +
      `linear-gradient(90deg, transparent 29px, ${a(u.accent, 0.12)} 29px 31px, transparent 31px) 0 0 / 60px 120px, ` +
      `linear-gradient(0deg, transparent 29px, ${a(u.accent2, 0.10)} 29px 31px, transparent 31px) 30px 0 / 120px 60px, ${u.bg}` },
    plasma: { label: 'PLASMA', css: (u) =>
      `conic-gradient(from 210deg at 30% 60%, ${a(u.accent, 0.22)}, ${a(u.accent2, 0.22)}, ${a(u.ok, 0.18)}, ${a(u.accent, 0.22)}), ` +
      `radial-gradient(ellipse at 70% 20%, ${a(u.accent2, 0.25)}, transparent 55%), ${u.bg}` },
  };
})();
