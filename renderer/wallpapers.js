'use strict';
/* global rgba, T */

/*
 * Static wallpapers: cyberpunk scenes painted on a canvas in the colors of the active theme.
 * Each scene is seeded, so it looks the same every time; it is rendered once per theme + size
 * and cached as an image. Mood: calm (ruhig) or action.
 *   draw(c, w, h, u, R)  c = 2D context, u = theme ui colors, R = seeded random 0..1
 */
const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (R, a, b) => a + R() * (b - a);
const KANA = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
const SIGNS = ['電脳', '夜市', '未来', '網', '酒', '薬', '電気', 'ネオン', '東京', '光', '夢', '零'];

function sky(c, w, h, u, glowY = 0.72) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, u.bg); g.addColorStop(glowY, rgba(u.accent2, 0.22)); g.addColorStop(1, u.bg);
  c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
// one row of buildings; returns the tops so later layers can sit in front
function buildings(c, w, h, u, R, { base, min, max, wMin, wMax, shade, windows, signs }) {
  let x = -20;
  while (x < w + 20) {
    const bw = between(R, wMin, wMax), bh = between(R, min, max) * h, top = base - bh;
    c.fillStyle = shade; c.fillRect(x, top, bw, bh + 2);
    if (R() < 0.35) { c.fillRect(x + bw * 0.45, top - bh * 0.12, 2, bh * 0.12); }                         // antenna
    if (R() < 0.25) { c.fillStyle = rgba(u.danger, 0.9); c.fillRect(x + bw * 0.45 - 1, top - bh * 0.12 - 2, 4, 3); c.fillStyle = shade; }
    if (windows) {
      for (let wy = top + 6; wy < base - 4; wy += 7) {
        for (let wx = x + 4; wx < x + bw - 4; wx += 6) {
          if (R() < windows) { c.fillStyle = rgba(R() < 0.7 ? u.accent : (R() < 0.5 ? u.ok : u.text), between(R, 0.18, 0.75)); c.fillRect(wx, wy, 3, 3); }
        }
      }
    }
    if (signs && R() < signs) {                                                                              // vertical neon sign
      const sx = x + between(R, 2, bw - 14), sy = top + between(R, 10, bh * 0.4), txt = SIGNS[Math.floor(R() * SIGNS.length)], col = R() < 0.5 ? u.accent2 : u.ok;
      c.save(); c.shadowColor = col; c.shadowBlur = 14; c.fillStyle = rgba(col, 0.9); c.font = 'bold 14px "Yu Gothic", "Meiryo", sans-serif';
      [...txt].forEach((ch, i) => c.fillText(ch, sx, sy + i * 16)); c.restore();
    }
    x += bw + between(R, 0, 6);
  }
}
function vignette(c, w, h, s = 0.75) {
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${s})`);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function scanlines(c, w, h, a = 0.18) { c.fillStyle = `rgba(0,0,0,${a})`; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); }

const WALL_SCENES = {
  /* ---------------- calm ---------------- */
  skyline: {
    label: 'NEON SKYLINE', mood: 'calm',
    draw(c, w, h, u, R) {
      sky(c, w, h, u, 0.7);
      const hg = c.createRadialGradient(w * 0.62, h * 0.7, 0, w * 0.62, h * 0.7, w * 0.55);
      hg.addColorStop(0, rgba(u.accent2, 0.35)); hg.addColorStop(1, rgba(u.accent2, 0)); c.fillStyle = hg; c.fillRect(0, 0, w, h);
      buildings(c, w, h, u, R, { base: h * 0.82, min: 0.18, max: 0.42, wMin: 30, wMax: 80, shade: rgba(u.panel2, 0.9), windows: 0.06 });
      buildings(c, w, h, u, R, { base: h * 0.9, min: 0.22, max: 0.55, wMin: 40, wMax: 110, shade: rgba(u.panel, 0.97), windows: 0.12, signs: 0.18 });
      buildings(c, w, h, u, R, { base: h + 4, min: 0.25, max: 0.62, wMin: 60, wMax: 160, shade: u.bg, windows: 0.05, signs: 0.12 });
      const fog = c.createLinearGradient(0, h * 0.6, 0, h); fog.addColorStop(0, 'rgba(0,0,0,0)'); fog.addColorStop(1, rgba(u.accent, 0.08));
      c.fillStyle = fog; c.fillRect(0, h * 0.6, w, h * 0.4);
      vignette(c, w, h, 0.55);
    },
  },
  rain: {
    label: 'NIGHT RAIN', mood: 'calm',
    draw(c, w, h, u, R) {
      c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
      c.save(); c.filter = 'blur(10px)';
      for (let i = 0; i < 70; i++) {                                                                          // out-of-focus neon lights
        const x = R() * w, y = between(R, h * 0.25, h * 0.95), r = between(R, 8, 46), col = [u.accent, u.accent2, u.ok, u.text][Math.floor(R() * 4)];
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, between(R, 0.25, 0.6))); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
      c.restore();
      c.lineWidth = 1;
      for (let i = 0; i < 900; i++) {                                                                         // rain streaks
        const x = R() * w, y = R() * h, l = between(R, 8, 26);
        c.strokeStyle = `rgba(255,255,255,${between(R, 0.04, 0.16)})`;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.18, y + l); c.stroke();
      }
      const wet = c.createLinearGradient(0, h * 0.8, 0, h); wet.addColorStop(0, 'rgba(0,0,0,0)'); wet.addColorStop(1, rgba(u.accent2, 0.12));
      c.fillStyle = wet; c.fillRect(0, h * 0.8, w, h * 0.2);
      vignette(c, w, h, 0.6);
    },
  },
  neural: {
    label: 'NEURAL MESH', mood: 'calm',
    draw(c, w, h, u, R) {
      c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
      const glow = c.createRadialGradient(w * 0.35, h * 0.4, 0, w * 0.35, h * 0.4, w * 0.6);
      glow.addColorStop(0, rgba(u.accent, 0.10)); glow.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, h);
      const N = Math.round((w * h) / 9000), nodes = Array.from({ length: N }, () => ({ x: R() * w, y: R() * h, s: R() }));
      const maxD = Math.min(w, h) * 0.13;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < maxD) { c.strokeStyle = rgba(R() < 0.85 ? u.accent : u.accent2, (1 - d / maxD) * 0.32); c.lineWidth = 0.8; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
      }
      c.save();
      for (const n of nodes) {
        const hot = n.s > 0.94;
        c.shadowColor = hot ? u.accent2 : u.accent; c.shadowBlur = hot ? 16 : 6;
        c.fillStyle = rgba(hot ? u.accent2 : u.text, hot ? 0.95 : 0.6);
        c.beginPath(); c.arc(n.x, n.y, hot ? 3 : 1.4 + n.s, 0, 7); c.fill();
      }
      c.restore();
      vignette(c, w, h, 0.5);
    },
  },
  circuit: {
    label: 'DEEP CIRCUIT', mood: 'calm',
    draw(c, w, h, u, R) {
      c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
      const g = 18, D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      c.lineCap = 'round';
      for (let k = 0; k < Math.round((w * h) / 9000); k++) {
        let x = Math.round(R() * w / g) * g, y = Math.round(R() * h / g) * g, dir = Math.floor(R() * 4);
        const hot = R() < 0.12, col = hot ? (R() < 0.5 ? u.accent : u.accent2) : u.border;
        c.strokeStyle = rgba(col, hot ? 0.75 : 0.55); c.lineWidth = hot ? 1.6 : 1.1;
        if (hot) { c.shadowColor = col; c.shadowBlur = 10; } else c.shadowBlur = 0;
        c.beginPath(); c.moveTo(x, y);
        const steps = 3 + Math.floor(R() * 14);
        for (let s = 0; s < steps; s++) {
          if (R() < 0.3) dir = R() < 0.5 ? Math.floor(R() * 4) : 4 + Math.floor(R() * 4);
          const len = g * (1 + Math.floor(R() * 4));
          x += D[dir][0] * len; y += D[dir][1] * len; c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = rgba(col, hot ? 1 : 0.7); c.beginPath(); c.arc(x, y, hot ? 3 : 2, 0, 7); c.fill();
      }
      c.shadowBlur = 0;
      for (let k = 0; k < 6; k++) {                                                                           // chips
        const cw = between(R, 60, 140), ch = between(R, 40, 90), x = R() * (w - cw), y = R() * (h - ch);
        c.fillStyle = rgba(u.panel2, 0.95); c.fillRect(x, y, cw, ch);
        c.strokeStyle = rgba(u.accent, 0.5); c.strokeRect(x + 0.5, y + 0.5, cw, ch);
        c.fillStyle = rgba(u.muted, 0.8);
        for (let p = x + 6; p < x + cw - 4; p += 8) { c.fillRect(p, y - 5, 3, 5); c.fillRect(p, y + ch, 3, 5); }
        c.font = '10px monospace'; c.fillStyle = rgba(u.accent, 0.7); c.fillText('NX-' + Math.floor(R() * 9000 + 1000), x + 8, y + ch / 2 + 4);
      }
      vignette(c, w, h, 0.55);
    },
  },
  alley: {
    label: 'KANJI ALLEY', mood: 'calm',
    draw(c, w, h, u, R) {
      sky(c, w, h, u, 0.4);
      // two walls receding to a vanishing point
      const vx = w * 0.5, vy = h * 0.45;
      for (const side of [-1, 1]) {
        c.fillStyle = side < 0 ? u.panel : u.panel2;
        c.beginPath(); c.moveTo(side < 0 ? 0 : w, 0); c.lineTo(vx + side * w * 0.06, vy - h * 0.25); c.lineTo(vx + side * w * 0.06, vy + h * 0.1); c.lineTo(side < 0 ? 0 : w, h); c.fill();
        for (let i = 0; i < 9; i++) {                                                                         // signs along the wall
          const t = between(R, 0.05, 0.85), sx = side < 0 ? t * vx * 0.9 : w - t * (w - vx) * 0.9, sy = between(R, h * 0.08, h * 0.55) * (1 - t * 0.5) + vy * t * 0.4;
          const size = 26 * (1 - t * 0.75), col = [u.accent, u.accent2, u.ok][Math.floor(R() * 3)], txt = SIGNS[Math.floor(R() * SIGNS.length)];
          c.save(); c.shadowColor = col; c.shadowBlur = 18 * (1 - t * 0.6); c.fillStyle = rgba(col, 0.95 - t * 0.4);
          c.font = `bold ${size}px "Yu Gothic", "Meiryo", sans-serif`;
          [...txt].forEach((ch, k) => c.fillText(ch, sx, sy + k * size * 1.1));
          c.restore();
        }
      }
      // wet floor reflection
      const fl = c.createLinearGradient(0, vy, 0, h); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, rgba(u.accent2, 0.18));
      c.fillStyle = fl; c.beginPath(); c.moveTo(0, h); c.lineTo(vx - w * 0.06, vy + h * 0.1); c.lineTo(vx + w * 0.06, vy + h * 0.1); c.lineTo(w, h); c.fill();
      c.lineWidth = 1;
      for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h; c.strokeStyle = `rgba(255,255,255,${between(R, 0.03, 0.1)})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + 14); c.stroke(); }
      vignette(c, w, h, 0.7);
    },
  },

  /* ---------------- action ---------------- */
  glitch: {
    label: 'GLITCH CITY', mood: 'action',
    draw(c, w, h, u, R) {
      WALL_SCENES.skyline.draw(c, w, h, u, R);
      // tear horizontal bands sideways and split colors
      for (let i = 0; i < 26; i++) {
        const y = Math.floor(R() * h), bh = Math.floor(between(R, 3, 38)), dx = Math.floor(between(R, -90, 90));
        try { const img = c.getImageData(0, y, w, bh); c.putImageData(img, dx, y); } catch {}
        c.fillStyle = rgba(R() < 0.5 ? u.accent : u.accent2, between(R, 0.05, 0.22)); c.fillRect(0, y, w, bh);
      }
      for (let i = 0; i < 60; i++) { c.fillStyle = rgba([u.accent, u.accent2, u.text][Math.floor(R() * 3)], between(R, 0.2, 0.7)); c.fillRect(R() * w, R() * h, between(R, 6, 90), between(R, 1, 4)); }
      c.globalCompositeOperation = 'screen';
      c.fillStyle = rgba(u.accent2, 0.06); c.fillRect(6, 0, w, h);
      c.fillStyle = rgba(u.ok, 0.05); c.fillRect(-6, 0, w, h);
      c.globalCompositeOperation = 'source-over';
      scanlines(c, w, h, 0.22);
    },
  },
  storm: {
    label: 'DATA STORM', mood: 'action',
    draw(c, w, h, u, R) {
      c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
      const fs = 16; c.font = `${fs}px "MS Gothic", monospace`;
      for (let x = 0; x < w; x += fs * 0.9) {
        if (R() < 0.25) continue;
        const len = Math.floor(between(R, 6, h / fs)), head = R() * (h + len * fs);
        for (let k = 0; k < len; k++) {
          const y = head - k * fs; if (y < -fs || y > h + fs) continue;
          const f = 1 - k / len;
          c.fillStyle = k === 0 ? rgba(u.text, 0.95) : rgba(R() < 0.12 ? u.accent2 : u.accent, f * 0.75);
          if (k === 0) { c.save(); c.shadowColor = u.accent; c.shadowBlur = 12; }
          c.fillText(KANA[Math.floor(R() * KANA.length)], x, y);
          if (k === 0) c.restore();
        }
      }
      vignette(c, w, h, 0.5);
    },
  },
  hyper: {
    label: 'HYPERDRIVE', mood: 'action',
    draw(c, w, h, u, R) {
      c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.48, M = Math.hypot(w, h);
      for (let i = 0; i < 900; i++) {
        const a = R() * Math.PI * 2, r0 = between(R, 20, M * 0.3), len = between(R, 30, M * 0.35) * (r0 / (M * 0.3) + 0.3);
        const col = R() < 0.6 ? u.text : R() < 0.5 ? u.accent : u.accent2;
        const g = c.createLinearGradient(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, between(R, 0.3, 0.9)));
        c.strokeStyle = g; c.lineWidth = between(R, 0.6, 2.2);
        c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len)); c.stroke();
      }
      const core = c.createRadialGradient(cx, cy, 0, cx, cy, M * 0.18);
      core.addColorStop(0, rgba(u.text, 0.55)); core.addColorStop(0.3, rgba(u.accent, 0.25)); core.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = core; c.fillRect(0, 0, w, h);
      vignette(c, w, h, 0.65);
    },
  },
  hud: {
    label: 'HUD LOCK', mood: 'action',
    draw(c, w, h, u, R) {
      c.fillStyle = u.bg; c.fillRect(0, 0, w, h);
      c.strokeStyle = rgba(u.accent, 0.06); c.lineWidth = 1;
      for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
      for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
      const cx = w * 0.66, cy = h * 0.5, R0 = Math.min(w, h) * 0.32;
      c.save(); c.shadowColor = u.accent; c.shadowBlur = 8;
      [[1, 0.5, [] ], [0.82, 0.35, [14, 8]], [0.62, 0.6, [2, 6]], [0.4, 0.4, [40, 12, 4, 12]], [0.18, 0.8, []]].forEach(([k, a, dash]) => {
        c.setLineDash(dash); c.strokeStyle = rgba(u.accent, a); c.lineWidth = k === 1 ? 2 : 1.2;
        c.beginPath(); c.arc(cx, cy, R0 * k, 0, Math.PI * 2); c.stroke();
      });
      c.setLineDash([]);
      for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, l = i % 6 ? 6 : 14; c.beginPath(); c.moveTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); c.lineTo(cx + Math.cos(a) * (R0 - l), cy + Math.sin(a) * (R0 - l)); c.stroke(); }
      c.strokeStyle = rgba(u.accent2, 0.9); c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, R0 * 0.82, -0.6, 0.3); c.stroke();
      c.beginPath(); c.moveTo(cx - R0 * 1.15, cy); c.lineTo(cx - R0 * 0.25, cy); c.moveTo(cx + R0 * 0.25, cy); c.lineTo(cx + R0 * 1.15, cy);
      c.moveTo(cx, cy - R0 * 1.15); c.lineTo(cx, cy - R0 * 0.25); c.moveTo(cx, cy + R0 * 0.25); c.lineTo(cx, cy + R0 * 1.15); c.stroke();
      // target blip
      const tx = cx + R0 * 0.42, ty = cy - R0 * 0.3;
      c.strokeStyle = rgba(u.danger, 0.95); c.strokeRect(tx - 14, ty - 14, 28, 28);
      c.fillStyle = rgba(u.danger, 0.95); c.beginPath(); c.arc(tx, ty, 3, 0, 7); c.fill();
      c.restore();
      // readouts
      c.font = '12px monospace'; c.fillStyle = rgba(u.accent, 0.75);
      const lines = ['TRK 0x7F3A  LOCK', `RNG ${Math.floor(between(R, 120, 980))}m`, `BRG ${Math.floor(R() * 360)}°`, 'SIG ████████░░ 82%', 'NET  // ONLINE', 'ICE  // BYPASSED'];
      lines.forEach((l, i) => c.fillText(l, w * 0.06, h * 0.2 + i * 20));
      c.fillStyle = rgba(u.accent2, 0.8); c.fillText('TARGET ACQUIRED', tx + 22, ty - 18);
      // corner brackets
      c.strokeStyle = rgba(u.accent, 0.6); c.lineWidth = 2;
      for (const [x, y, sx, sy] of [[20, 20, 1, 1], [w - 20, 20, -1, 1], [20, h - 20, 1, -1], [w - 20, h - 20, -1, -1]]) { c.beginPath(); c.moveTo(x, y + sy * 40); c.lineTo(x, y); c.lineTo(x + sx * 40, y); c.stroke(); }
      scanlines(c, w, h, 0.15);
      vignette(c, w, h, 0.5);
    },
  },
};

