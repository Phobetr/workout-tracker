import type { Programme } from './programme'
import { NO_PROGRESS, type Progress } from './schedule'

/** Everything saved on the phone: one IndexedDB store holding the programme and the progress. */
const STORE = 'kv'
let opened: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('workout-tracker', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        opened = null
      }
      db.onclose = () => (opened = null)
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch((error: unknown) => {
    opened = null
    throw error
  })
  return opened
}

/** Resolves only once the whole transaction is safely written. */
async function transact(mode: IDBTransactionMode, work: (store: IDBObjectStore) => void): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
    work(transaction.objectStore(STORE))
  })
}

export async function load(): Promise<{ programme: Programme | null; progress: Progress }> {
  let programme: IDBRequest | undefined
  let progress: IDBRequest | undefined
  await transact('readonly', (store) => {
    programme = store.get('programme')
    progress = store.get('progress')
  })
  return { programme: programme?.result ?? null, progress: progress?.result ?? NO_PROGRESS }
}

export function saveProgramme(programme: Programme): Promise<void> {
  return transact('readwrite', (store) => store.put(programme, 'programme'))
}

export function saveProgress(progress: Progress): Promise<void> {
  return transact('readwrite', (store) => store.put(progress, 'progress'))
}
