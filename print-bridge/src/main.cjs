const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const { execFile } = require('node:child_process');
const {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  rmdirSync,
} = require('node:fs');
const { join } = require('node:path');
const { homedir, platform, tmpdir } = require('node:os');

const HTTP_PORT = Number(process.env.QR_PRINT_AGENT_PORT || 37931);
const HTTPS_PORT = Number(process.env.QR_PRINT_AGENT_HTTPS_PORT || 37932);
const DEFAULT_PRINTER = process.env.QR_PRINTER_NAME || '';
const DEFAULT_RAW_PRINTER_PORT = Number(process.env.QR_RAW_PRINTER_PORT || 9100);
const DISABLE_HTTPS = process.env.QR_PRINT_AGENT_DISABLE_HTTPS === '1';
const DISABLE_AUTO_LAUNCH = process.env.QR_PRINT_AGENT_DISABLE_AUTO_LAUNCH === '1';
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const CERT_DIR = join(homedir(), '.open-factory', 'qr-print-agent');
const CERT_PATH = join(CERT_DIR, 'localhost.crt');
const KEY_PATH = join(CERT_DIR, 'localhost.key');
const IS_WINDOWS = platform() === 'win32';
const IS_MAC = platform() === 'darwin';

let mainWindow = null;
let tray = null;
let selectedPrinter = DEFAULT_PRINTER;
let status = {
  api: 'starting',
  httpPort: HTTP_PORT,
  httpsPort: HTTPS_PORT,
  platform: platform(),
  selectedPrinter,
  lastPrint: '',
  lastError: '',
  update: '',
};

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, options, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

function runPowerShell(script, options = {}) {
  return run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    timeout: 15000,
    ...options,
  });
}

function send(res, code, body) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  res.end(JSON.stringify(body));
}

function parseRequestUrl(req) {
  return new URL(req.url || '/', 'http://127.0.0.1');
}

function normalizeRawPrinterTarget(ip, port) {
  const host = String(ip || '').trim();
  const targetPort = Number(port || DEFAULT_RAW_PRINTER_PORT);
  if (!host || host.length > 255 || /[^a-zA-Z0-9.:-]/.test(host)) {
    throw new Error('Invalid RAW printer host');
  }
  if (!Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) {
    throw new Error('Invalid RAW printer port');
  }
  return { host, port: targetPort };
}

function checkRawPrinter(ip, port) {
  const target = normalizeRawPrinterTarget(ip, port);
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: target.host, port: target.port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`RAW printer ${target.host}:${target.port} is not reachable`));
    }, 3500);

    socket.once('connect', () => {
      clearTimeout(timer);
      socket.end();
      resolve({ ok: true, reachable: true, ip: target.host, port: target.port });
    });
    socket.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function sendRawPrinter(ip, port, command) {
  const target = normalizeRawPrinterTarget(ip, port);
  const data = Buffer.from(String(command || ''), 'utf8');
  if (data.length < 1) throw new Error('RAW command is empty');
  if (data.length > 256 * 1024) throw new Error('RAW command is too large');

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: target.host, port: target.port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`RAW printer ${target.host}:${target.port} timeout`));
    }, 8000);

    socket.once('connect', () => {
      socket.write(data, () => socket.end());
    });
    socket.once('close', (hadError) => {
      clearTimeout(timer);
      if (!hadError) resolve({ ok: true, printer: `${target.host}:${target.port}`, bytes: data.length });
    });
    socket.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('Слишком большой макет печати');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function toArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function parseCupsPrinters(stdout) {
  const printers = [];
  let defaultPrinter = '';
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const printerMatch = line.match(/^printer\s+(\S+)\s+/i) || line.match(/^принтер\s+(\S+)\s+/i);
    if (printerMatch) printers.push({ name: printerMatch[1], raw: line, isDefault: false });
    const defaultMatch = line.match(/system default destination:\s*(\S+)/i) || line.match(/назначение системы по умолчанию:\s*(\S+)/i);
    if (defaultMatch) defaultPrinter = defaultMatch[1];
  }
  return printers.map((printer) => ({ ...printer, isDefault: printer.name === defaultPrinter }));
}

