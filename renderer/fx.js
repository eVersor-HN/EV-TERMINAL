'use strict';
/* global state, currentTheme, $ */

/*
 * Animated background effects, drawn on a canvas behind the terminal text (terminal area only).
 * Each effect: { label, desc, init(w, h, d) -> st, draw(c, st, w, h, dt, t, C, d) }
 *   c = 2D context (CSS pixels), dt/t = seconds (already scaled by speed), d = density factor,
 *   C = { a, b, fg } colors (theme accent / accent 2 / foreground unless overridden).
 */
const rgba = (hex, a) => {
  const h = String(hex || '#ffffff').replace('#', '');
  const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
  const n = parseInt(f, 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
};
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
// fade previous frame towards transparent (for trail effects), frame-rate independent
const fade = (c, w, h, dt, perSec) => {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = `rgba(0,0,0,${1 - Math.pow(1 - perSec, dt)})`;
  c.fillRect(0, 0, w, h);
  c.restore();
};
const count = (w, h, per, d, lo, hi) => Math.max(lo, Math.min(hi, Math.round((w * h) / per * d)));

window.FX = {
  neuro: {
    label: 'NEURO-LINKS', desc: 'Driftende Knoten, Synapsen und Signale', descEn: 'Drifting nodes, synapses and signals', mood: 'calm',
    init(w, h, d) {
      const n = count(w, h, 16000, d, 12, 160);
      return { nodes: Array.from({ length: n }, () => ({ x: rnd(0, w), y: rnd(0, h), vx: rnd(-18, 18), vy: rnd(-18, 18) })), pulses: [], acc: 0 };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      const N = st.nodes, maxD = 140, links = [];
      for (const p of N) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
      }
      c.lineWidth = 1;
      for (let i = 0; i < N.length; i++) {
        for (let j = i + 1; j < N.length; j++) {
          const dx = N[i].x - N[j].x, dy = N[i].y - N[j].y, dd = Math.hypot(dx, dy);
          if (dd < maxD) {
            c.strokeStyle = rgba(C.a, (1 - dd / maxD) * 0.55);
            c.beginPath(); c.moveTo(N[i].x, N[i].y); c.lineTo(N[j].x, N[j].y); c.stroke();
            links.push([i, j]);
          }
        }
      }
      st.acc += dt;
      if (st.acc > 0.25 && links.length) { st.acc = 0; const [i, j] = pick(links); st.pulses.push({ i, j, p: 0 }); }
      c.fillStyle = rgba(C.b, 1);
      st.pulses = st.pulses.filter((s) => {
        s.p += dt * 1.6;
        const A = N[s.i], B = N[s.j];
        c.beginPath(); c.arc(A.x + (B.x - A.x) * s.p, A.y + (B.y - A.y) * s.p, 2.2, 0, 7); c.fill();
        return s.p < 1;
      });
      c.fillStyle = rgba(C.fg, 0.8);
      for (const p of N) { c.beginPath(); c.arc(p.x, p.y, 1.6, 0, 7); c.fill(); }
    },
  },

  glitch: {
    label: 'GLITCH', desc: 'Zerrissene Bildzeilen, RGB-Versatz, Störblöcke', descEn: 'Torn scanlines, RGB shift, noise blocks', mood: 'action',
    init() { return { slices: [] }; },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      if (Math.random() < dt * 18 * d) {
        const burst = Math.random() < 0.15;
        for (let k = 0; k < (burst ? 6 : 1); k++) {
          st.slices.push({ y: rnd(0, h), h: rnd(2, burst ? 40 : 14), x: rnd(-w * 0.2, w * 0.6), w: rnd(w * 0.1, w * (burst ? 1 : 0.5)), life: rnd(0.04, 0.22), col: Math.random() < 0.5 ? C.a : C.b, off: rnd(-12, 12) });
        }
      }
      st.slices = st.slices.filter((s) => {
        s.life -= dt;
        c.fillStyle = rgba(s.col, 0.55); c.fillRect(s.x, s.y, s.w, s.h);
        c.fillStyle = rgba(s.col === C.a ? C.b : C.a, 0.35); c.fillRect(s.x + s.off, s.y + 2, s.w * 0.9, s.h * 0.6);
        c.fillStyle = rgba(C.fg, 0.25); c.fillRect(s.x - s.off, s.y, s.w * 0.3, 1);
        return s.life > 0;
      });
      if (Math.random() < dt * 4) { c.fillStyle = rgba(C.fg, 0.1); c.fillRect(0, rnd(0, h), w, rnd(1, 3)); }
      c.fillStyle = rgba(C.a, 0.05);
      for (let k = 0; k < 6; k++) c.fillRect(rnd(0, w), rnd(0, h), rnd(20, 120), 1);
    },
  },

  rain: {
    label: 'DATA RAIN', desc: 'Fallende Zeichenkolonnen', descEn: 'Falling columns of characters', mood: 'action',
    init(w, h, d) {
      const fs = 15, cols = Math.ceil(w / fs);
      return { fs, drops: Array.from({ length: cols }, () => ({ y: rnd(-h, 0), v: rnd(60, 160), on: Math.random() < 0.55 * d })) };
    },
    draw(c, st, w, h, dt, t, C) {
      fade(c, w, h, dt, 0.85);
      const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789ABCDEF<>/\\#$%';
      c.font = `${st.fs}px monospace`;
      st.drops.forEach((dr, i) => {
        if (!dr.on) { if (Math.random() < dt * 0.05) dr.on = true; return; }
        dr.y += dr.v * dt;
        c.fillStyle = rgba(C.fg, 0.9);
        c.fillText(pick(chars), i * st.fs, dr.y);
        c.fillStyle = rgba(C.a, 0.7);
        c.fillText(pick(chars), i * st.fs, dr.y - st.fs);
        if (dr.y > h + 40) { dr.y = rnd(-200, 0); dr.v = rnd(60, 160); dr.on = Math.random() < 0.8; }
      });
    },
  },

  scan: {
    label: 'SCAN SWEEP', desc: 'Abtastbalken über Zeilenraster', descEn: 'Scanning beam over a line grid', mood: 'calm',
    init() { return {}; },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      c.fillStyle = rgba(C.fg, 0.035);
      for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
      const y = ((t * 140) % (h + 300)) - 150;
      const g = c.createLinearGradient(0, y - 120, 0, y + 6);
      g.addColorStop(0, rgba(C.a, 0)); g.addColorStop(0.85, rgba(C.a, 0.18)); g.addColorStop(1, rgba(C.a, 0.6));
      c.fillStyle = g; c.fillRect(0, y - 120, w, 126);
      c.fillStyle = rgba(C.b, 0.8); c.fillRect(0, y + 5, w, 1);
    },
  },

  hex: {
    label: 'HEX GRID', desc: 'Wabenraster mit pulsierenden Zellen', descEn: 'Honeycomb grid with pulsing cells', mood: 'calm',
    init(w, h, d) {
      const r = 26 / Math.sqrt(d), cells = [];
      const dx = r * Math.sqrt(3), dy = r * 1.5;
      for (let row = -1; row * dy < h + r; row++) for (let col = -1; col * dx < w + dx; col++) cells.push({ x: col * dx + (row % 2 ? dx / 2 : 0), y: row * dy, lit: 0, col: 0 });
      return { r, cells };
    },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      const r = st.r;
      if (Math.random() < dt * 14 * d) { const k = pick(st.cells); k.lit = 1; k.col = Math.random() < 0.7 ? 0 : 1; }
      c.lineWidth = 1;
      for (const k of st.cells) {
        c.beginPath();
        for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; c.lineTo(k.x + r * Math.cos(a), k.y + r * Math.sin(a)); }
        c.closePath();
        c.strokeStyle = rgba(C.a, 0.07 + k.lit * 0.6); c.stroke();
        if (k.lit > 0) { c.fillStyle = rgba(k.col ? C.b : C.a, k.lit * 0.18); c.fill(); k.lit = Math.max(0, k.lit - dt * 0.8); }
      }
    },
  },

  horizon: {
    label: 'HORIZON GRID', desc: 'Perspektivisches Neon-Raster in Bewegung', descEn: 'Moving perspective neon grid', mood: 'calm',
    init() { return {}; },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      const hy = h * 0.42, cx = w / 2;
      const g = c.createRadialGradient(cx, hy, 0, cx, hy, w * 0.5);
      g.addColorStop(0, rgba(C.b, 0.35)); g.addColorStop(1, rgba(C.b, 0));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.lineWidth = 1;
      const lines = Math.round(18 * d);
      for (let i = -lines; i <= lines; i++) {
        c.strokeStyle = rgba(C.a, 0.35);
        c.beginPath(); c.moveTo(cx + i * 6, hy); c.lineTo(cx + i * (w / lines) * 1.4, h); c.stroke();
      }
      const off = (t * 0.6) % 1;
      for (let k = 0; k < 14; k++) {
        const z = k + 1 - off, y = hy + (h - hy) * (1 / z) * 0.9;
        if (y > h || y < hy) continue;
        c.strokeStyle = rgba(C.a, Math.min(0.55, 0.9 / z));
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      }
      c.fillStyle = rgba(C.b, 0.6); c.fillRect(0, hy, w, 1);
    },
  },

  radar: {
    label: 'RADAR', desc: 'Rotierender Sweep mit Kontakten', descEn: 'Rotating sweep with contacts', mood: 'action',
    init(w, h, d) {
      return { blips: Array.from({ length: Math.round(14 * d) }, () => ({ a: rnd(0, Math.PI * 2), r: rnd(0.15, 0.95) })) };
    },
    draw(c, st, w, h, dt, t, C) {
      fade(c, w, h, dt, 0.6);
      const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.46, ang = (t * 1.1) % (Math.PI * 2);
      c.strokeStyle = rgba(C.a, 0.05); c.lineWidth = 1;
      for (let i = 1; i <= 4; i++) { c.beginPath(); c.arc(cx, cy, (R * i) / 4, 0, 7); c.stroke(); }
      c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      c.strokeStyle = rgba(C.a, 0.7); c.lineWidth = 2;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); c.stroke();
      for (const b of st.blips) {
        const diff = (ang - b.a + Math.PI * 2) % (Math.PI * 2);
        if (diff < 0.08) {
          c.fillStyle = rgba(C.b, 0.95);
          c.beginPath(); c.arc(cx + Math.cos(b.a) * R * b.r, cy + Math.sin(b.a) * R * b.r, 3, 0, 7); c.fill();
          if (Math.random() < 0.3) { b.a = rnd(0, Math.PI * 2); b.r = rnd(0.15, 0.95); }
        }
      }
    },
  },

  circuit: {
    label: 'CIRCUIT', desc: 'Leiterbahnen wachsen im Raster', descEn: 'Circuit traces growing on a grid', mood: 'calm',
    init(w, h, d) {
      const g = 22, mk = () => ({ x: Math.round(rnd(0, w) / g) * g, y: Math.round(rnd(0, h) / g) * g, dir: (Math.random() * 4) | 0, life: rnd(1, 4) });
      return { g, mk, ag: Array.from({ length: Math.round(10 * d) + 2 }, mk) };
    },
    draw(c, st, w, h, dt, t, C) {
      fade(c, w, h, dt, 0.12);
      const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      c.lineWidth = 1.5;
      st.ag.forEach((a, i) => {
        const sp = 70 * dt, nx = a.x + D[a.dir][0] * sp, ny = a.y + D[a.dir][1] * sp;
        c.strokeStyle = rgba(i % 3 ? C.a : C.b, 0.7);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(nx, ny); c.stroke();
        a.x = nx; a.y = ny; a.life -= dt;
        const onGrid = Math.abs(a.x / st.g - Math.round(a.x / st.g)) < 0.08 && Math.abs(a.y / st.g - Math.round(a.y / st.g)) < 0.08;
        if (onGrid && Math.random() < 0.25) {
          a.x = Math.round(a.x / st.g) * st.g; a.y = Math.round(a.y / st.g) * st.g;
          a.dir = (a.dir + (Math.random() < 0.5 ? 1 : 3)) % 4;
        }
        c.fillStyle = rgba(C.fg, 0.9); c.fillRect(a.x - 1.5, a.y - 1.5, 3, 3);
        if (a.life <= 0 || a.x < 0 || a.y < 0 || a.x > w || a.y > h) {
          c.strokeStyle = rgba(C.b, 0.8); c.beginPath(); c.arc(a.x, a.y, 3.5, 0, 7); c.stroke();
          st.ag[i] = st.mk();
        }
      });
    },
  },

  embers: {
    label: 'EMBERS', desc: 'Aufsteigende Funken', descEn: 'Rising sparks', mood: 'calm',
    init(w, h, d) {
      const mk = (y) => ({ x: rnd(0, w), y: y ?? h + 10, v: rnd(15, 55), r: rnd(0.6, 2.4), ph: rnd(0, 6), b: Math.random() < 0.35 });
      return { mk, p: Array.from({ length: count(w, h, 9000, d, 15, 220) }, () => mk(rnd(0, h))) };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      st.p.forEach((p, i) => {
        p.y -= p.v * dt; p.x += Math.sin(t * 1.5 + p.ph) * 12 * dt;
        const a = (0.4 + 0.6 * Math.abs(Math.sin(t * 3 + p.ph))) * Math.min(1, p.y / (h * 0.3));
        c.fillStyle = rgba(p.b ? C.b : C.a, a);
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
        if (p.y < -10) st.p[i] = st.mk();
      });
    },
  },

  warp: {
    label: 'WARP', desc: 'Sterne im Hyperraum-Sprung', descEn: 'Stars in a hyperspace jump', mood: 'action',
    init(w, h, d) {
      const mk = () => ({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(0.2, 1) });
      return { mk, s: Array.from({ length: count(w, h, 1800, d, 80, 700) }, mk) };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, k = Math.max(w, h) * 0.5;
      c.lineWidth = 1.2;
      st.s.forEach((s, i) => {
        const pz = s.z;
        s.z -= dt * 0.55;
        if (s.z <= 0.02) { st.s[i] = st.mk(); st.s[i].z = 1; return; }
        const x1 = cx + (s.x / pz) * k * 0.3, y1 = cy + (s.y / pz) * k * 0.3, x2 = cx + (s.x / s.z) * k * 0.3, y2 = cy + (s.y / s.z) * k * 0.3;
        c.lineWidth = 1 + (1 - s.z) * 1.5;
        c.strokeStyle = rgba(i % 4 ? C.fg : C.a, Math.min(1, 0.25 + (1 - s.z) * 1.3));
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      });
    },
  },

  static: {
    label: 'STATIC', desc: 'Signalrauschen und Bildrisse', descEn: 'Signal noise and picture tears', mood: 'action',
    init() { return {}; },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      const n = count(w, h, 900, d, 100, 3000);
      for (let i = 0; i < n; i++) {
        c.fillStyle = rgba(Math.random() < 0.85 ? C.fg : C.a, rnd(0.05, 0.4));
        c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.5), 1);
      }
      if (Math.random() < dt * 3) { c.fillStyle = rgba(C.b, 0.25); c.fillRect(0, rnd(0, h), w, rnd(1, 6)); }
    },
  },

  wave: {
    label: 'OSCILLOSCOPE', desc: 'Überlagerte Signalwellen', descEn: 'Overlapping signal waves', mood: 'calm',
    init() { return {}; },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = rgba(C.fg, 0.06); c.lineWidth = 1;
      for (let x = 0; x < w; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = 0; y < h; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      [[C.a, 0.012, 2.2, 0.22, 0.7], [C.b, 0.021, -1.6, 0.14, 0.55], [C.fg, 0.006, 0.9, 0.3, 0.3]].forEach(([col, f, s, amp, al]) => {
        c.strokeStyle = rgba(col, al); c.lineWidth = 1.5; c.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const y = h / 2 + Math.sin(x * f + t * s) * h * amp * (0.6 + 0.4 * Math.sin(t * 0.5 + x * 0.002)) + Math.sin(x * f * 3.1 - t * s * 1.7) * h * 0.03;
          x ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.stroke();
      });
    },
  },

  orbits: {
    label: 'ORBITS', desc: 'Satelliten auf geneigten Umlaufbahnen', descEn: 'Satellites on tilted orbits', mood: 'calm',
    init(w, h, d) {
      return { o: Array.from({ length: Math.round(6 * d) + 2 }, (_, i) => ({ r: 0.15 + i * 0.09, tilt: rnd(0.25, 0.6), rot: rnd(0, Math.PI), sp: rnd(0.3, 1.1) * (Math.random() < 0.5 ? -1 : 1), ph: rnd(0, 6) })) };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.55;
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.12);
      g.addColorStop(0, rgba(C.a, 0.5)); g.addColorStop(1, rgba(C.a, 0));
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R * 0.12, 0, 7); c.fill();
      st.o.forEach((o, i) => {
        c.save(); c.translate(cx, cy); c.rotate(o.rot + t * 0.03);
        c.strokeStyle = rgba(C.a, 0.14); c.lineWidth = 1;
        c.beginPath(); c.ellipse(0, 0, R * o.r, R * o.r * o.tilt, 0, 0, 7); c.stroke();
        const a = o.ph + t * o.sp;
        c.fillStyle = rgba(i % 2 ? C.b : C.fg, 0.9);
        c.beginPath(); c.arc(Math.cos(a) * R * o.r, Math.sin(a) * R * o.r * o.tilt, 2.5, 0, 7); c.fill();
        c.restore();
      });
    },
  },

  helix: {
    label: 'HELIX', desc: 'Rotierender Doppelstrang', descEn: 'Rotating double strand', mood: 'calm',
    init() { return {}; },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      const step = 16 / Math.sqrt(d);
      [[h * 0.5, h * 0.16, 1], [h * 0.2, h * 0.06, 0.45], [h * 0.82, h * 0.07, 0.45]].forEach(([cy, A, al]) => {
        for (let x = 0, k = 0; x < w; x += step, k++) {
          const ph = x * 0.025 + t * 1.8, s = Math.sin(ph), z = Math.cos(ph);
          const y1 = cy + s * A, y2 = cy - s * A;
          if (k % 2 === 0) { c.strokeStyle = rgba(C.fg, 0.12 * al); c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y2); c.stroke(); }
          c.fillStyle = rgba(C.a, (0.35 + 0.5 * (z + 1) / 2) * al); c.beginPath(); c.arc(x, y1, 1.5 + (z + 1), 0, 7); c.fill();
          c.fillStyle = rgba(C.b, (0.35 + 0.5 * (1 - z) / 2) * al); c.beginPath(); c.arc(x, y2, 1.5 + (1 - z), 0, 7); c.fill();
        }
      });
    },
  },

  pulse: {
    label: 'PULSE RINGS', desc: 'Sich ausbreitende Schockwellen', descEn: 'Expanding shock waves', mood: 'action',
    init() { return { r: [], acc: 0 }; },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      st.acc += dt * d;
      if (st.acc > 0.55) { st.acc = 0; st.r.push({ x: rnd(0, w), y: rnd(0, h), r: 0, max: rnd(80, Math.min(w, h) * 0.6), col: Math.random() < 0.6 ? C.a : C.b }); }
      c.lineWidth = 1.5;
      st.r = st.r.filter((p) => {
        p.r += dt * 90;
        const a = 1 - p.r / p.max;
        c.strokeStyle = rgba(p.col, a * 0.7); c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.stroke();
        c.strokeStyle = rgba(p.col, a * 0.25); c.beginPath(); c.arc(p.x, p.y, p.r * 0.7, 0, 7); c.stroke();
        return a > 0;
      });
    },
  },

  binary: {
    label: 'BINARY STREAM', desc: 'Laufende Bitströme', descEn: 'Running bit streams', mood: 'action',
    init(w, h, d) {
      const lh = 18, rows = [];
      for (let y = lh; y < h + lh; y += lh) {
        if (Math.random() > 0.55 * d) continue;
        rows.push({ y, txt: Array.from({ length: 200 }, () => (Math.random() < 0.5 ? '0' : '1')).join(''), v: rnd(20, 90) * (Math.random() < 0.5 ? -1 : 1), off: rnd(0, 1000), hot: Math.random() < 0.2 });
      }
      return { rows };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      c.font = '13px monospace';
      for (const r of st.rows) {
        r.off += r.v * dt;
        const len = c.measureText(r.txt).width;
        let x = ((r.off % len) + len) % len - len;
        c.fillStyle = rgba(r.hot ? C.b : C.a, r.hot ? 0.55 : 0.32);
        while (x < w) { c.fillText(r.txt, x, r.y); x += len; }
      }
    },
  },

  packets: {
    label: 'DATA PACKETS', desc: 'Pakete rasen über ein Netzraster', descEn: 'Packets racing across a network grid', mood: 'action',
    init() { return { p: [], acc: 0 }; },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      const g = 44;
      c.strokeStyle = rgba(C.a, 0.06); c.lineWidth = 1;
      for (let x = 0; x < w; x += g) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
      for (let y = 0; y < h; y += g) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
      st.acc += dt * d * 6;
      while (st.acc > 1) {
        st.acc -= 1;
        const hz = Math.random() < 0.5, dir = Math.random() < 0.5 ? 1 : -1;
        st.p.push(hz ? { x: dir > 0 ? 0 : w, y: Math.floor(rnd(0, h / g)) * g, vx: dir * rnd(150, 380), vy: 0, col: Math.random() < 0.7 ? C.a : C.b }
          : { x: Math.floor(rnd(0, w / g)) * g, y: dir > 0 ? 0 : h, vx: 0, vy: dir * rnd(150, 380), col: Math.random() < 0.7 ? C.a : C.b });
      }
      st.p = st.p.filter((p) => {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const tl = 60, tx = p.x - Math.sign(p.vx) * tl, ty = p.y - Math.sign(p.vy) * tl;
        const gr = c.createLinearGradient(tx, ty, p.x, p.y);
        gr.addColorStop(0, rgba(p.col, 0)); gr.addColorStop(1, rgba(p.col, 0.85));
        c.strokeStyle = gr; c.lineWidth = 2; c.beginPath(); c.moveTo(tx + 0.5, ty + 0.5); c.lineTo(p.x + 0.5, p.y + 0.5); c.stroke();
        c.fillStyle = rgba(C.fg, 0.9); c.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
        return p.x > -80 && p.x < w + 80 && p.y > -80 && p.y < h + 80;
      });
    },
  },

  lasers: {
    label: 'LASER GRID', desc: 'Schwenkende Laserstrahlen', descEn: 'Sweeping laser beams', mood: 'action',
    init(w, h, d) {
      const corners = [[0, 0], [w, 0], [0, h], [w, h]];
      return { b: Array.from({ length: Math.round(4 * d) + 1 }, (_, i) => ({ c: corners[i % 4], ph: rnd(0, 6), sp: rnd(0.35, 0.9), col: i % 2 })) };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      const L = Math.hypot(w, h);
      c.globalCompositeOperation = 'lighter';
      for (const b of st.b) {
        const [ox, oy] = [b.c[0] === 0 ? 0 : w, b.c[1] === 0 ? 0 : h];
        const a = Math.atan2(h / 2 - oy, w / 2 - ox) + Math.sin(t * b.sp + b.ph) * 0.7;
        const ex = ox + Math.cos(a) * L, ey = oy + Math.sin(a) * L, col = b.col ? C.b : C.a;
        c.strokeStyle = rgba(col, 0.1); c.lineWidth = 9; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, ey); c.stroke();
        c.strokeStyle = rgba(col, 0.7); c.lineWidth = 1.3; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, ey); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },
  },

  equalizer: {
    label: 'EQUALIZER', desc: 'Pegelbalken mit fallenden Spitzen', descEn: 'Level bars with falling peaks', mood: 'action',
    init(w, h, d) {
      const bw = 10 / Math.sqrt(d) + 4;
      return { bw, bars: Array.from({ length: Math.ceil(w / bw) }, () => ({ ph: rnd(0, 6), f: rnd(0.6, 2.2), peak: 0 })) };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      const maxH = h * 0.38;
      st.bars.forEach((b, i) => {
        const v = Math.abs(Math.sin(t * b.f + b.ph) * 0.6 + Math.sin(t * b.f * 2.3 + i * 0.3) * 0.4);
        const bh = v * maxH, x = i * st.bw;
        const g = c.createLinearGradient(0, h, 0, h - maxH);
        g.addColorStop(0, rgba(C.a, 0.5)); g.addColorStop(1, rgba(C.b, 0.5));
        c.fillStyle = g; c.fillRect(x, h - bh, st.bw - 4, bh);
        b.peak = Math.max(bh, b.peak - dt * 60);
        c.fillStyle = rgba(C.fg, 0.7); c.fillRect(x, h - b.peak - 4, st.bw - 4, 2);
      });
    },
  },

  aurora: {
    label: 'AURORA', desc: 'Fließende Lichtbänder', descEn: 'Flowing ribbons of light', mood: 'calm',
    init() { return {}; },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      [[C.a, 0.28, 0.004, 0.35, 0.16], [C.b, 0.45, 0.006, -0.25, 0.13], [C.fg, 0.62, 0.003, 0.18, 0.06]].forEach(([col, base, f, s, al]) => {
        for (let x = 0; x < w; x += 6) {
          const y = h * base + Math.sin(x * f + t * s) * h * 0.1 + Math.sin(x * f * 2.7 - t * s * 1.3) * h * 0.04;
          const H = h * (0.12 + 0.06 * Math.sin(x * 0.01 + t));
          const g = c.createLinearGradient(0, y - H, 0, y + H * 0.3);
          g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.75, rgba(col, al)); g.addColorStop(1, rgba(col, 0));
          c.fillStyle = g; c.fillRect(x, y - H, 6, H * 1.3);
        }
      });
      c.globalCompositeOperation = 'source-over';
    },
  },
  /* ---------- cyberpunk scenes (v1.7.4) ---------- */
  cityflight: {
    label: 'NIGHT CITY', desc: 'Skyline mit blinkenden Fenstern, Fluggleiter ziehen Lichtspuren', descEn: 'Skyline with blinking windows, flying cars draw light trails', mood: 'calm',
    init(w, h, d) {
      const R = Math.random, layers = [0.55, 0.75, 1].map((depth, li) => {
        const bs = []; let x = 0;
        while (x < w * 2) { const bw = 30 + R() * (60 + li * 50); const bh = h * (0.15 + R() * (0.25 + li * 0.12)); bs.push({ x, bw, bh, win: Array.from({ length: Math.floor(bh / 9) * Math.floor(bw / 8) }, () => (R() < 0.12 ? R() : -1)) }); x += bw + R() * 8; }
        return { depth, bs, width: x };
      });
      return { layers, cars: [], acc: 0, off: 0 };
    },
    draw(c, st, w, h, dt, t, C, d) {
      c.clearRect(0, 0, w, h);
      const g = c.createLinearGradient(0, h * 0.4, 0, h); g.addColorStop(0, rgba(C.b, 0)); g.addColorStop(1, rgba(C.b, 0.25)); c.fillStyle = g; c.fillRect(0, 0, w, h);
      st.off += dt * 6;
      st.layers.forEach((L, li) => {
        const base = h * (0.78 + li * 0.11), shift = (st.off * L.depth) % L.width;
        for (const b of L.bs) {
          const x = b.x - shift + (b.x - shift < -b.bw ? L.width : 0);
          if (x > w || x + b.bw < 0) continue;
          c.fillStyle = `rgba(0,0,0,${0.35 + li * 0.2})`; c.fillRect(x, base - b.bh, b.bw, b.bh);
          const cols = Math.floor(b.bw / 8);
          b.win.forEach((v, i) => {
            if (v < 0) return;
            if (Math.random() < dt * 0.05) b.win[i] = Math.random() < 0.5 ? -1 : Math.random();
            c.fillStyle = rgba(v > 0.8 ? C.b : C.a, 0.25 + v * 0.5);
            c.fillRect(x + 3 + (i % cols) * 8, base - b.bh + 5 + Math.floor(i / cols) * 9, 3, 3);
          });
        }
      });
      st.acc += dt * d;
      if (st.acc > 1.6) { st.acc = 0; const dir = Math.random() < 0.5 ? 1 : -1; st.cars.push({ x: dir > 0 ? -40 : w + 40, y: h * (0.2 + Math.random() * 0.4), v: dir * (60 + Math.random() * 140), col: Math.random() < 0.5 ? C.a : C.b }); }
      st.cars = st.cars.filter((k) => {
        k.x += k.v * dt;
        const tl = Math.abs(k.v) * 0.6, gr = c.createLinearGradient(k.x - Math.sign(k.v) * tl, k.y, k.x, k.y);
        gr.addColorStop(0, rgba(k.col, 0)); gr.addColorStop(1, rgba(k.col, 0.8));
        c.strokeStyle = gr; c.lineWidth = 2; c.beginPath(); c.moveTo(k.x - Math.sign(k.v) * tl, k.y); c.lineTo(k.x, k.y); c.stroke();
        c.fillStyle = rgba(C.fg, 0.95); c.fillRect(k.x - 2, k.y - 1, 4, 2);
        return k.x > -200 && k.x < w + 200;
      });
    },
  },
  rainglass: {
    label: 'RAIN ON GLASS', desc: 'Tropfen rinnen über die Scheibe, dahinter Neonlichter', descEn: 'Drops run down the glass, neon lights behind', mood: 'calm',
    init(w, h, d) {
      const bokeh = Array.from({ length: Math.round(26 * d) + 6 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 20 + Math.random() * 60, k: Math.random(), ph: Math.random() * 6 }));
      const drops = Array.from({ length: Math.round(60 * d) + 10 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1.5 + Math.random() * 3, v: 0, stick: Math.random() * 3 }));
      return { bokeh, drops };
    },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      for (const b of st.bokeh) {
        const col = b.k < 0.45 ? C.a : b.k < 0.85 ? C.b : C.fg, a = 0.12 + 0.08 * Math.sin(t * 0.7 + b.ph);
        const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill();
      }
      for (const p of st.drops) {
        p.stick -= dt;
        if (p.stick <= 0) { p.v = Math.min(260, p.v + dt * 200 * p.r); p.y += p.v * dt; p.x += Math.sin(p.y * 0.05) * 0.3; if (Math.random() < dt * 0.6) { p.stick = Math.random() * 2; p.v = 0; } }
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; p.v = 0; p.stick = Math.random() * 3; }
        if (p.v > 20) { c.strokeStyle = rgba(C.fg, 0.12); c.lineWidth = p.r * 0.6; c.beginPath(); c.moveTo(p.x, p.y - p.v * 0.15); c.lineTo(p.x, p.y); c.stroke(); }
        const g = c.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, 0, p.x, p.y, p.r);
        g.addColorStop(0, rgba(C.fg, 0.55)); g.addColorStop(0.6, rgba(C.a, 0.15)); g.addColorStop(1, rgba(C.fg, 0.05));
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
      }
    },
  },
  synapse: {
    label: 'SYNAPSE STORM', desc: 'Neuronales Netz unter Strom – Blitze springen zwischen Knoten', descEn: 'A neural net under power – lightning jumps between nodes', mood: 'action',
    init(w, h, d) {
      const n = Math.max(14, Math.min(140, Math.round((w * h) / 14000 * d)));
      return { nodes: Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, e: 0 })), bolts: [], acc: 0 };
    },
    draw(c, st, w, h, dt, t, C, d) {
      fade(c, w, h, dt, 0.9);
      const N = st.nodes, maxD = 170;
      for (const p of N) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; p.e = Math.max(0, p.e - dt * 1.5); }
      c.lineWidth = 1;
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const dd = Math.hypot(N[i].x - N[j].x, N[i].y - N[j].y);
        if (dd < maxD) { c.strokeStyle = rgba(C.a, (1 - dd / maxD) * 0.25); c.beginPath(); c.moveTo(N[i].x, N[i].y); c.lineTo(N[j].x, N[j].y); c.stroke(); }
      }
      st.acc += dt * d;
      while (st.acc > 0.12) {
        st.acc -= 0.12;
        const a = N[Math.floor(Math.random() * N.length)];
        let best = null, bd = 1e9;
        for (const b of N) { const dd = Math.hypot(a.x - b.x, a.y - b.y); if (b !== a && dd < bd && dd < maxD * 1.6) { bd = dd; best = b; } }
        if (best) { st.bolts.push({ a, b: best, life: 0.25, seg: Array.from({ length: 7 }, () => (Math.random() - 0.5) * 22) }); a.e = best.e = 1; }
      }
      st.bolts = st.bolts.filter((bo) => {
        bo.life -= dt;
        c.save(); c.shadowColor = C.b; c.shadowBlur = 14; c.strokeStyle = rgba(C.fg, Math.max(0, bo.life * 4)); c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(bo.a.x, bo.a.y);
        for (let k = 1; k < 7; k++) { const f = k / 7, nx = -(bo.b.y - bo.a.y), ny = bo.b.x - bo.a.x, l = Math.hypot(nx, ny) || 1; c.lineTo(bo.a.x + (bo.b.x - bo.a.x) * f + (nx / l) * bo.seg[k], bo.a.y + (bo.b.y - bo.a.y) * f + (ny / l) * bo.seg[k]); }
        c.lineTo(bo.b.x, bo.b.y); c.stroke(); c.restore();
        return bo.life > 0;
      });
      for (const p of N) { c.fillStyle = rgba(p.e > 0.1 ? C.b : C.fg, 0.5 + p.e * 0.5); c.beginPath(); c.arc(p.x, p.y, 1.6 + p.e * 3, 0, 7); c.fill(); }
    },
  },
  netrun: {
    label: 'NETRUN', desc: 'Flug durch den Cyberspace – Datenblöcke rasen vorbei', descEn: 'Flight through cyberspace – data blocks rush past', mood: 'action',
    init(w, h, d) { return { blocks: Array.from({ length: Math.round(70 * d) + 10 }, () => ({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random(), col: Math.random() })), z: 0 }; },
    draw(c, st, w, h, dt, t, C) {
      c.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, F = Math.min(w, h) * 0.5;
      st.z = (st.z + dt * 0.8) % 1;
      c.lineWidth = 1;
      for (let i = 0; i < 12; i++) {                                                                          // tunnel frames
        const z = ((i / 12) + 1 - st.z) % 1 + 0.05, s = F / z * 0.9;
        c.strokeStyle = rgba(C.a, Math.min(0.5, 0.06 / z)); c.strokeRect(cx - s, cy - s * 0.6, s * 2, s * 1.2);
      }
      for (const [dx, dy] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) { c.strokeStyle = rgba(C.a, 0.18); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + dx * w, cy + dy * w); c.stroke(); }
      for (const b of st.blocks) {
        b.z -= dt * 0.6;
        if (b.z <= 0.03) { b.z = 1; b.x = (Math.random() - 0.5) * 2; b.y = (Math.random() - 0.5) * 2; }
        const px = cx + (b.x / b.z) * F * 0.5, py = cy + (b.y / b.z) * F * 0.3, s = 3 / b.z;
        if (px < -s || px > w + s || py < -s || py > h + s) continue;
        c.fillStyle = rgba(b.col < 0.6 ? C.a : b.col < 0.9 ? C.b : C.fg, Math.min(0.9, 0.15 + (1 - b.z)));
        c.fillRect(px - s, py - s * 0.5, s * 2, s);
      }
    },
  },
};

