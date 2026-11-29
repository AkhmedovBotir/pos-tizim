const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require('electron')
const path = require('node:path')
const { execFile, spawn } = require('node:child_process')
const { promisify } = require('node:util')
const { startPrintServer, stopPrintServer, silentPrint, listPrinters } = require('./printServer.cjs')

const execFileAsync = promisify(execFile)

const isDev = !app.isPackaged
const printServiceOnly = process.argv.includes('--print-service')

/** @type {Tray | null} */
let tray = null
/** @type {BrowserWindow | null} */
let mainWindow = null

function iconPath() {
  return path.join(__dirname, '..', 'public', 'icons', 'icon-512.png')
}

function createWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show()
    mainWindow.focus()
    return mainWindow
  }

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 800,
    minHeight: 600,
    title: 'POS Store Panel',
    icon: iconPath(),
    autoHideMenuBar: true,
    show: !printServiceOnly,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.on('close', (e) => {
    if (process.platform === 'win32' && !app.isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5174')
    if (!printServiceOnly) mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
  return mainWindow
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) createWindow()
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show()
    mainWindow.focus()
  }
}

function ensureTray() {
  if (tray || process.platform !== 'win32') return
  let image = nativeImage.createFromPath(iconPath())
  if (image.isEmpty()) image = nativeImage.createEmpty()
  else image = image.resize({ width: 16, height: 16 })
  tray = new Tray(image)
  tray.setToolTip('POS Store — avto-chek ishlayapti (127.0.0.1:17325)')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'POS Store ochish', click: () => showMainWindow() },
      { label: 'Chop: 127.0.0.1:17325 ✓', enabled: false },
      { type: 'separator' },
      {
        label: 'Chiqish (chop o‘chadi)',
        click: () => {
          app.isQuitting = true
          void stopPrintServer().finally(() => app.quit())
        },
      },
    ]),
  )
  tray.on('double-click', () => showMainWindow())
}

/** Registry Run — setLoginItemSettings dan ishonchliroq */
function enableAutostartRegistry() {
  if (!app.isPackaged || process.platform !== 'win32') return
  try {
    const exe = process.execPath
    const value = `"${exe}" --print-service`
    spawn(
      'reg',
      [
        'add',
        'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
        '/v',
        'POSStorePrint',
        '/t',
        'REG_SZ',
        '/d',
        value,
        '/f',
      ],
      { windowsHide: true, detached: true, stdio: 'ignore' },
    ).unref()
  } catch (err) {
    console.warn('autostart registry:', err)
  }
  try {
    app.setLoginItemSettings({
      openAtLogin: true,
      openAsHidden: true,
      args: ['--print-service'],
    })
  } catch (err) {
    console.warn('autostart loginItem:', err)
  }
}

function handleProtocolUrl(url) {
  const u = String(url || '')
  if (u.includes('ensure-print') || u.includes('print-service') || u.startsWith('pos-store:')) {
    void startPrintServer()
    ensureTray()
    enableAutostartRegistry()
  }
  if (u.includes('open') || u.includes('app')) {
    showMainWindow()
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, argv) => {
    const proto = (argv || []).find((a) => String(a).startsWith('pos-store:'))
    if (proto) handleProtocolUrl(proto)
    else showMainWindow()
  })
}

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('pos-store', process.execPath, [path.resolve(process.argv[1])])
  }
} else if (app.isPackaged) {
  app.setAsDefaultProtocolClient('pos-store')
}

app.whenReady().then(async () => {
  const srv = await startPrintServer()
  console.log('[print-server]', srv)

  if (process.platform === 'win32') {
    enableAutostartRegistry()
    ensureTray()
  }

  const protoArg = process.argv.find((a) => String(a).startsWith('pos-store:'))
  if (protoArg) handleProtocolUrl(protoArg)

  if (!printServiceOnly) {
    createWindow()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('open-url', (event, url) => {
  event.preventDefault()
  handleProtocolUrl(url)
})

app.on('window-all-closed', () => {
  if (process.platform === 'darwin') app.quit()
})

app.on('before-quit', () => {
  app.isQuitting = true
})

ipcMain.handle('app:getVersion', () => app.getVersion())

ipcMain.handle('print:ensureService', async () => {
  const srv = await startPrintServer()
  if (process.platform === 'win32') {
    enableAutostartRegistry()
    ensureTray()
  }
  return { ok: Boolean(srv?.ok !== false), port: 17325, ...srv, autostart: true }
})

ipcMain.handle('print:wakeProtocol', async () => ({
  ok: true,
  url: 'pos-store://ensure-print',
}))

ipcMain.handle('devices:listPrinters', async () => {
  try {
    const printers = await listPrinters()
    return { ok: true, printers }
  } catch (err) {
    return { ok: false, printers: [], error: err instanceof Error ? err.message : String(err) }
  }
})

ipcMain.handle('devices:listUsb', async () => {
  if (process.platform !== 'win32') {
    return { ok: true, devices: [], note: 'USB ro‘yxat faqat Windows da' }
  }
  const ps = `
    $ErrorActionPreference = 'SilentlyContinue'
    Get-PnpDevice -PresentOnly |
      Where-Object {
        $_.Class -match 'USB|Printer|HIDClass|Image|Ports' -or
        $_.FriendlyName -match 'Xprinter|Printer|Scanner|Scan|Barcode|HID|USB'
      } |
      Select-Object -First 40 FriendlyName, Class, Status, InstanceId |
      ConvertTo-Json -Compress
  `
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { windowsHide: true, timeout: 15000, maxBuffer: 2 * 1024 * 1024 },
    )
    let raw = (stdout || '').trim()
    if (!raw) return { ok: true, devices: [] }
    let parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) parsed = [parsed]
    const devices = parsed.map((d) => ({
      name: d.FriendlyName || 'USB qurilma',
      className: d.Class || '',
      status: d.Status || '',
      instanceId: d.InstanceId || '',
      kind:
        /printer/i.test(String(d.Class || '') + String(d.FriendlyName || ''))
          ? 'printer'
          : /hid|scan|barcode|image/i.test(String(d.Class || '') + String(d.FriendlyName || ''))
            ? 'scanner'
            : 'usb',
    }))
    return { ok: true, devices }
  } catch (err) {
    return {
      ok: false,
      devices: [],
      error: err instanceof Error ? err.message : String(err),
    }
  }
})

ipcMain.handle('print:silent', async (_event, payload = {}) => {
  return silentPrint({
    html: payload.html || '',
    deviceName: payload.deviceName,
    paperWidthMm: payload.paperWidthMm,
  })
})