// rendered images, cached per scene + theme colors + size
const wallCache = new Map();
function renderScene(id, ui, w, h) {
  const sc = WALL_SCENES[id];
  if (!sc) return null;
  const key = [id, w, h, ui.bg, ui.panel, ui.panel2, ui.border, ui.accent, ui.accent2, ui.ok, ui.text, ui.danger].join('|');
  if (wallCache.has(key)) return wallCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: id === 'glitch' });
  try { sc.draw(c, w, h, ui, seeded(id.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7))); } catch (e) { console.warn('wallpaper', id, e); }
  const url = cv.toDataURL('image/jpeg', 0.92);
  if (wallCache.size > 24) wallCache.delete(wallCache.keys().next().value);
  wallCache.set(key, url);
  return url;
}
// CSS background for the wallpaper layer (full window size, rounded to limit re-renders on resize)
function sceneBackground(id, ui) {
  const w = Math.max(800, Math.ceil(screen.width / 200) * 200), h = Math.max(500, Math.ceil(screen.height / 200) * 200);
  const url = renderScene(id, ui, w, h);
  return url ? `url("${url}") center / cover no-repeat, ${ui.bg}` : ui.bg;
}
const sceneThumb = (id, ui) => { const u = renderScene(id, ui, 960, 600); return u ? `url("${u}") center / cover no-repeat` : ui.bg; };
const moodLabel = (m) => (m === 'action' ? T('ACTION', 'ACTION') : T('RUHIG', 'CALM'));
window.WALL_PRESETS = WALL_SCENES;
