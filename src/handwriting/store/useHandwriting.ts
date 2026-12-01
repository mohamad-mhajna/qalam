import { useEffect, useSyncExternalStore } from 'react'
import { handwritingStore } from './handwritingStore'

export function useHandwriting() {
  useEffect(() => {
    void handwritingStore.init()
  }, [])
  return useSyncExternalStore(handwritingStore.subscribe, handwritingStore.getSnapshot)
}
