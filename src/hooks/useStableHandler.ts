import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * Kimliği hiç değişmeyen, ama her çağrıda en son render'daki fonksiyonu çalıştıran işleyici.
 * memo'lu alt bileşenlere geri çağrı geçerken gereksiz yeniden çizimi önler.
 */
export function useStableHandler<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn)
  useLayoutEffect(() => {
    ref.current = fn
  })
  return useCallback((...args: A) => ref.current(...args), [])
}