function parseWindowsPrinters(stdout) {
  try {
    return toArray(JSON.parse(String(stdout || '[]')))
      .filter((row) => row && row.Name)
      .map((row) => ({
        name: String(row.Name),
        raw: [row.DriverName ? `driver: ${row.DriverName}` : '', row.PortName ? `port: ${row.PortName}` : '', row.WorkOffline ? 'offline' : 'ready']
          .filter(Boolean)
          .join(' · '),
        isDefault: Boolean(row.Default),
      }));
  } catch {
    return [];
  }
}

async function listPrinters() {
  if (IS_WINDOWS) {
    const result = await runPowerShell(`
      Get-CimInstance Win32_Printer |
        Select-Object Name,Default,DriverName,PortName,WorkOffline |
        ConvertTo-Json -Compress
    `).catch((e) => ({ stdout: `${e.stdout || ''}\n${e.stderr || ''}` }));
    return parseWindowsPrinters(result.stdout);
  }

  const result = await run('lpstat', ['-p', '-d']).catch((e) => ({ stdout: `${e.stdout || ''}\n${e.stderr || ''}` }));
  return parseCupsPrinters(result.stdout);
}

async function writeImageToTemp(imageData) {
  const image = Buffer.from(String(imageData).slice('data:image/png;base64,'.length), 'base64');
  if (image.length < 100 || image.length > 5 * 1024 * 1024) throw new Error('Некорректный размер PNG-макета');
  const tempDir = mkdtempSync(join(tmpdir(), 'openfactory-print-'));
  const filePath = join(tempDir, 'label.png');
  writeFileSync(filePath, image);
  return { tempDir, filePath };
}

function cleanupTemp(tempDir, filePath) {
  if (filePath) {
    try { unlinkSync(filePath); } catch {}
  }
  if (tempDir) {
    try { rmdirSync(tempDir); } catch {}
  }
}

