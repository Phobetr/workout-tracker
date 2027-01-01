import type { Place, SessionLog } from './log'
import type { Programme } from './programme'
import { NO_PROGRESS, type Progress } from './schedule'

/**
 * Everything saved on the phone, in IndexedDB. 'kv' holds the programme, the progress and the place
 * the workout is open at. 'logs' holds one record of logged sets per session.
 */
const KV = 'kv'
const LOGS = 'logs'
let opened: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('workout-tracker', 2)
    // Only adds what's missing, so nothing saved by an earlier version is touched.
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV)
      if (!db.objectStoreNames.contains(LOGS)) db.createObjectStore(LOGS, { keyPath: 'sessionId' })
    }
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
async function transact(
  mode: IDBTransactionMode,
  work: (kv: IDBObjectStore, logs: IDBObjectStore) => void,
): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([KV, LOGS], mode)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
    try {
      work(transaction.objectStore(KV), transaction.objectStore(LOGS))
    } catch (error) {
      // Nothing is saved if any part can't be.
      reject(error)
      transaction.abort()
    }
  })
}

export interface Saved {
  programme: Programme | null
  progress: Progress
  logs: SessionLog[]
  place: Place | null
}

export async function load(): Promise<Saved> {
  let programme: IDBRequest | undefined
  let progress: IDBRequest | undefined
  let place: IDBRequest | undefined
  let logs: IDBRequest | undefined
  await transact('readonly', (kv, logStore) => {
    programme = kv.get('programme')
    progress = kv.get('progress')
    place = kv.get('place')
    logs = logStore.getAll()
  })
  return {
    programme: programme?.result ?? null,
    progress: progress?.result ?? NO_PROGRESS,
    logs: logs?.result ?? [],
    place: place?.result ?? null,
  }
}

export function saveProgramme(programme: Programme): Promise<void> {
  return transact('readwrite', (kv) => kv.put(programme, 'programme'))
}

export interface Changes {
  progress?: Progress
  place?: Place | null
  log?: SessionLog
}

/** Saves them all together or not at all. */
export function saveChanges({ progress, place, log }: Changes): Promise<void> {
  return transact('readwrite', (kv, logs) => {
    if (progress !== undefined) kv.put(progress, 'progress')
    if (place !== undefined) kv.put(place, 'place')
    if (log !== undefined) logs.put(log)
  })
}
