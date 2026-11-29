#!/usr/bin/env node
// EVREN Playground yerel sunucusu: derlenmiş arayüzü sunar ve /evren/v1/* isteklerini EVREN API'ye iletir.
// EVREN API yalnız birkaç kaynağa CORS izni verdiği için tarayıcı API'ye bu yerel iletici üzerinden gider.
// Yalnız bu bilgisayardan erişilir; anahtar istek başlığında geçer, hiçbir yere yazılmaz.
import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('./dist', import.meta.url)))
const EVREN = 'https://evren-llmapi.ssyz.org.tr'
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.json': 'application/json',
}

// Sayfa yalnız kendi kaynağına bağlanabilir: olası bir açıkta bile anahtar başka bir sunucuya gönderilemez.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

const FORWARD_REQUEST = ['authorization', 'x-api-key', 'content-type', 'accept', 'x-request-id', 'x-idempotency-key']
const FORWARD_RESPONSE = /^(content-type|retry-after|x-request-id|x-evren-|x-ratelimit-)/i

async function proxy(req, res) {
  const headers = {}
  for (const name of FORWARD_REQUEST) if (req.headers[name]) headers[name] = req.headers[name]
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  const controller = new AbortController()
  res.on('close', () => controller.abort()) // tarayıcı "Durdur" dediğinde EVREN isteği de kesilir
  try {
    const upstream = await fetch(EVREN + req.url.replace(/^\/evren/, ''), {
      method: req.method,
      headers,
      body: hasBody ? Readable.toWeb(req) : undefined,
      duplex: hasBody ? 'half' : undefined,
      signal: controller.signal,
    })
    const out = { 'cache-control': 'no-store' }
    upstream.headers.forEach((value, name) => {
      if (FORWARD_RESPONSE.test(name)) out[name] = value
    })
    res.writeHead(upstream.status, out)
    if (!upstream.body) return void res.end()
    Readable.fromWeb(upstream.body)
      .on('error', () => res.destroy())
      .pipe(res)
  } catch (err) {
    if (controller.signal.aborted || res.headersSent) return void res.destroy()
    res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: { message: `EVREN'e ulaşılamadı: ${err.message}`, code: 'local_proxy_error' } }))
  }
}

function serveStatic(req, res) {
  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname)
  } catch {
    return void res.writeHead(400).end() // bozuk yüzde kodlaması (ör. /%E0) sunucuyu düşürmesin
  }
  let file = resolve(join(ROOT, normalize(pathname)))
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return void res.writeHead(403).end()
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(ROOT, 'index.html')
  const isIndex = file.endsWith('index.html')
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': isIndex ? 'no-cache' : 'public, max-age=31536000, immutable',
    ...(isIndex ? { 'content-security-policy': CSP } : {}),
  })
  if (req.method === 'HEAD') return void res.end()
  createReadStream(file).pipe(res)
}

/**
 * Sunucuyu başlatır. Port doluysa hata EADDRINUSE koduyla döner; çağıran başka port deneyebilir.
 * Yalnız bu bilgisayardan erişilir: varsayılan adres 127.0.0.1'dir ve Host başlığı denetlenir.
 */
export function startServer({ port = 5173, host = '127.0.0.1' } = {}) {
  if (!existsSync(join(ROOT, 'index.html'))) {
    return Promise.reject(Object.assign(new Error('Derlenmiş arayüz bulunamadı. Önce "npm run build" çalıştırın.'), { code: 'NO_BUILD' }))
  }
  const server = createServer((req, res) => {
    // DNS yeniden bağlama saldırılarına karşı yalnız yerel ana makine adlarını kabul et.
    const hostHeader = (req.headers.host ?? '').replace(/:\d+$/, '')
    if (!LOCAL_HOSTS.has(hostHeader)) return void res.writeHead(421, { 'content-type': 'text/plain; charset=utf-8' }).end('Yalnız yerel erişim.')
    if (req.url.startsWith('/evren/v1/')) return void proxy(req, res)
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end()
    serveStatic(req, res)
  })
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => {
      server.off('error', reject)
      const shown = host === '127.0.0.1' || host === '::1' ? 'localhost' : host
      resolvePromise({ server, url: `http://${shown}:${server.address().port}` })
    })
  })
}

// "node server.mjs": ortam değişkenleriyle başlar. Yol sembolik bağlantıdan geçse de (macOS'ta /tmp gibi)
// doğru tanınsın diye gerçek yollar karşılaştırılır.
function isEntry() {
  try {
    return realpathSync(process.argv[1] ?? '') === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}

if (isEntry()) {
  const port = Number(process.env.PORT ?? 5173)
  startServer({ port, host: process.env.HOST ?? '127.0.0.1' })
    .then(({ url }) => console.log(`EVREN Playground hazır: ${url}`))
    .catch((err) => {
      if (err.code === 'EADDRINUSE') console.error(`${port} numaralı port kullanımda. Başka bir port deneyin: PORT=${port + 1} npm start`)
      else console.error(err.message ?? err)
      process.exit(1)
    })
}