async function printImageWindows(filePath, printer) {
  const safePath = String(filePath).replace(/'/g, "''");
  const safePrinter = String(printer || '').replace(/'/g, "''");
  return runPowerShell(`
    Add-Type -AssemblyName System.Drawing
    $image = [System.Drawing.Image]::FromFile('${safePath}')
    try {
      $doc = New-Object System.Drawing.Printing.PrintDocument
      if ('${safePrinter}') { $doc.PrinterSettings.PrinterName = '${safePrinter}' }
      if (-not $doc.PrinterSettings.IsValid) { throw "Принтер '${safePrinter}' недоступен" }
      $doc.DocumentName = 'Open-Factory QR'
      $doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins 0,0,0,0
      $doc.add_PrintPage({
        param($sender, $event)
        $bounds = $event.MarginBounds
        if ($bounds.Width -le 0 -or $bounds.Height -le 0) { $bounds = $event.PageBounds }
        $event.Graphics.DrawImage($image, $bounds)
        $event.HasMorePages = $false
      })
      $doc.Print()
      Write-Output "sent"
    } finally {
      $image.Dispose()
    }
  `, { timeout: 20000 });
}

async function printImage(imageData, title, printer) {
  let tempDir = '';
  let filePath = '';
  try {
    const temp = await writeImageToTemp(imageData);
    tempDir = temp.tempDir;
    filePath = temp.filePath;
    const targetPrinter = String(printer || selectedPrinter || DEFAULT_PRINTER || '').trim();
    if (targetPrinter) selectedPrinter = targetPrinter;

    const result = IS_WINDOWS
      ? await printImageWindows(filePath, targetPrinter)
      : await run('lp', [
        ...(targetPrinter ? ['-d', targetPrinter] : []),
        '-t', String(title || 'Open-Factory QR').slice(0, 120),
        '-o', 'media=Custom.60x30mm',
        '-o', 'fit-to-page',
        '-o', 'position=center',
        filePath,
      ], { timeout: 15000 });

    status.selectedPrinter = targetPrinter;
    status.lastPrint = new Date().toLocaleString('ru-RU');
    status.lastError = '';
    pushStatus();
    return { ok: true, printer: targetPrinter || 'default', output: String(result.stdout || '').trim() };
  } finally {
    cleanupTemp(tempDir, filePath);
  }
}

function ensureCertificate() {
  if (existsSync(CERT_PATH) && existsSync(KEY_PATH)) return true;
  mkdirSync(CERT_DIR, { recursive: true });
  if (IS_WINDOWS) return createWindowsCertificate();
  const opensslConfigPath = join(CERT_DIR, 'localhost-openssl.cnf');
  writeFileSync(opensslConfigPath, `
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
x509_extensions = v3_req
[dn]
CN = localhost
O = Open-Factory
[v3_req]
subjectAltName = @alt_names
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
[alt_names]
DNS.1 = localhost
IP.1 = 127.0.0.1
`);
  try {
    require('node:child_process').execFileSync('openssl', [
      'req', '-x509', '-nodes', '-newkey', 'rsa:2048',
      '-keyout', KEY_PATH,
      '-out', CERT_PATH,
      '-days', '825',
      '-config', opensslConfigPath,
    ], { stdio: 'ignore' });
    if (IS_MAC) {
      run('security', ['add-trusted-cert', '-d', '-r', 'trustRoot', '-k', join(homedir(), 'Library', 'Keychains', 'login.keychain-db'), CERT_PATH]).catch(() => {});
    }
    return existsSync(CERT_PATH) && existsSync(KEY_PATH);
  } catch (e) {
    status.lastError = `Не удалось создать HTTPS сертификат: ${e.message || e}`;
    return false;
  }
}

function createWindowsCertificate() {
  try {
    const script = `
      $ErrorActionPreference = "Stop"
      $certDir = '${CERT_DIR.replace(/'/g, "''")}'
      $certPath = '${CERT_PATH.replace(/'/g, "''")}'
      $keyPath = '${KEY_PATH.replace(/'/g, "''")}'
      New-Item -ItemType Directory -Force -Path $certDir | Out-Null
      Add-Type -AssemblyName System.Security
      $rsa = [System.Security.Cryptography.RSA]::Create(2048)
      $subject = [System.Security.Cryptography.X509Certificates.X500DistinguishedName]::new("CN=localhost, O=Open-Factory")
      $request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new($subject, $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
      $san = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
      $san.AddDnsName("localhost")
      $san.AddIpAddress([System.Net.IPAddress]::Parse("127.0.0.1"))
      $request.CertificateExtensions.Add($san.Build())
      $cert = $request.CreateSelfSigned([DateTimeOffset]::Now.AddDays(-1), [DateTimeOffset]::Now.AddDays(825))
      $certPem = "-----BEGIN CERTIFICATE-----\`n" + [Convert]::ToBase64String($cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert), [Base64FormattingOptions]::InsertLineBreaks) + "\`n-----END CERTIFICATE-----\`n"
      $keyPem = "-----BEGIN PRIVATE KEY-----\`n" + [Convert]::ToBase64String($rsa.ExportPkcs8PrivateKey(), [Base64FormattingOptions]::InsertLineBreaks) + "\`n-----END PRIVATE KEY-----\`n"
      [IO.File]::WriteAllText($certPath, $certPem)
      [IO.File]::WriteAllText($keyPath, $keyPem)
      Import-Certificate -FilePath $certPath -CertStoreLocation Cert:\\CurrentUser\\Root | Out-Null
    `;
    require('node:child_process').execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], { stdio: 'ignore' });
    return existsSync(CERT_PATH) && existsSync(KEY_PATH);
  } catch (e) {
    status.lastError = `Не удалось создать Windows HTTPS сертификат: ${e.message || e}`;
    return false;
  }
}

function requestHandler(req, res) {
  const url = parseRequestUrl(req);
  if (req.method === 'OPTIONS') return send(res, 200, { ok: true });
  if (req.method === 'GET' && url.pathname === '/health') {
    return send(res, 200, { ok: true, app: 'Open-Factory Print Bridge', version: app.getVersion(), ...status });
  }
  if (req.method === 'GET' && url.pathname === '/raw/check') {
    checkRawPrinter(url.searchParams.get('ip'), url.searchParams.get('port'))
      .then((result) => send(res, 200, result))
      .catch((e) => send(res, 502, {
        ok: false,
        reachable: false,
        ip: url.searchParams.get('ip') || '',
        port: Number(url.searchParams.get('port') || DEFAULT_RAW_PRINTER_PORT),
        error: e.message || 'RAW printer is not reachable',
      }));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/printers') {
    listPrinters()
      .then((printers) => send(res, 200, { ok: true, app: 'desktop', platform: platform(), configuredPrinter: selectedPrinter, printers, devices: [] }))
      .catch((e) => send(res, 500, { error: e.message || 'Не удалось получить принтеры' }));
    return;
  }
  if (req.method === 'POST' && url.pathname === '/raw/print') {
    readJson(req)
      .then((body) => sendRawPrinter(body.ip, body.port, body.command || body.raw || body.tspl))
      .then((result) => {
        status.lastPrint = new Date().toLocaleString('ru-RU');
        status.lastError = '';
        pushStatus();
        send(res, 200, result);
      })
      .catch((e) => {
        status.lastError = e.message || 'RAW print failed';
        pushStatus();
        send(res, 502, { ok: false, error: status.lastError });
      });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/print') {
    readJson(req)
      .then((body) => printImage(body.imageData, body.title, body.printer))
      .then((result) => send(res, 200, result))
      .catch((e) => {
        status.lastError = e.message || 'Не удалось напечатать';
        pushStatus();
        send(res, 500, { error: status.lastError, stdout: e.stdout || '', stderr: e.stderr || '' });
      });
    return;
  }
  send(res, 404, { error: 'Not found' });
}

