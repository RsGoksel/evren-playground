// Sohbet görselleri IndexedDB'de tutulur: localStorage hem küçük (≈5 MB) hem de senkron.
// Anahtar mesaj kimliği, değer o mesajın data: URI görselleri. Hatalar sessizce yutulur;
// görsel saklanamazsa sohbet yine çalışır.

const DB_NAME = 'evren-pg'
const STORE = 'images'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB yok'))
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb()
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req ? req.result : undefined)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function putImages(messageId: string, images: string[]): Promise<void> {
  try {
    await withStore('readwrite', (s) => s.put(images, messageId))
  } catch {
    // Depolama kapalı ya da dolu.
  }
}

export async function deleteImages(messageIds: string[]): Promise<void> {
  if (!messageIds.length) return
  try {
    await withStore('readwrite', (s) => {
      for (const id of messageIds) s.delete(id)
    })
  } catch {
    // yok say
  }
}

export async function loadAllImages(): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const cursor = tx.objectStore(STORE).openCursor()
      cursor.onsuccess = () => {
        const c = cursor.result
        if (!c) return
        out.set(String(c.key), c.value as string[])
        c.continue()
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // yok say
  }
  return out
}
