// EVREN Playground webview köprüsü. Arayüz kodundan önce yüklenir.
// - '/evren/v1/...' istekleri eklenti sürecine iletilir; anahtarı eklenti ekler, webview anahtarı görmez.
// - İndirme bağlantıları VS Code'un "Farklı kaydet" penceresine yönlendirilir.
// - Dış bağlantılar tarayıcıda açılır.
;(() => {
  const vscode = acquireVsCodeApi()
  const me = document.currentScript

  // Webview'ın tarayıcı deposu VS Code yeniden başlayınca ya da panel kapanınca kaybolabilir.
  // Arayüzün kayıtları (sohbetler, ayarlar) eklentinin kalıcı deposuna yansıtılır ve açılışta geri yüklenir.
  // Anahtar ('evren-pg:key') yansıtılmaz; o VS Code'un güvenli deposundadır.
  const mirrored = (k) => typeof k === 'string' && k.startsWith('evren-pg:') && k !== 'evren-pg:key'
  try {
    const saved = JSON.parse((me && me.dataset.storage) || '{}')
    for (const [k, v] of Object.entries(saved)) if (mirrored(k) && typeof v === 'string') localStorage.setItem(k, v)
    const setItem = Storage.prototype.setItem
    const removeItem = Storage.prototype.removeItem
    Storage.prototype.setItem = function (k, v) {
      setItem.call(this, k, v)
      if (this === localStorage && mirrored(k)) vscode.postMessage({ type: 'storage', key: k, value: String(v) })
    }
    Storage.prototype.removeItem = function (k) {
      removeItem.call(this, k)
      if (this === localStorage && mirrored(k)) vscode.postMessage({ type: 'storage', key: k, value: null })
    }
  } catch {
    // depo kapalı: oturum içinde çalışmaya devam
  }

  window.evrenVscode = {
    insert: (code, language) => vscode.postMessage({ type: 'insert', code: String(code), language: language || undefined }),
  }

  if (me && me.dataset.hasKey === '1') {
    try {
      if (!localStorage.getItem('evren-pg:key')) localStorage.setItem('evren-pg:key', JSON.stringify('vscode-secret'))
    } catch {
      // depolama kapalı
    }
  }

  const toB64 = (u8) => {
    let s = ''
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000))
    return btoa(s)
  }
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

  const pending = new Map()
  let seq = 0
  window.addEventListener('message', (e) => {
    const m = e.data
    if (!m || typeof m.id !== 'number') return
    const p = pending.get(m.id)
    if (!p) return
    if (m.type === 'head') p.onHead(m)
    else if (m.type === 'chunk') p.ctrl && p.ctrl.enqueue(fromB64(m.b64))
    else if (m.type === 'end') {
      pending.delete(m.id)
      p.ctrl && p.ctrl.close()
    } else if (m.type === 'error') {
      pending.delete(m.id)
      const err = new TypeError(m.message)
      p.fail(err)
      try {
        p.ctrl && p.ctrl.error(err)
      } catch {
        // akış zaten kapalı
      }
    }
  })

  async function serialize(body) {
    if (body == null) return null
    if (typeof body === 'string') return { kind: 'text', text: body }
    if (body instanceof FormData) {
      const entries = []
      for (const [k, v] of body.entries()) {
        if (typeof v === 'string') entries.push({ k, v })
        else entries.push({ k, b64: toB64(new Uint8Array(await v.arrayBuffer())), name: v.name || 'dosya', type: v.type })
      }
      return { kind: 'form', entries }
    }
    if (body instanceof Blob) return { kind: 'bytes', b64: toB64(new Uint8Array(await body.arrayBuffer())), type: body.type }
    return { kind: 'text', text: String(body) }
  }

  const nativeFetch = window.fetch.bind(window)
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    if (!url.startsWith('/evren/v1/')) return nativeFetch(input, init)
    const id = ++seq
    const headers = {}
    new Headers(init.headers || {}).forEach((v, k) => (headers[k] = v))
    const body = await serialize(init.body)
    return new Promise((resolve, reject) => {
      const p = { ctrl: null, onHead: null, fail: reject }
      const stream = new ReadableStream({
        start: (c) => (p.ctrl = c),
        cancel: () => vscode.postMessage({ type: 'abort', id }),
      })
      p.onHead = (m) => {
        p.fail = () => {}
        const empty = m.status === 204 || m.status === 304
        resolve(new Response(empty ? null : stream, { status: m.status, headers: m.headers }))
      }
      pending.set(id, p)
      const signal = init.signal
      if (signal) {
        if (signal.aborted) return reject(new DOMException('İstek durduruldu', 'AbortError'))
        signal.addEventListener('abort', () => {
          if (!pending.has(id)) return
          pending.delete(id)
          vscode.postMessage({ type: 'abort', id })
          const err = new DOMException('İstek durduruldu', 'AbortError')
          p.fail(err)
          try {
            p.ctrl && p.ctrl.error(err)
          } catch {
            // akış zaten kapalı
          }
        })
      }
      vscode.postMessage({ type: 'fetch', id, path: url, method: init.method || 'GET', headers, body })
    })
  }

  document.addEventListener(
    'click',
    async (e) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null
      if (!a) return
      if (a.hasAttribute('download')) {
        e.preventDefault()
        const blob = await (await nativeFetch(a.href)).blob()
        vscode.postMessage({ type: 'save', filename: a.getAttribute('download') || 'dosya', b64: toB64(new Uint8Array(await blob.arrayBuffer())) })
      } else if (/^https?:/.test(a.href)) {
        e.preventDefault()
        vscode.postMessage({ type: 'openExternal', url: a.href })
      }
    },
    true,
  )
})()
