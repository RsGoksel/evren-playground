#!/usr/bin/env node
// EVREN Playground yerel sunucusu: derlenmiş arayüzü sunar ve /evren/v1/* isteklerini EVREN API'ye iletir.
// EVREN API yalnız birkaç kaynağa CORS izni verdiği için tarayıcı API'ye bu yerel iletici üzerinden gider.
// Yalnız bu bilgisayardan erişilir; anahtar istek başlığında geçer, hiçbir yere yazılmaz.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('./dist', import.meta.url)))
const EVREN = 'https://evren-llmapi.ssyz.org.tr'
const PORT = Number(process.env.PORT ?? 5173)
const HOST = process.env.HOST ?? '127.0.0.1'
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
  const pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname)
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

if (!existsSync(join(ROOT, 'index.html'))) {
  console.error('Derlenmiş arayüz bulunamadı. Önce "npm run build" çalıştırın.')
  process.exit(1)
}

const server = createServer((req, res) => {
  // DNS yeniden bağlama saldırılarına karşı yalnız yerel ana makine adlarını kabul et.
  const host = (req.headers.host ?? '').replace(/:\d+$/, '')
  if (!LOCAL_HOSTS.has(host)) return void res.writeHead(421, { 'content-type': 'text/plain; charset=utf-8' }).end('Yalnız yerel erişim.')
  if (req.url.startsWith('/evren/v1/')) return void proxy(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end()
  serveStatic(req, res)
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.error(`${PORT} numaralı port kullanımda. Başka bir port deneyin: PORT=5174 npm start`)
  else console.error(err)
  process.exit(1)
})

server.listen(PORT, HOST, () => {
  console.log(`EVREN Playground hazır: http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}`)
})
