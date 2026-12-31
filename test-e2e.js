// Starts the real Electron app and checks the basics. Run with: xvfb-run -a node test-e2e.js
const { _electron: electron } = require('playwright');
(async () => {
  const app = await electron.launch({ executablePath: require('path').join(__dirname,'node_modules/electron/dist/electron'), args: ['.', '--no-sandbox'] });
  const win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded'); await win.waitForTimeout(2500);
  const fr = win.frames().find(f => /\/app\?ws=h/.test(f.url()));
  const ok = (n, v, d) => console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(d)));
  ok('shell loaded on 127.0.0.1:47616', /127\.0\.0\.1:47616/.test(win.url()), win.url());
  ok('hymns frame loaded', !!fr);
  ok('native screen list present', await fr.evaluate(() => !!window.top.hsNative));
  const scr = await fr.evaluate(() => window.top.hsNative.screens());
  ok('screens returned', Array.isArray(scr) && scr.length >= 1, scr);
  ok('File System Access API available', await fr.evaluate(() => typeof showDirectoryPicker === 'function'));
  ok('Go live button present', await fr.evaluate(() => !!document.getElementById('dispbtn')));
  // open the display window the way the app does
  const pop = app.waitForEvent('window');
  fr.evaluate(() => openDisplay()); await win.waitForTimeout(800);
  ok('one screen -> in-app advice shown', await fr.evaluate(() => !document.getElementById('dlg').hidden && /Win \+ P/.test(document.getElementById('dlgm').textContent)));
  await fr.evaluate(() => document.getElementById('dlgo').click());
  const dw = await pop; await dw.waitForTimeout(1500);
  ok('display window opened', !!dw);
  ok('display has box', await dw.evaluate(() => !!document.getElementById('box')));
  await app.close();
})();
