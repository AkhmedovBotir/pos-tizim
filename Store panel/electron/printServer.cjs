/**
 * Lokal chop xizmati (127.0.0.1:17325) — web brauzer ham shu yerga uradi.
 * Bat / Python agent kerak emas: Electron o‘zi silent print qiladi.
 */
const http = require('node:http')
const { BrowserWindow } = require('electron')

const PORT = Number(process.env.POS_PRINT_AGENT_PORT || 17325)
const HOST = '127.0.0.1'

/** @type {import('http').Server | null} */
let server = null

function pnaHeaders(req, extra = {}) {
  const origin = req.headers.origin || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':
      req.headers['access-control-request-headers'] || 'Content-Type',
    'Access-Control-Allow-Private-Network': 'true',
    'Content-Type': 'application/json; charset=utf-8',
    ...extra,
  }
}

function sendJson(res, req, status, body) {
  const data = JSON.stringify(body)
  res.writeHead(status, pnaHeaders(req, { 'Content-Length': Buffer.byteLength(data) }))
  res.end(data)
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return {}
  }
}

async function listPrinters() {
  const existing = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed())
  const win =
    existing ||
    new BrowserWindow({
      show: false,
      width: 100,
      height: 100,
      webPreferences: { contextIsolation: true, nodeIntegration: false },
    })
  const ephemeral = !existing
  try {
    const list = await win.webContents.getPrintersAsync()
    return (list || []).map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      description: p.description || '',
      status: typeof p.status === 'number' ? p.status : 0,
      isDefault: Boolean(p.isDefault),
    }))
  } finally {
    if (ephemeral && !win.isDestroyed()) win.close()
  }
}

/**
 * Oynasiz chop (Electron webContents.print silent).
 */
async function silentPrint({ html, deviceName, paperWidthMm }) {
  const printer = String(deviceName || '').trim()
  if (!html) return { ok: false, error: 'HTML yo‘q' }
  if (!printer) return { ok: false, error: 'Printer tanlanmagan (deviceName)' }

  const paperMm = Number(paperWidthMm) === 80 ? 80 : 58
  const printWin = new BrowserWindow({
    show: false,
    width: Math.max(220, Math.round(paperMm * 5)),
    height: 1000,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  })

  try {
    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    await printWin.webContents.executeJavaScript(`
      new Promise((resolve) => {
        const imgs = Array.from(document.images || []);
        if (!imgs.length) { resolve(true); return; }
        let left = imgs.length;
        const done = () => { left -= 1; if (left <= 0) resolve(true); };
        imgs.forEach((img) => {
          if (img.complete) done();
          else { img.addEventListener('load', done); img.addEventListener('error', done); }
        });
        setTimeout(() => resolve(true), 2500);
      })
    `)

    let heightUm = 220 * 1000
    try {
      const metrics = await printWin.webContents.executeJavaScript(`
        (() => {
          const ticket = document.querySelector('.ticket');
          const scroll = document.body ? document.body.scrollHeight : 0;
          if (ticket) {
            const r = ticket.getBoundingClientRect();
            return {
              w: Math.max(1, Math.round(r.width)),
              h: Math.max(1, Math.round(Math.max(r.height, ticket.scrollHeight))),
              scroll
            };
          }
          return { w: 0, h: 0, scroll };
        })()
      `)
      // Kontent balandligi + tear-bar (~14 mm). Ortig‘icha bo‘sh qog‘oz yo‘q.
      if (metrics && metrics.w > 0 && metrics.h > 0) {
        heightUm = Math.ceil((metrics.h / metrics.w) * paperMm * 1000) + 14 * 1000
      } else if (metrics && metrics.scroll > 0) {
        heightUm = Math.ceil(Number(metrics.scroll) * 0.264583 * 1000) + 14 * 1000
      }
    } catch {
      /* ignore */
    }

    const widthUm = paperMm * 1000
    // Portrait kafolati (XP-365B landscape aylanishini oldini olish)
    if (heightUm < widthUm + 8 * 1000) heightUm = widthUm + 8 * 1000

    const result = await new Promise((resolve) => {
      printWin.webContents.print(
        {
          silent: true,
          printBackground: true,
          landscape: false,
          deviceName: printer,
          pageSize: { width: widthUm, height: heightUm },
          margins: { marginType: 'none' },
          scaleFactor: 100,
        },
        (success, failureReason) => {
          resolve({ ok: !!success, error: success ? null : failureReason || 'Chop xatosi' })
        },
      )
    })
    return result
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  } finally {
    if (!printWin.isDestroyed()) printWin.close()
  }
}

