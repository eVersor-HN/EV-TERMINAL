// Renders build/icon.png (512x512) with Electron. Run: npx electron build/make-icon.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const html = `<html><body style="margin:0;background:transparent">
<div style="width:512px;height:512px;background:#0a0614;position:relative;
 clip-path:polygon(0 0,calc(100% - 96px) 0,100% 96px,100% 100%,96px 100%,0 calc(100% - 96px));">
 <div style="position:absolute;inset:18px;border:6px solid #2e1f4d;
  clip-path:polygon(0 0,calc(100% - 82px) 0,100% 82px,100% 100%,82px 100%,0 calc(100% - 82px));"></div>
 <div style="position:absolute;left:70px;top:120px;font:900 210px/1 Consolas,monospace;color:#fcee0a;
  text-shadow:0 0 30px rgba(252,238,10,.5);letter-spacing:-6px">&gt;_</div>
</div></body></html>`;
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true });
  await w.loadURL('data:text/html,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 500));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  fs.writeFileSync(path.join(__dirname, 'icon.png'), img.resize({ width: 512, height: 512 }).toPNG());
  app.quit();
});
