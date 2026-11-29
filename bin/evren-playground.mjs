#!/usr/bin/env node
// npx evren-playground: yerel sunucuyu başlatır ve tarayıcıyı açar.
// Seçenekler: --port <sayı> (varsayılan 5173; doluysa sıradaki boş port), --no-open, --help
import { spawn } from 'node:child_process'
import { startServer } from '../server.mjs'

const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  console.log(`EVREN Playground: EVREN LLM API için yerel arayüz (resmi değildir)

Kullanım: npx evren-playground [--port 5173] [--no-open]

  --port <sayı>  Dinlenecek port. Doluysa sıradaki boş port denenir.
  --no-open      Tarayıcıyı açma; yalnız adresi yaz.

Sunucu yalnız bu bilgisayardan erişilir (127.0.0.1). Anahtarınız tarayıcıda kalır;
sunucu istekleri EVREN'e iletir ve hiçbir şey yazmaz. Durdurmak için Ctrl+C.`)
  process.exit(0)
}

const portArg = args.indexOf('--port')
const requested = portArg >= 0 ? Number(args[portArg + 1]) : Number(process.env.PORT ?? 5173)
if (!Number.isInteger(requested) || requested < 1 || requested > 65535) {
  console.error('--port 1 ile 65535 arasında bir sayı olmalı.')
  process.exit(1)
}

function openBrowser(url) {
  const [cmd, cmdArgs] =
    process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]
  try {
    spawn(cmd, cmdArgs, { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
  } catch {
    // Tarayıcı açılamazsa adres zaten yazıldı.
  }
}

const host = process.env.HOST ?? '127.0.0.1'
const last = Math.min(requested + 9, 65535)
let started = null
for (let port = requested; port <= last && !started; port++) {
  try {
    started = await startServer({ port, host })
  } catch (err) {
    if (err.code !== 'EADDRINUSE') {
      console.error(err.message ?? err)
      process.exit(1)
    }
    if (port < last) console.log(`${port} numaralı port kullanımda, ${port + 1} deneniyor.`)
  }
}
if (!started) {
  console.error(`${requested}–${last} arasındaki portların hepsi dolu. Başka bir port verin: npx evren-playground --port 6000`)
  process.exit(1)
}

console.log(`EVREN Playground hazır: ${started.url}  (durdurmak için Ctrl+C)`)
if (!args.includes('--no-open')) openBrowser(started.url)