/* ====================== engine ====================== */
const FXE = { canvas: null, ctx: null, st: null, id: null, raf: 0, last: 0, t: 0, w: 0, h: 0, dpr: 1, dens: 1 };

function fxActive() { const F = state.fx || {}; return !!(F.id && window.FX[F.id] && F.opacity > 0); }

function fxColors() {
  const th = currentTheme(), F = state.fx;
  return { a: F.color1 || th.ui.accent, b: F.color2 || th.ui.accent2, fg: th.term.foreground };
}

function fxResize() {
  const host = $('#terminals');
  if (!host || !FXE.canvas) return;
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  FXE.dpr = Math.min(1.5, window.devicePixelRatio || 1);
  FXE.w = w; FXE.h = h;
  FXE.canvas.width = Math.round(w * FXE.dpr);
  FXE.canvas.height = Math.round(h * FXE.dpr);
  FXE.ctx.setTransform(FXE.dpr, 0, 0, FXE.dpr, 0, 0);
  if (FXE.id) FXE.st = window.FX[FXE.id].init(w, h, state.fx.density || 1);
}

function fxLoop(ts) {
  FXE.raf = requestAnimationFrame(fxLoop);
  if (document.hidden || !FXE.id) return;
  const F = state.fx, minMs = 1000 / (F.fps || 30);
  if (FXE.last && ts - FXE.last < minMs - 1) return;
  const dt = Math.min(0.1, FXE.last ? (ts - FXE.last) / 1000 : 0.016) * (F.speed || 1);
  FXE.last = ts;
  FXE.t += dt;
  try { window.FX[FXE.id].draw(FXE.ctx, FXE.st, FXE.w, FXE.h, dt, FXE.t, fxColors(), F.density || 1); } catch (e) { console.warn('fx', e); }
}

