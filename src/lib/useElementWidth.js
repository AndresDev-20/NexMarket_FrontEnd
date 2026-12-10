import { useEffect, useRef, useState } from 'react'

/**
 * Ancho real de un elemento (no de la ventana): las pantallas deciden su diseño según el espacio
 * que tienen de verdad, con o sin menú lateral abierto.
 */
export function useElementWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}
