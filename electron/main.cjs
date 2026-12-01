// Kova Studio — main process.
// Owns: local data file, encrypted API keys, AI calls (streamed), web research, reminders.
const { app, BrowserWindow, ipcMain, safeStorage, Notification, dialog, shell, nativeTheme, globalShortcut, screen, net } = require('electron');
// Chromium's network stack: honours system proxy settings and certificates (college / office networks).
const fetch = (...a) => net.fetch(...a);
const path = require('node:path');
const fs = require('node:fs');

const isDev = process.env.KOVA_DEV === '1';
if (process.env.KOVA_USER_DATA) app.setPath('userData', process.env.KOVA_USER_DATA);
let win = null;
let captureWin = null;
const pendingCaptures = [];
const CAPTURE_KEY = 'CommandOrControl+Shift+Space';

// ---------- storage ----------
const dataDir = () => app.getPath('userData');
const dataFile = () => path.join(dataDir(), 'kova-data.json');
const secretsFile = () => path.join(dataDir(), 'kova-secrets.bin');

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
function backupOnce() {
  // one rolling daily backup, so a bad save never loses everything
  const f = dataFile();
  if (!fs.existsSync(f)) return;
  const day = new Date().toISOString().slice(0, 10);
  const b = path.join(dataDir(), 'backups', `kova-data-${day}.json`);
  if (!fs.existsSync(b)) {
    fs.mkdirSync(path.dirname(b), { recursive: true });
    fs.copyFileSync(f, b);
    const all = fs.readdirSync(path.dirname(b)).sort();
    while (all.length > 14) fs.unlinkSync(path.join(path.dirname(b), all.shift()));
  }
}

function getSecrets() {
  try {
    const buf = fs.readFileSync(secretsFile());
    const text = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(buf) : buf.toString('utf8');
    return JSON.parse(text);
  } catch { return {}; }
}
function setSecrets(obj) {
  const text = JSON.stringify(obj);
  const buf = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(text) : Buffer.from(text, 'utf8');
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(secretsFile(), buf);
}

ipcMain.handle('data:load', () => readJSON(dataFile(), null));
ipcMain.handle('data:save', (_e, data) => { writeAtomic(dataFile(), JSON.stringify(data, null, 1)); return true; });
ipcMain.handle('secrets:status', () => {
  const s = getSecrets();
  return { ai: !!s.aiKey, search: !!s.searchKey, encrypted: safeStorage.isEncryptionAvailable() };
});
ipcMain.handle('secrets:set', (_e, patch) => {
  const s = { ...getSecrets() };
  for (const [k, v] of Object.entries(patch)) { if (v) s[k] = v; else delete s[k]; }
  setSecrets(s);
  return true;
});

// ---------- AI (OpenAI-compatible; NVIDIA by default) ----------
const controllers = new Map();

async function chatStream({ id, baseUrl, model, messages, temperature = 0.7, maxTokens = 1800 }, sender) {
  const key = getSecrets().aiKey;
  if (!key && !/localhost|127\.0\.0\.1/.test(baseUrl)) throw new Error('NO_KEY');
  const ctrl = new AbortController();
  controllers.set(id, ctrl);
  try {
    const res = await fetch(baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream: true }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      if (res.status === 401 || res.status === 403) throw new Error('BAD_KEY');
      if (res.status === 404) throw new Error(`MODEL_NOT_FOUND:${model}`);
      if (res.status === 429) throw new Error('RATE_LIMIT');
      throw new Error(`HTTP ${res.status}: ${body.slice(0, 300)}`);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', full = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const j = JSON.parse(payload);
          const delta = j.choices?.[0]?.delta?.content || '';
          if (delta) { full += delta; sender.send('ai:chunk', { id, delta }); }
        } catch { /* partial line */ }
      }
    }
    return full;
  } finally { controllers.delete(id); }
}

