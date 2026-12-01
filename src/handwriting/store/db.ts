import type { HandwritingSet } from '../types'

const DB_NAME = 'qalam'
const STORE = 'handwriting'

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

/** Thin promise wrapper over one IndexedDB object store. Glyph PNGs are stored as Blobs. */
export const handwritingDb = {
  all: () => run<HandwritingSet[]>('readonly', (s) => s.getAll()),
  put: (set: HandwritingSet) => run('readwrite', (s) => s.put(set)),
  remove: (id: string) => run('readwrite', (s) => s.delete(id)),
}
