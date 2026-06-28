const { app, BrowserWindow, Menu, Tray, nativeImage, shell, dialog } = require('electron');
const { fork } = require('node:child_process');
const { existsSync, readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join, dirname } = require('node:path');
const { homedir, platform } = require('node:os');

const IS_MAC = platform() === 'darwin';
const IS_WIN = platform() === 'win32';
const DATA_DIR = join(homedir(), '.smartspace-builder');
const DB_PATH = join(DATA_DIR, 'warehouse.db');

let mainWindow = null;
let tray = null;
let serverProcess = null;
let serverReady = false;

function ensureDataDir() {
  mkdirSync(DATA_DIR, { recursive: true });
}

function getServerDir() {
  if (app.isPackaged) {
    const extra = join(process.resourcesPath, 'server-node-modules');
    return { src: join(__dirname, '..', '..', 'server'), nodeModules: extra };
  }
  return { src: join(__dirname, '..', '..', 'server'), nodeModules: join(__dirname, '..', '..', 'server', 'node_modules') };
}

function getDistDir() {
  if (app.isPackaged) {
    return join(__dirname, '..', '..');
  }
  return join(__dirname, '..', '..', 'dist');
}

function startServer() {
  if (serverProcess) return;

  ensureDataDir();
  const { src: serverSrc, nodeModules } = getServerDir();
  const distDir = getDistDir();

  if (!app.isPackaged && !existsSync(distDir)) {
    console.error('dist/ не найден. Сначала выполните: npm run build');
    return;
  }

  serverProcess = fork(join(serverSrc, 'src', 'index.js'), [], {
    cwd: serverSrc,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: '3001',
      DB_PATH,
      STATIC_DIR: distDir,
      NODE_PATH: nodeModules,
    },
    stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
  });

  serverProcess.stdout?.on('data', (data) => {
    const msg = data.toString().trim();
    console.log(`[server] ${msg}`);
    if (msg.includes('Сервер запущен') || msg.includes('listening') || msg.includes('port')) {
      serverReady = true;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.loadURL('http://127.0.0.1:3001');
      }
    }
  });

  serverProcess.stderr?.on('data', (data) => {
    console.error(`[server error] ${data.toString().trim()}`);
  });

  serverProcess.on('exit', (code) => {
    console.log(`[server] exited with code ${code}`);
    serverProcess = null;
    serverReady = false;
  });

  serverProcess.on('error', (err) => {
    console.error(`[server] failed to start:`, err);
    serverProcess = null;
  });
}

function stopServer() {
  if (serverProcess) {
    try {
      serverProcess.kill('SIGTERM');
    } catch {}
    serverProcess = null;
    serverReady = false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Smartspace Builder',
    icon: join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false,
  });

  mainWindow.loadFile(join(__dirname, 'renderer.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function createMenu() {
  const template = [
    {
      label: 'Smartspace Builder',
      submenu: [
        { role: 'about', label: 'О программе' },
        { type: 'separator' },
        { role: 'hide', label: 'Скрыть' },
        { role: 'hideOthers', label: 'Скрыть остальные' },
        { type: 'separator' },
        { role: 'quit', label: 'Выход' },
      ],
    },
    {
      label: 'Правка',
      submenu: [
        { role: 'undo', label: 'Отменить' },
        { role: 'redo', label: 'Повторить' },
        { type: 'separator' },
        { role: 'cut', label: 'Вырезать' },
        { role: 'copy', label: 'Копировать' },
        { role: 'paste', label: 'Вставить' },
        { role: 'selectAll', label: 'Выделить всё' },
      ],
    },
    {
      label: 'Вид',
      submenu: [
        { role: 'reload', label: 'Обновить' },
        { role: 'forceReload', label: 'Обновить (сброс кэша)' },
        { role: 'toggleDevTools', label: 'Инструменты разработчика' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Сбросить масштаб' },
        { role: 'zoomIn', label: 'Увеличить' },
        { role: 'zoomOut', label: 'Уменьшить' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Полный экран' },
      ],
    },
    {
      label: 'Окно',
      submenu: [
        { role: 'minimize', label: 'Свернуть' },
        { role: 'zoom', label: 'Развернуть' },
        ...(IS_MAC ? [
          { type: 'separator' },
          { role: 'front', label: 'Поверх всех окон' },
        ] : [
          { role: 'close', label: 'Закрыть' },
        ]),
      ],
    },
    {
      label: 'Помощь',
      submenu: [
        {
          label: 'Открыть Open-Factory',
          click: () => shell.openExternal('https://open-factory.ru/'),
        },
        {
          label: 'О приложении',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'О Smartspace Builder',
              message: `Smartspace Builder v${app.getVersion()}`,
              detail: 'Автономная десктоп-версия системы управления складом.\nРаботает полностью оффлайн.',
            });
          },
        },
      ],
    },
  ];

  if (!IS_MAC) {
    template.unshift({
      label: 'Файл',
      submenu: [
        {
          label: 'О программе',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'О Smartspace Builder',
              message: `Smartspace Builder v${app.getVersion()}`,
              detail: 'Автономная десктоп-версия системы управления складом.\nРаботает полностью оффлайн.',
            });
          },
        },
        { type: 'separator' },
        { role: 'quit', label: 'Выход' },
      ],
    });
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  const iconSize = IS_MAC ? 22 : 32;
  try {
    const iconPath = join(__dirname, '..', 'assets', 'tray.png');
    let icon;
    if (existsSync(iconPath)) {
      icon = nativeImage.createFromPath(iconPath);
    } else {
      icon = nativeImage.createFromDataURL(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAPElEQVR4AWP4//8/AyWYYXAZAAkYGJgYkQwYGBg+M4CBgQGJAzExMRqYgYGBgQGJATEaQZqBqAaGowEAb8gD+fE35gQAAAAASUVORK5CYII='
      );
    }
    tray = new Tray(icon.resize({ width: iconSize, height: iconSize }));
    tray.setToolTip('Smartspace Builder');
    tray.setContextMenu(Menu.buildFromTemplate([
      {
        label: 'Открыть',
        click: () => { mainWindow.show(); mainWindow.focus(); },
      },
      { type: 'separator' },
      {
        label: 'Выход',
        click: () => { app.isQuiting = true; app.quit(); },
      },
    ]));
    tray.on('double-click', () => { mainWindow.show(); mainWindow.focus(); });
  } catch {}
}

function setupAutoLaunch() {
  app.setLoginItemSettings({
    openAtLogin: true,
    openAsHidden: true,
  });
}

app.whenReady().then(() => {
  setupAutoLaunch();
  createMenu();
  createTray();
  createWindow();
  startServer();

  // Fallback: если сервер не ответил за 10 секунд, показываем сплеш
  setTimeout(() => {
    if (!serverReady && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL('http://127.0.0.1:3001').catch(() => {});
    }
  }, 10000);
});

app.on('window-all-closed', () => {
  // На Mac приложение остаётся в трее
});

app.on('before-quit', () => {
  app.isQuiting = true;
  stopServer();
});

app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});
