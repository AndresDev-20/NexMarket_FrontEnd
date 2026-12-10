import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2, ScanBarcode, Search } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { searchProducts } from '../api/inventory.api'
import s from './ProductPicker.module.css'

/**
 * Buscador de productos para inventario: escribe o escanea. Enter con un código exacto elige el producto
 * al instante (lector de código de barras); con texto muestra sugerencias para elegir con flechas.
 * @param {{ onPick: (product, match?) => void, placeholder?: string, autoFocus?: boolean, exclude?: Set<string> }} props
 */
export function ProductPicker({ onPick, placeholder = 'Escanea o busca por nombre, SKU o código…', autoFocus, exclude }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [active, setActive] = useState(0)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const inputRef = useRef(null)
  const seq = useRef(0)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return undefined
    const id = ++seq.current
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await searchProducts(term)
        if (id === seq.current) {
          setItems(res.filter((p) => p.tracksInventory && !exclude?.has(p.uuid)))
          setActive(0)
          setOpen(true)
        }
      } finally {
        if (id === seq.current) setLoading(false)
      }
    }, 180)
    return () => clearTimeout(timer)
  }, [q, exclude])

  const pick = (p) => {
    onPick(p)
    setQ('')
    setItems([])
    setOpen(false)
    inputRef.current?.focus()
  }

  const onKeyDown = async (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, items.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const term = q.trim()
      if (!term) return
      // Lector: el código llega completo + Enter. Se busca de inmediato sin esperar la sugerencia.
      if (open && items[active]) return pick(items[active])
      const res = (await searchProducts(term)).filter((p) => p.tracksInventory)
      if (res.length === 1 || res[0]?.match) pick(res[0])
      else {
        setItems(res)
        setOpen(true)
      }
    }
    return undefined
  }

  return (
    <div className={s.picker}>
      <div className={s.field}>
        <Search size={17} className={s.icon} />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => items.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-label="Buscar producto"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
        />
        {loading ? <Loader2 size={16} className={s.spin} /> : <ScanBarcode size={17} className={s.scan} />}
      </div>
      <AnimatePresence>
        {open && q.trim().length >= 2 && (
          <motion.ul className={s.menu} role="listbox" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }}>
            {items.length === 0 ? (
              <li className={s.empty}>{loading ? 'Buscando…' : 'Sin resultados'}</li>
            ) : (
              items.map((p, i) => (
                <li key={p.uuid} role="option" aria-selected={i === active}>
                  <button type="button" className={cn(s.option, i === active && s['option--on'])} onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}>
                    <span className={s.option__text}>
                      <strong>{p.name}</strong>
                      <small>
                        {p.sku}
                        {p.barcode ? ` · ${p.barcode}` : ''}
                      </small>
                    </span>
                    <span className={s.option__stock}>{Number(p.stock ?? 0).toLocaleString('es-CO')} {p.unit.toLowerCase()}</span>
                  </button>
                </li>
              ))
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