// (re)configure from state.fx — called by applyLook
function fxApply() {
  if (!FXE.canvas) {
    FXE.canvas = document.createElement('canvas');
    FXE.canvas.id = 'fx';
    FXE.ctx = FXE.canvas.getContext('2d');
    new ResizeObserver(() => fxResize()).observe($('#terminals'));
  }
  const host = $('#terminals'), wall = $('#wall');
  // stack: wallpaper (if inside the terminal area) -> effect -> terminals
  if (wall && wall.parentElement === host) wall.after(FXE.canvas); else host.prepend(FXE.canvas);
  const on = fxActive();
  document.body.classList.toggle('fx-on', on);
  FXE.canvas.style.opacity = String(on ? state.fx.opacity : 0);
  if (!on) {
    FXE.id = null;
    cancelAnimationFrame(FXE.raf); FXE.raf = 0;
    FXE.ctx.clearRect(0, 0, FXE.w, FXE.h);
    return;
  }
  const dens = state.fx.density || 1;
  if (FXE.id !== state.fx.id || FXE.dens !== dens || !FXE.st) {
    FXE.id = state.fx.id; FXE.dens = dens;
    FXE.ctx.clearRect(0, 0, FXE.w, FXE.h);
    fxResize();
  }
  if (!FXE.raf) { FXE.last = 0; FXE.raf = requestAnimationFrame(fxLoop); }
}