ipcMain.handle('ai:chat', async (e, req) => {
  try { return { ok: true, text: await chatStream(req, e.sender) }; }
  catch (err) {
    if (err.name === 'AbortError') return { ok: false, error: 'CANCELLED' };
    return { ok: false, error: String(err.message || err) };
  }
});
ipcMain.handle('ai:models', async (_e, { baseUrl }) => {
  const key = getSecrets().aiKey;
  if (!key && !/localhost|127\.0\.0\.1/.test(baseUrl)) return { ok: false, error: 'NO_KEY' };
  try {
    const res = await fetch(baseUrl.replace(/\/$/, '') + '/models', { headers: { Accept: 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) } });
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'BAD_KEY' };
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const j = await res.json();
    const ids = [...new Set((j.data || j.models || []).map(m => m.id || m.name).filter(Boolean))];
    return { ok: true, ids };
  } catch (err) { return { ok: false, error: String(err.message || err) }; }
});
ipcMain.handle('ai:cancel', (_e, id) => { controllers.get(id)?.abort(); return true; });

// Vision: read numbers from an insights screenshot. Tries the standard OpenAI image format first,
// then NVIDIA's inline <img> format, which some hosted vision models expect.
ipcMain.handle('ai:vision', async (_e, { baseUrl, model, prompt, image }) => {
  const key = getSecrets().aiKey;
  if (!key && !/localhost|127\.0\.0\.1/.test(baseUrl)) return { ok: false, error: 'NO_KEY' };
  const call = async (content) => {
    const res = await fetch(baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model, messages: [{ role: 'user', content }], temperature: 0, max_tokens: 500, stream: false }),
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, status: res.status, error: text.slice(0, 300) };
    try { return { ok: true, text: JSON.parse(text).choices?.[0]?.message?.content || '' }; }
    catch { return { ok: false, status: 0, error: 'Unreadable response' }; }
  };
  try {
    let r = await call([{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image } }]);
    if (!r.ok && [400, 415, 422].includes(r.status)) r = await call(`${prompt} <img src="${image}" />`);
    if (r.ok) return r;
    if (r.status === 401 || r.status === 403) return { ok: false, error: 'BAD_KEY' };
    if (r.status === 404) return { ok: false, error: `MODEL_NOT_FOUND:${model}` };
    if (r.status === 429) return { ok: false, error: 'RATE_LIMIT' };
    return { ok: false, error: `HTTP ${r.status}: ${r.error}` };
  } catch (err) { return { ok: false, error: String(err.message || err) }; }
});

ipcMain.handle('ai:test', async (_e, { baseUrl, model }) => {
  const key = getSecrets().aiKey;
  try {
    const res = await fetch(baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with the single word: ready' }], max_tokens: 5 }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `${res.status} ${(await res.text()).slice(0, 200)}` };
  } catch (err) { return { ok: false, error: String(err.message || err) }; }
});

// ---------- Web research ----------
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}
function htmlToText(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim();
  let body = html
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  body = decodeEntities(body).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return { title: decodeEntities(title), text: body };
}

async function searchDDG(query, n) {
  const res = await fetch('https://html.duckduckgo.com/html/', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ q: query }).toString(),
  });
  const html = await res.text();
  const out = [];
  const re = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) && out.length < n) {
    let url = decodeEntities(m[1]);
    const u = url.match(/[?&]uddg=([^&]+)/);
    if (u) url = decodeURIComponent(u[1]);
    if (!/^https?:/.test(url) || /duckduckgo\.com\/y\.js/.test(url)) continue;
    out.push({ url, title: decodeEntities(m[2].replace(/<[^>]+>/g, '')).trim() });
  }
  return out;
}
async function searchTavily(query, n, key) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: key, query, max_results: n }),
  });
  if (!res.ok) throw new Error(`Search service error ${res.status}`);
  const j = await res.json();
  return (j.results || []).map(r => ({ url: r.url, title: r.title, text: r.content }));
}
async function fetchPage(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: ctrl.signal, redirect: 'follow' });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('html')) return null;
    const { title, text } = htmlToText(await res.text());
    return { title, text: text.slice(0, 6000) };
  } catch { return null; } finally { clearTimeout(t); }
}