function startServers() {
  http.createServer(requestHandler).listen(HTTP_PORT, '127.0.0.1');
  if (DISABLE_HTTPS) {
    status.api = 'http-only';
    pushStatus();
    return;
  }
  if (ensureCertificate()) {
    https.createServer({ cert: readFileSync(CERT_PATH), key: readFileSync(KEY_PATH) }, requestHandler)
      .listen(HTTPS_PORT, '127.0.0.1', () => {
        status.api = 'ready';
        pushStatus();
      });
  } else {
    status.api = 'http-only';
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 720,
    height: 560,
    minWidth: 520,
    minHeight: 420,
    title: 'Open-Factory Print Bridge',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(join(__dirname, 'renderer.html'));
  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAPElEQVR4AWP4//8/AyWYYXAZAAkYGJgYkQwYGBg+M4CBgQGJAzExMRqYgYGBgQGJATEaQZqBqAaGowEAb8gD+fE35gQAAAAASUVORK5CYII=');
  tray = new Tray(icon);
  tray.setToolTip('Open-Factory Print Bridge');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Открыть', click: () => { mainWindow.show(); mainWindow.focus(); } },
    { label: 'Проверить обновления', click: () => checkUpdates() },
    { label: 'Открыть Open-Factory', click: () => shell.openExternal('https://open-factory.ru/') },
    { type: 'separator' },
    { label: 'Выход', click: () => { app.isQuiting = true; app.quit(); } },
  ]));
  tray.on('double-click', () => { mainWindow.show(); mainWindow.focus(); });
}

function setupAutoLaunch() {
  if (DISABLE_AUTO_LAUNCH) return;
  app.setLoginItemSettings({
    openAtLogin: true,
    openAsHidden: true,
  });
}

function checkUpdates() {
  if (!app.isPackaged) {
    status.update = 'auto-update работает в установленном приложении';
    pushStatus();
    return;
  }
  status.update = 'проверка обновлений...';
  pushStatus();
  autoUpdater.checkForUpdatesAndNotify().catch((e) => {
    status.update = `обновление недоступно: ${e.message || e}`;
    pushStatus();
  });
}

function setupUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', () => { status.update = 'найдено обновление, скачиваю'; pushStatus(); });
  autoUpdater.on('update-downloaded', () => { status.update = 'обновление скачано, установится при перезапуске'; pushStatus(); });
  autoUpdater.on('update-not-available', () => { status.update = 'установлена актуальная версия'; pushStatus(); });
  autoUpdater.on('error', (e) => { status.update = `ошибка обновления: ${e.message || e}`; pushStatus(); });
  setTimeout(checkUpdates, 5000);
  setInterval(checkUpdates, 6 * 60 * 60 * 1000);
}

function pushStatus() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bridge-status', { ...status, selectedPrinter });
  }
}

ipcMain.handle('bridge:get-status', () => ({ ...status, selectedPrinter, version: app.getVersion() }));
ipcMain.handle('bridge:list-printers', async () => listPrinters());
ipcMain.handle('bridge:set-printer', (_event, printer) => {
  selectedPrinter = String(printer || '');
  status.selectedPrinter = selectedPrinter;
  pushStatus();
  return selectedPrinter;
});
ipcMain.handle('bridge:check-updates', () => checkUpdates());

app.whenReady().then(() => {
  setupAutoLaunch();
  startServers();
  createWindow();
  createTray();
  setupUpdater();
});

app.on('window-all-closed', (event) => {
  event.preventDefault();
});