function plainTextToHtml(text, paperMm) {
  const body = String(text || '')
    .split('\n')
    .map((l) => `<div style="white-space:pre">${l.replace(/</g, '&lt;')}</div>`)
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
@page{size:${paperMm}mm 200mm;margin:0}
html,body{margin:0;padding:0;width:${paperMm}mm}
body{font-family:Arial,sans-serif;font-size:12px;padding:3mm;box-sizing:border-box}
</style></head><body>${body}</body></html>`
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, pnaHeaders(req))
    res.end()
    return
  }

  if (req.method === 'GET' && url.pathname === '/health') {
    sendJson(res, req, 200, {
      ok: true,
      service: 'pos-electron-print',
      version: '2.0.0',
      port: PORT,
      platform: process.platform,
    })
    return
  }

  if (req.method === 'GET' && url.pathname === '/printers') {
    try {
      const printers = await listPrinters()
      sendJson(res, req, 200, { ok: true, printers })
    } catch (err) {
      sendJson(res, req, 200, {
        ok: false,
        printers: [],
        detail: err instanceof Error ? err.message : String(err),
      })
    }
    return
  }

  if (req.method === 'POST' && url.pathname === '/print') {
    const body = await readBody(req)
    const paperMm = Number(body.paper_width_mm) === 58 ? 58 : 80
    const printer = String(body.printer_name || body.deviceName || '').trim()
    let html = String(body.html || '').trim()
    if (!html && body.plain_text) html = plainTextToHtml(body.plain_text, paperMm)
    if (!html) {
      sendJson(res, req, 200, { ok: false, detail: 'Chop uchun HTML/matn yo‘q' })
      return
    }
    const result = await silentPrint({ html, deviceName: printer, paperWidthMm: paperMm })
    sendJson(res, req, 200, {
      ok: result.ok,
      printer: result.ok ? printer : null,
      detail: result.ok ? 'Chop yuborildi' : result.error || 'Chop xatosi',
    })
    return
  }

  sendJson(res, req, 404, { ok: false, detail: 'Not found' })
}

function startPrintServer() {
  if (server) return Promise.resolve({ ok: true, already: true, port: PORT })

  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      void handleRequest(req, res).catch((err) => {
        try {
          sendJson(res, req, 500, {
            ok: false,
            detail: err instanceof Error ? err.message : String(err),
          })
        } catch {
          /* ignore */
        }
      })
    })

    s.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        // Boshqa instance allaqachon tinglayapti — OK
        resolve({ ok: true, already: true, port: PORT, detail: 'Port band — mavjud xizmat' })
        return
      }
      resolve({ ok: false, detail: err instanceof Error ? err.message : String(err) })
    })

    s.listen(PORT, HOST, () => {
      server = s
      console.log(`[print-server] http://${HOST}:${PORT}`)
      resolve({ ok: true, port: PORT })
    })
  })
}

function stopPrintServer() {
  return new Promise((resolve) => {
    if (!server) {
      resolve()
      return
    }
    server.close(() => {
      server = null
      resolve()
    })
  })
}

module.exports = {
  PORT,
  startPrintServer,
  stopPrintServer,
  silentPrint,
  listPrinters,
}
