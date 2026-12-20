// Renders build/icon.png (512x512) and build/icon.ico (16-256 px) from the EV-TERMINAL icon.
// Run: npm run icon
// Glyph: ">" in #EDE7E7 on #0B0A0A, one detail (cursor bar) in #FF2D2D (EV design standard v2, section 8).
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

// stroke per size: 3/64 of the edge; thicker below 48 px so the glyph stays readable
const svg = (stroke, bar) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" fill="#0B0A0A"/>
<path d="M14 22l10 10-10 10" stroke="#EDE7E7" stroke-width="${stroke}" fill="none"/>
<rect x="28" y="${43 - bar}" width="20" height="${bar}" fill="#FF2D2D"/></svg>`;
const variant = (size) => (size <= 16 ? [7, 7] : size <= 24 ? [6, 6] : size <= 32 ? [5, 5] : size < 64 ? [4, 4] : [3, 3]);

const SIZES = [16, 24, 32, 48, 64, 128, 256];

// draw the SVG into a canvas of exactly size x size pixels (independent of the display scaling)
async function render(win, size) {
  const [stroke, bar] = variant(size);
  const url = 'data:image/svg+xml;base64,' + Buffer.from(svg(stroke, bar)).toString('base64');
  const data = await win.webContents.executeJavaScript(`new Promise((res) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${size};
      c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size}); res(c.toDataURL('image/png')); };
    img.src = '${url}';
  })`);
  return Buffer.from(data.split(',')[1], 'base64');
}

// ICO with PNG-compressed entries (supported since Windows Vista)
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach(({ size, png }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += png.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.png)]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('data:text/html,<html><body></body></html>');
  const pngs = [];
  for (const size of SIZES) pngs.push({ size, png: await render(win, size) });
  fs.writeFileSync(path.join(__dirname, 'icon.ico'), ico(pngs));
  fs.writeFileSync(path.join(__dirname, 'icon.png'), await render(win, 512));
  app.quit();
});
