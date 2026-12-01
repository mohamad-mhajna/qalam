import type { ScanRequest, ScanResponse } from './worker'

let worker: Worker | null = null
let nextId = 0
const pending = new Map<number, (r: ScanResponse) => void>()

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<ScanResponse>) => {
      pending.get(e.data.id)?.(e.data)
      pending.delete(e.data.id)
    }
  }
  return worker
}

/** Scans one photo of a filled-in template off the main thread. */
export function scanPhoto(file: Blob): Promise<ScanResponse> {
  return new Promise((resolve) => {
    const id = ++nextId
    pending.set(id, resolve)
    getWorker().postMessage({ id, file } satisfies ScanRequest)
  })
}