ipcMain.handle('research:gather', async (e, { id, query, urls = [], provider = 'duckduckgo', count = 5 }) => {
  const progress = (msg) => e.sender.send('research:progress', { id, msg });
  try {
    let hits = [];
    if (query) {
      progress('Searching the web…');
      const key = getSecrets().searchKey;
      hits = provider === 'tavily' && key ? await searchTavily(query, count, key) : await searchDDG(query, count);
    }
    for (const u of urls) if (!hits.some(h => h.url === u)) hits.unshift({ url: u, title: u });
    const sources = [];
    for (const h of hits.slice(0, count + urls.length)) {
      progress(`Reading ${new URL(h.url).hostname}…`);
      const page = await fetchPage(h.url);
      const text = page?.text || h.text || '';
      if (text.length > 200) sources.push({ url: h.url, title: page?.title || h.title || h.url, text });
    }
    return { ok: true, sources };
  } catch (err) { return { ok: false, error: String(err.message || err), sources: [] }; }
});

// ---------- misc ----------
ipcMain.handle('shell:open', (_e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('notify', (_e, { title, body }) => {
  if (Notification.isSupported()) {
    const n = new Notification({ title, body, silent: false });
    n.on('click', () => { win?.show(); win?.focus(); });
    n.show();
  }
});
ipcMain.handle('file:export', async (_e, { name, content, ext = 'md' }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
  });
  if (canceled || !filePath) return false;
  fs.writeFileSync(filePath, content);
  return true;
});
ipcMain.handle('file:backup-all', async (_e, content) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: `kova-backup-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  fs.writeFileSync(filePath, content);
  return true;
});
ipcMain.handle('file:import', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
  if (canceled || !filePaths[0]) return null;
  return fs.readFileSync(filePaths[0], 'utf8');
});
ipcMain.handle('app:info', () => ({ version: app.getVersion(), dataDir: dataDir(), platform: process.platform }));
ipcMain.handle('app:open-data-folder', () => shell.openPath(dataDir()));

// ---------- window ----------
const stateFile = () => path.join(dataDir(), 'window.json');
function loadBounds() {
  const b = readJSON(stateFile(), null);
  if (!b) return { width: 1440, height: 900 };
  const visible = screen.getAllDisplays().some(d => b.x >= d.bounds.x - 50 && b.y >= d.bounds.y - 50 && b.x < d.bounds.x + d.bounds.width - 100 && b.y < d.bounds.y + d.bounds.height - 100);
  return visible ? b : { width: b.width, height: b.height, maximized: b.maximized };
}
const THEMES = { dark: { bg: '#0B0B0F', sym: '#A1A1AA' }, light: { bg: '#F7F6F3', sym: '#55555F' } };

function createWindow() {
  nativeTheme.themeSource = 'dark';
  const bounds = loadBounds();
  win = new BrowserWindow({
    ...bounds, minWidth: 1080, minHeight: 680,
    backgroundColor: '#0B0B0F',
    title: 'Kova Studio',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    titleBarOverlay: process.platform === 'darwin' ? undefined : { color: '#0B0B0F', symbolColor: '#A1A1AA', height: 40 },
    trafficLightPosition: { x: 16, y: 13 },
    show: false,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  win.once('ready-to-show', () => { if (bounds.maximized) win.maximize(); win.show(); });
  const saveBounds = () => { try { writeAtomic(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch {} };
  win.on('close', saveBounds);
  win.webContents.on('did-finish-load', () => { while (pendingCaptures.length) win.webContents.send('capture:item', pendingCaptures.shift()); });
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  if (isDev) win.loadURL('http://localhost:5173');
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

// ---------- quick capture ----------
function openCapture() {
  if (captureWin) { captureWin.show(); captureWin.focus(); return; }
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  captureWin = new BrowserWindow({
    width: 620, height: 132, x: Math.round(d.workArea.x + (d.workArea.width - 620) / 2), y: Math.round(d.workArea.y + d.workArea.height * 0.22),
    frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, show: false, transparent: true, hasShadow: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  if (isDev) captureWin.loadURL('http://localhost:5173/#capture');
  else captureWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: 'capture' });
  captureWin.once('ready-to-show', () => { captureWin.show(); captureWin.focus(); });
  captureWin.on('blur', () => captureWin?.hide());
  captureWin.on('closed', () => { captureWin = null; });
}
ipcMain.handle('capture:submit', (_e, item) => {
  captureWin?.hide();
  if (win && !win.webContents.isLoading()) win.webContents.send('capture:item', item);
  else { pendingCaptures.push(item); if (!win) createWindow(); }
  if (Notification.isSupported()) new Notification({ title: item.kind === 'hook' ? 'Hook saved' : 'Idea captured', body: item.text.slice(0, 120), silent: true }).show();
});
ipcMain.handle('capture:close', () => captureWin?.hide());
ipcMain.handle('capture:enable', (_e, on) => {
  globalShortcut.unregister(CAPTURE_KEY);
  if (on) return globalShortcut.register(CAPTURE_KEY, openCapture);
  return false;
});
ipcMain.handle('theme:set', (_e, t) => {
  const c = THEMES[t] || THEMES.dark;
  nativeTheme.themeSource = t === 'light' ? 'light' : 'dark';
  if (!win) return;
  win.setBackgroundColor(c.bg);
  if (process.platform !== 'darwin') { try { win.setTitleBarOverlay({ color: c.bg, symbolColor: c.sym, height: 40 }); } catch {} }
});

// ---------- auto-update (GitHub Releases) ----------
// Windows + Linux AppImage: download in the background, install on restart.
// macOS: Apple only allows self-updating for signed apps, so we announce the release and link to it.
const RELEASES_URL = 'https://github.com/venukumaraitech/kova-creator-studio/releases/latest';
let updateState = { state: 'idle', current: app.getVersion() };
let autoUpdater = null;
const canSelfUpdate = () => app.isPackaged && process.platform !== 'darwin' && !(process.platform === 'linux' && !process.env.APPIMAGE);
function sendUpdate(patch) {
  updateState = { ...updateState, ...patch, current: app.getVersion() };
  win?.webContents.send('update:status', updateState);
}
function notesToText(n) {
  if (!n) return '';
  const raw = Array.isArray(n) ? n.map(x => x.note || '').join('\n') : String(n);
  return raw.replace(/<[^>]+>/g, '').trim().slice(0, 1200);
}
function initUpdater() {
  if (!app.isPackaged) return;
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }
  // Test hook: point at a local folder served over HTTP instead of GitHub Releases.
  if (process.env.KOVA_UPDATE_URL) autoUpdater.setFeedURL({ provider: 'generic', url: process.env.KOVA_UPDATE_URL });
  autoUpdater.autoDownload = canSelfUpdate();
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdate({ state: 'checking', error: undefined }));
  autoUpdater.on('update-not-available', () => sendUpdate({ state: 'none', checkedAt: Date.now() }));
  autoUpdater.on('update-available', i => {
    sendUpdate({ state: canSelfUpdate() ? 'downloading' : 'available', version: i.version, notes: notesToText(i.releaseNotes), percent: 0, url: RELEASES_URL });
    if (!canSelfUpdate() && Notification.isSupported()) new Notification({ title: `Kova Studio ${i.version} is out`, body: 'Click to download the new version.' }).on('click', () => shell.openExternal(RELEASES_URL)).show();
  });
  autoUpdater.on('download-progress', p => sendUpdate({ state: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', i => {
    sendUpdate({ state: 'ready', version: i.version, notes: notesToText(i.releaseNotes) });
    if (Notification.isSupported()) new Notification({ title: 'Update ready', body: `Kova Studio ${i.version} will install when you restart.` }).show();
  });
  autoUpdater.on('error', err => sendUpdate({ state: 'error', error: String(err?.message || err).split('\n')[0].slice(0, 200) }));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 4 * 3600e3);
}
ipcMain.handle('update:get', () => ({ ...updateState, packaged: app.isPackaged, selfUpdate: canSelfUpdate(), current: app.getVersion() }));
ipcMain.handle('update:check', async () => {
  if (!autoUpdater) return { ...updateState, state: app.isPackaged ? 'error' : 'dev', error: app.isPackaged ? 'Updater unavailable' : undefined };
  try { await autoUpdater.checkForUpdates(); } catch (e) { sendUpdate({ state: 'error', error: String(e?.message || e).slice(0, 200) }); }
  return updateState;
});
ipcMain.handle('update:install', () => { if (autoUpdater && updateState.state === 'ready') setImmediate(() => autoUpdater.quitAndInstall(false, true)); else shell.openExternal(RELEASES_URL); });

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('will-quit', () => globalShortcut.unregisterAll());

app.whenReady().then(() => {
  try { backupOnce(); } catch {}
  createWindow();
  initUpdater();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
