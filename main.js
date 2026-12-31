// HymnShow - desktop shell. Serves the app on 127.0.0.1 (same idea as the old launcher) and opens it in its own window.
const { app, BrowserWindow, Menu, screen, shell, session, ipcMain, dialog } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 47616;               // must never change: the app's saved settings belong to this address
const HOST = '127.0.0.1';
const ORIGIN = `http://${HOST}:${PORT}`;
const ICON = path.join(__dirname, 'build', 'icon.png');

const SHELL = `<!doctype html><html><head><meta charset="utf-8"><title>HymnShow</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#f3f5f9}iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:#f3f5f9}iframe.off{visibility:hidden;pointer-events:none}</style></head><body>
<script>
(function(){var cur='h';try{cur=localStorage.getItem('hs_ws')==='l'?'l':'h'}catch(e){}
var fr={},titles={h:'HymnShow',l:'HymnShow - Lyrics'};
function tell(){for(var k in fr){try{fr[k].contentWindow.postMessage({t:'ws',w:cur},'*')}catch(e){}}}
function make(w){if(fr[w])return;var f=document.createElement('iframe');f.className='off';f.src='/app?ws='+w;document.body.appendChild(f);fr[w]=f;f.addEventListener('load',tell)}
function go(w){cur=w;try{localStorage.setItem('hs_ws',w)}catch(e){}make(w);for(var k in fr)fr[k].className=k===w?'':'off';document.title=titles[w]||'HymnShow';tell();try{fr[w].contentWindow.focus()}catch(e){}}
addEventListener('message',function(e){var m=e.data||{};if(m.t==='go')go(m.w);else if(m.t==='title'){titles[m.w]=m.s;if(m.w===cur)document.title=m.s}});
go(cur)})();
</script></body></html>`;

let appHtml;
function startServer() {
  appHtml = fs.readFileSync(path.join(__dirname, 'app.html'));
  const server = http.createServer((req, res) => {
    // only this computer, and only by its own address
    if (req.headers.host !== `${HOST}:${PORT}`) { res.writeHead(403); return res.end(); }
    const u = req.url.split('?')[0];
    if (u === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(SHELL); }
    if (u === '/app') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(appHtml); }
    if (u === '/ping') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('hymnshow'); }
    res.writeHead(404); res.end();
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(PORT, HOST, () => resolve(server)); });
}

function parseFeatures(f) {
  const o = {};
  String(f || '').split(',').forEach(p => { const [k, v] = p.split('='); if (k && v !== undefined && !isNaN(+v)) o[k.trim()] = +v; });
  return o;
}

let mainWin = null;
function makeWindow() {
  mainWin = new BrowserWindow({
    width: 1366, height: 820, minWidth: 1000, minHeight: 640, show: false, backgroundColor: '#f3f5f9', icon: ICON, title: 'HymnShow',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, sandbox: false, spellcheck: false }
  });
  mainWin.once('ready-to-show', () => { mainWin.maximize(); mainWin.show(); });
  mainWin.on('closed', () => { mainWin = null; app.quit(); });
  mainWin.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  mainWin.webContents.setWindowOpenHandler(({ url, features }) => {
    if (url && url !== 'about:blank' && !url.startsWith(ORIGIN)) { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; }
    const f = parseFeatures(features), primary = screen.getPrimaryDisplay();
    // the display window: when it is asked for the exact area of another screen, make it a borderless full screen window there
    const d = screen.getAllDisplays().find(x => x.id !== primary.id && f.left === x.bounds.x && f.top === x.bounds.y && f.width === x.bounds.width && f.height === x.bounds.height);
    const base = { backgroundColor: '#000000', autoHideMenuBar: true, title: 'HymnShow Display', icon: ICON };
    if (d) return { action: 'allow', overrideBrowserWindowOptions: { ...base, x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height, frame: false, fullscreen: true, fullscreenable: true } };
    return { action: 'allow', overrideBrowserWindowOptions: { ...base, width: f.width || 854, height: f.height || 480, x: f.left, y: f.top } };
  });
  mainWin.loadURL(ORIGIN + '/');
}

ipcMain.handle('screens', () => {
  const p = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map(d => ({ left: d.bounds.x, top: d.bounds.y, width: d.bounds.width, height: d.bounds.height, primary: d.id === p, scale: d.scaleFactor, label: d.label || '' }));
});

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (mainWin) { if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); } });
  app.whenReady().then(async () => {
    try { await startServer(); }
    catch (e) { dialog.showErrorBox('HymnShow', 'HymnShow could not start because another program is using its port (' + PORT + '). Restart the computer and try again.'); return app.quit(); }
    // our own pages may use the folders, screens and fonts they ask for; nothing else may
    const ok = (wc, perm, origin) => String(origin || (wc && wc.getURL && wc.getURL()) || '').startsWith(ORIGIN);
    session.defaultSession.setPermissionCheckHandler((wc, perm, origin) => ok(wc, perm, origin));
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(ok(wc, perm)));
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }, { role: 'reload' }, { role: 'toggleDevTools' }] }]));
    makeWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
