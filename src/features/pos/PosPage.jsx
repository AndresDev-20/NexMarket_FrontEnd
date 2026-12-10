import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Boxes, Check, ChevronDown, Clock3, Loader2, LockOpen, Minus, PauseCircle, Percent, Plus, Printer, ReceiptText, ScanBarcode, Search, ShoppingCart, Trash2, UserPlus, UserRound, X } from 'lucide-react'
import { AnimatedNumber, Button, ConfirmDialog, Skeleton, toast } from '../../design-system'
import { cn } from '../../lib/cn'
import { formatMoney } from '../../lib/format'
import { toApiError } from '../../lib/http'
import { useAuth } from '../auth/AuthContext'
import { CustomerStudio } from '../customers/components/CustomerStudio'
import { getProduct, previewSale, searchProducts, toApiLine, useHeldActions, usePosCatalog } from './api/pos.api'
import { PaymentPanel } from './components/PaymentPanel'
import { CustomerDialog, DoneOverlay, HeldDialog, SaleTicket } from './components/PosParts'
import { SellerDialog } from './components/SellerDialog'
import { paperFor, useDocTemplate } from '../documents/api/documents.api'
import { listPrice, money, num, qtyText, stockOf, unitWord, withoutStock } from './posUtils'
import s from './pos.module.css'

// seller: null = la venta es de quien cobra; { uuid, name } = otro vendedor de la sucursal (se limpia tras cada venta)
const EMPTY_CART = { lines: [], customer: null, seller: null, globalDiscountPct: '', notes: '' }
const SHORTCUTS = [
  ['F2', 'Buscar'],
  ['F4', 'Cliente'],
  ['F8', 'Cobrar'],
  ['F9', 'En espera'],
  ['F10', 'Recuperar'],
  ['Esc', 'Cancelar'],
]
const pref = {
  get: (k, d) => {
    try {
      const v = localStorage.getItem(`nx.pos.${k}`)
      return v === null ? d : JSON.parse(v)
    } catch {
      return d
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(`nx.pos.${k}`, JSON.stringify(v))
    } catch {
      // sin almacenamiento: la preferencia vive solo en esta pestaña
    }
  },
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])
  return <span className={s.hero__clock}>{now.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}</span>
}

/** Encabezado de tarjeta: insignia con degradado de marca, título, subtítulo y algo a la derecha. */
function CardHead({ icon, title, subtitle, end }) {
  return (
    <header className={s.card__head}>
      <span className={s.card__icon}>{icon}</span>
      <span className={s.card__titles}>
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
      {end}
    </header>
  )
}

/**
 * POS (CLAUDE.md §8.7), dentro del menú (ajuste 07/12/2026): encabezado de caja, «Buscar o escanear» y la tarjeta
 * «Venta» con cliente, descuento, totales y cobro en línea — todo con
 * teclado. F2 buscar · F4 cliente · F8 cobrar (lleva al «Recibido»; Enter confirma) · F9 en espera · F10 recuperar ·
 * Esc cancelar. El lector de códigos escribe en el buscador y termina con Enter: se agrega solo.
 */
export function PosPage() {
  const { user, can } = useAuth()
  const navigate = useNavigate()
  const catalog = usePosCatalog()
  const cat = catalog.data
  const storeKey = `cart.${user?.uuid ?? 'x'}`
  const [cart, setCart] = useState(() => withoutStock({ ...EMPTY_CART, ...pref.get(storeKey, EMPTY_CART) }))
  const [sel, setSel] = useState(0)
  const [flash, setFlash] = useState(null)
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [active, setActive] = useState(0)
  const [searching, setSearching] = useState(false)
  const [pv, setPv] = useState(null)
  const [pvError, setPvError] = useState(null)
  const [dialog, setDialog] = useState(null) // 'customer' | 'held' | 'clear' | 'newCustomer'
  const [done, setDone] = useState(null)
  const [printing, setPrinting] = useState(null)
  const [editPrice, setEditPrice] = useState(null)
  const [saleNo, setSaleNo] = useState(0)
  const [payStatus, setPayStatus] = useState({ busy: false, payable: 0, ready: false })
  const [discountDraft, setDiscountDraft] = useState(null)
  const [autoPrint, setAutoPrint] = useState(() => pref.get('autoPrint', true))
  // Papel: preferencia de este equipo si la hay; si no, el de la plantilla de la empresa (F17)
  const docTemplate = useDocTemplate().data
  const [ownPaper, setOwnPaper] = useState(() => pref.get('paper', null))
  const paper = ownPaper ?? paperFor(docTemplate)
  const searchRef = useRef(null)
  const payRef = useRef(null)
  const productCache = useRef(new Map())
  const seq = useRef(0)
  const { hold } = useHeldActions()
  const lines = cart.lines
  const branchUuid = cat?.session?.branch?.uuid
  const stockAsked = useRef(new Set())
  const customer = cart.customer ?? (cat?.defaultCustomer ? { ...cat.defaultCustomer, isDefault: true } : { name: 'Consumidor final', isDefault: true })
  const focusSearch = useCallback(() => setTimeout(() => searchRef.current?.focus(), 0), [])
  // Solo actualiza si algo cambió (incluye el texto del botón y el recargo de la financiera)
  const onPayStatus = useCallback((st) => setPayStatus((p) => (p.busy === st.busy && p.payable === st.payable && p.ready === st.ready && p.label === st.label && JSON.stringify(p.financing ?? null) === JSON.stringify(st.financing ?? null) ? p : st)), [])

  useEffect(() => pref.set(storeKey, cart), [cart, storeKey])

  // Búsqueda mientras se escribe (el lector de códigos termina con Enter y se resuelve en onSearchKey)
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return undefined
    const id = ++seq.current
    const t = setTimeout(async () => {
      setSearching(true)
      const res = await searchProducts(term, branchUuid).catch(() => [])
      if (id === seq.current) {
        setResults(res)
        setActive(0)
        setSearching(false)
      }
    }, 140)
    return () => clearTimeout(t)
  }, [q, branchUuid])

  // Vista previa exacta del servidor (precios, IVA, descuentos, redondeo, autorizaciones)
  const body = useMemo(
    () => ({
      ...(cart.customer && !cart.customer.isDefault && { customerId: cart.customer.uuid }),
      ...(cart.seller && { sellerId: cart.seller.uuid }),
      ...(num(cart.globalDiscountPct) > 0 && { globalDiscountPct: String(num(cart.globalDiscountPct)) }),
      lines: lines.map(toApiLine),
    }),
    [cart.customer, cart.seller, cart.globalDiscountPct, lines],
  )
  useEffect(() => {
    if (!lines.length || !cat?.session) return undefined
    let alive = true
    const t = setTimeout(async () => {
      try {
        const r = await previewSale(body)
        if (alive) {
          setPv(r)
          setPvError(null)
        }
      } catch (err) {
        if (alive) setPvError(toApiError(err).message)
      }
    }, 220)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [body, lines.length, cat?.session])
  const preview = lines.length ? pv : null

  // Líneas sin existencia conocida (carrito recargado o venta recuperada): se consulta en la sucursal del turno
  useEffect(() => {
    if (!branchUuid) return
    for (const l of lines) {
      if (l.stock !== undefined || stockAsked.current.has(l.product.uuid)) continue
      stockAsked.current.add(l.product.uuid)
      searchProducts(l.product.sku, branchUuid)
        .then((res) => {
          const hit = res.find((r) => r.uuid === l.product.uuid)
          const stock = hit ? (hit.tracksInventory ? num(hit.stock) : null) : null
          setCart((c) => ({ ...c, lines: c.lines.map((x) => (x.product.uuid === l.product.uuid ? { ...x, stock } : x)) }))
        })
        .catch(() => stockAsked.current.delete(l.product.uuid))
    }
  }, [lines, branchUuid])

  const addProduct = useCallback(
    async (item) => {
      setQ('')
      setResults([])
      try {
        let p = productCache.current.get(item.uuid)
        if (!p) {
          p = await getProduct(item.uuid)
          productCache.current.set(item.uuid, p)
        }
        const unitId = item.match?.presentation ? (p.presentations.find((x) => x.unit.code === item.match.presentation.unit)?.unit.uuid ?? p.baseUnit.uuid) : p.baseUnit.uuid
        const stock = item.tracksInventory ? num(item.stock) : null
        setCart((c) => {
          const i = c.lines.findIndex((l) => l.product.uuid === p.uuid && l.unitId === unitId && (l.unitPrice ?? '') === '')
          // La existencia recién consultada vale para todas las líneas del mismo producto
          const next = c.lines.map((l) => (l.product.uuid === p.uuid ? { ...l, stock } : l))
          if (i >= 0) next[i] = { ...next[i], quantity: num(next[i].quantity) + 1 }
          else next.push({ key: crypto.randomUUID(), product: p, unitId, quantity: 1, discountPct: '', stock })
          const idx = i >= 0 ? i : next.length - 1
          setSel(idx)
          setFlash(next[idx].key)
          return { ...c, lines: next }
        })
      } catch (err) {
        toast.error(toApiError(err).message)
      }
      focusSearch()
    },
    [focusSearch],
  )

  const onSearchKey = async (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const term = q.trim()
      if (!term) return
      // Lector de códigos: busca ya (sin esperar el retardo) y si el código coincide agrega sin preguntar
      const res = results.length && !searching ? results : await searchProducts(term, branchUuid).catch(() => [])
      if (res.length === 1 || res[0]?.match) addProduct(res[0])
      else if (res[active]) addProduct(res[active])
      else toast.error(`No se encontró «${term}»`)
    } else if ((e.key === '+' || e.key === '-') && !q && lines[sel]) {
      e.preventDefault()
      changeQty(sel, e.key === '+' ? 1 : -1)
    }
  }

  const update = (i, patch) => setCart((c) => ({ ...c, lines: c.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))
  const changeQty = (i, d) => {
    const l = lines[i]
    const nextQty = Math.max(0, num(l.quantity) + d)
    if (nextQty === 0) removeLine(i)
    else update(i, { quantity: nextQty })
  }
  const removeLine = (i) => {
    setCart((c) => ({ ...c, lines: c.lines.filter((_, j) => j !== i) }))
    setSel((x) => Math.max(0, Math.min(x, lines.length - 2)))
    focusSearch()
  }
  const clearCart = () => {
    setCart(EMPTY_CART)
    setPv(null)
    setSel(0)
    setSaleNo((n) => n + 1) // el cobro vuelve a empezar en efectivo
    focusSearch()
  }
  const parkSale = async () => {
    if (!lines.length) return
    await hold.mutateAsync({ label: customer.isDefault ? null : customer.name, payload: cart, itemsCount: lines.length, totalHint: String(num(preview?.total)) }).catch(() => null)
    clearCart()
  }
  const canCharge = lines.length > 0 && preview && !pvError
  const charge = () => canCharge && payRef.current?.charge()
  const applyDiscount = () => {
    if (discountDraft === null) return
    const p = Math.max(0, Math.min(100, num(discountDraft)))
    setCart((c) => ({ ...c, globalDiscountPct: p ? String(p) : '' }))
    setDiscountDraft(null)
  }

  // Atajos de teclado globales (CLAUDE.md §8.7)
  useEffect(() => {
    const h = (e) => {
      if (done) return
      const inPay = document.activeElement?.closest?.('[aria-label="Cobro"]')
      const map = {
        F2: () => focusSearch(),
        F4: () => setDialog('customer'),
        // Primera vez lleva al «Recibido»; si ya está en el cobro, cobra
        F8: () => canCharge && (inPay ? charge() : payRef.current?.focus()),
        F9: () => parkSale(),
        F10: () => setDialog('held'),
      }
      if (map[e.key]) {
        e.preventDefault()
        if (!dialog || e.key === 'F2') map[e.key]()
      } else if (e.key === 'Escape' && !dialog) {
        if (inPay) focusSearch()
        else if (q) setQ('')
        else if (lines.length) setDialog('clear')
      } else if (e.key === 'Delete' && !dialog && document.activeElement === searchRef.current && !q && lines[sel]) {
        removeLine(sel)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  const finish = (sale) => {
    setDone(sale)
    clearCart()
    if (autoPrint) setPrinting(sale)
  }

  // ---------- Pantallas previas
  if (!cat) {
    return (
      <div className={s.gate}>
        <Skeleton width={320} height={160} radius={20} />
      </div>
    )
  }
  if (!cat.session || cat.session.stale) {
    return (
      <div className={s.gate}>
        <motion.div className={s.gate__card} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <span className={s.gate__icon}>
            <LockOpen size={30} />
          </span>
          <h1>{cat.session?.stale ? 'Tu turno es de otro día' : 'Abre tu turno para vender'}</h1>
          <p>{cat.session?.stale ? `El turno ${cat.session.number} quedó abierto desde ${cat.session.businessDate}. Ciérralo con arqueo y abre uno nuevo.` : 'Cuenta la base de tu caja en Cajas; después vuelves aquí y vendes.'}</p>
          <div className={s.gate__actions}>
            <Button variant="secondary" iconLeft={<ArrowLeft />} onClick={() => navigate('/')}>
              Volver al inicio
            </Button>
            <Button iconLeft={<LockOpen />} onClick={() => navigate('/cajas')}>
              Ir a Cajas
            </Button>
          </div>
        </motion.div>
      </div>
    )
  }

  const defaultList = cat.priceLists.find((x) => x.isDefault)?.uuid
  const shownLine = (l, i) => {
    const p = preview?.lines?.[i]
    const unitPrice = num(l.unitPrice ?? '') || num(p?.unitPrice) || listPrice(l.product, defaultList, l.unitId) || 0
    const total = p && p.productId === l.product.uuid ? num(p.lineTotal) : unitPrice * num(l.quantity) * (1 - num(l.discountPct) / 100)
    return { unitPrice, total, list: num(p?.listPrice) || listPrice(l.product, defaultList, l.unitId) }
  }
  const approxTotal = lines.reduce((a, l, i) => a + shownLine(l, i).total, 0)
  const total = preview ? num(preview.total) : approxTotal
  const toPay = canCharge && payStatus.payable ? payStatus.payable : total
  const rounding = toPay - total
  const unitsCount = lines.reduce((a, l) => a + num(l.quantity), 0)
  const typing = q.trim().length >= 2
  const canDiscount = can({ permission: 'sales.discount' })
  const canNewCustomer = can({ permission: 'customers.manage' })

  return (
    <div className={s.pos}>
      {/* ---------- Encabezado: caja, turno, vendedor y preferencias de impresión */}
      <motion.header className={s.hero} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
        <span className={s.hero__trace} aria-hidden="true" />
        <div className={s.hero__title}>
          <span className={s.hero__icon}>
            <ShoppingCart size={22} />
          </span>
          <div>
            <h1>Punto de venta</h1>
            <p>Escanea, cobra y entrega el comprobante sin salir de aquí.</p>
          </div>
        </div>
        <dl className={s.hero__info}>
          <div>
            <dt>Caja</dt>
            <dd>
              <span className={s.hero__live} aria-hidden="true" />
              {cat.session.register?.code} · {cat.session.register?.name}
            </dd>
            <small>Turno {cat.session.number}</small>
          </div>
          <div
            role="button"
            tabIndex={0}
            className={cn(s.hero__pick, cart.seller && s['hero__pick--other'])}
            onClick={() => setDialog('seller')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setDialog('seller'))}
            title="Elegir quién hace la venta"
            aria-label={`Vendedor: ${cart.seller ? cart.seller.name : user?.fullName}. Cambiar`}
          >
            <dt>Vendedor</dt>
            <dd>{cart.seller ? cart.seller.name : user?.fullName}</dd>
            <small>{cart.seller ? `Cobra: ${user?.fullName?.split(' ')[0] ?? 'tú'}` : `Tú · ${cat.session.branch?.name ?? ''}`}</small>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
        </dl>
        <div className={s.hero__tools}>
          <Clock />
          <button
            type="button"
            className={s.hero__btn}
            onClick={() => {
              const next = paper === 80 ? 58 : 80
              pref.set('paper', next)
              setOwnPaper(next)
            }}
            title="Ancho del papel del comprobante"
          >
            <Printer size={15} /> {paper} mm
          </button>
          <button
            type="button"
            className={cn(s.hero__btn, autoPrint && s['hero__btn--on'])}
            title={autoPrint ? 'Imprime el comprobante al cobrar' : 'No imprime al cobrar'}
            onClick={() =>
              setAutoPrint((v) => {
                pref.set('autoPrint', !v)
                return !v
              })
            }
          >
            <ReceiptText size={15} /> {autoPrint ? 'Imprime al cobrar' : 'Sin imprimir'}
          </button>
        </div>
      </motion.header>

      <div className={s.body}>
        {/* ---------- Buscar o escanear */}
        <motion.section className={cn(s.card, s.find)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.04, ease: [0.2, 0.8, 0.2, 1] }}>
          <CardHead icon={<Search size={18} />} title="Buscar o escanear" subtitle="Nombre, SKU o código de barras" />
          <label className={cn(s.search__box, searching && s['search__box--busy'])}>
            <span className={s.search__scan} aria-hidden="true">
              {searching ? <Loader2 size={22} className={s.spin} /> : <ScanBarcode size={22} />}
            </span>
            <input ref={searchRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder="Escanea o escribe el producto…" aria-label="Buscar producto" />
            <span className={s.kbd}>F2</span>
          </label>

          <div className={s.find__body}>
            <AnimatePresence mode="wait" initial={false}>
              {typing ? (
                <motion.div key="results" className={s.results} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                  <small className={s.results__count}>{searching && !results.length ? 'Buscando…' : `${results.length} ${results.length === 1 ? 'resultado' : 'resultados'} · ↑ ↓ y Enter`}</small>
                  {results.map((r, i) => {
                    const out = r.tracksInventory && num(r.stock) <= 0
                    const pres = r.match?.presentation
                    const presFactor = pres ? num(pres.factor) || 1 : 1
                    return (
                      <motion.button
                        key={r.uuid}
                        type="button"
                        className={cn(s.result, i === active && s['result--on'])}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => addProduct(r)}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.025, duration: 0.18 } }}
                      >
                        <span className={s.result__avatar}>{r.name.slice(0, 1).toUpperCase()}</span>
                        <span className={s.result__main}>
                          <strong>{r.name}</strong>
                          <small>
                            {r.sku}
                            {r.barcode && ` · ${r.barcode}`}
                            {pres && ` · ${pres.name} × ${presFactor}`}
                          </small>
                        </span>
                        <span className={s.result__end}>
                          <span className={s.result__price}>{r.price ? formatMoney(pres?.price ?? r.price) : 'Sin precio'}</span>
                          <span className={cn(s.result__stock, out && s.result__out)}>
                            {r.tracksInventory ? (out ? 'Agotado' : `Hay ${qtyText(num(r.stock))} ${r.unit?.toLowerCase() ?? ''}${pres ? ` · ${qtyText(Math.floor(num(r.stock) / presFactor))} ${unitWord(pres.name, 2)}` : ''}`) : 'Servicio'}
                          </span>
                        </span>
                      </motion.button>
                    )
                  })}
                  {!searching && results.length === 0 && <p className={s.results__none}>Nada con «{q.trim()}». Prueba con otra palabra o el código.</p>}
                </motion.div>
              ) : (
                <motion.div key="idle" className={s.idle} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  <span className={s.idle__icon} aria-hidden="true">
                    <ScanBarcode size={30} />
                    <span className={s.idle__laser} />
                  </span>
                  <strong>Listo para vender</strong>
                  <p>Escribe para buscar o pasa el código por el lector.</p>
                  <div className={s.keys} aria-label="Atajos de teclado">
                    {SHORTCUTS.map(([k, label]) => (
                      <span key={k}>
                        <span className={s.kbd}>{k}</span> {label}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.section>

        {/* ---------- La venta y su cobro, en una sola tarjeta */}
        <motion.section className={cn(s.card, s.sale)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.08, ease: [0.2, 0.8, 0.2, 1] }}>
          <CardHead
            icon={<ShoppingCart size={18} />}
            title="Venta"
            subtitle={lines.length ? `${lines.length} ${lines.length === 1 ? 'producto' : 'productos'} · ${qtyText(unitsCount)} ${unitsCount === 1 ? 'unidad' : 'unidades'}` : 'Aún no hay productos'}
            end={
              <motion.span key={lines.length} className={cn(s.count, lines.length > 0 && s['count--on'])} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }}>
                {lines.length}
              </motion.span>
            }
          />
          <div className={s.cart} role="list" aria-label="Carrito">
            {lines.length === 0 ? (
              <div className={s.cart__empty}>
                <span className={s.cart__emptyIcon}>
                  <ShoppingCart size={28} />
                </span>
                <strong>Escanea el primer producto</strong>
                <p>O escribe su nombre. F10 recupera una venta en espera.</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {lines.map((l, i) => {
                  const shown = shownLine(l, i)
                  const st = stockOf(l)
                  const presentations = [{ uuid: l.product.baseUnit.uuid, label: l.product.baseUnit.name }, ...l.product.presentations.map((p) => ({ uuid: p.unit.uuid, label: `${p.unit.name} × ${num(p.factor)}` }))]
                  return (
                    <motion.div
                      key={l.key}
                      layout="position"
                      role="listitem"
                      className={cn(s.line, i === sel && s['line--sel'], flash === l.key && s['line--flash'])}
                      onClick={() => setSel(i)}
                      onAnimationEnd={() => setFlash(null)}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 24, height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0, transition: { duration: 0.16 } }}
                    >
                      <span className={s.line__name}>
                        <strong title={l.product.name}>{l.product.name}</strong>
                        <small>
                          {l.product.sku}
                          {num(l.discountPct) > 0 && ` · desc. ${num(l.discountPct)} %`}
                        </small>
                        {(presentations.length > 1 || st) && (
                          <span className={s.line__meta}>
                            {presentations.length > 1 && (
                              <select aria-label="Presentación" value={l.unitId} onChange={(e) => update(i, { unitId: e.target.value, unitPrice: undefined })}>
                                {presentations.map((p) => (
                                  <option key={p.uuid} value={p.uuid}>
                                    {p.label}
                                  </option>
                                ))}
                              </select>
                            )}
                            {st && (
                              <span className={cn(s.stock, s[`stock--${st.level}`])}>
                                <Boxes size={13} aria-hidden="true" /> {st.text}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                      <span className={s.qty}>
                        <button type="button" aria-label="Uno menos" onClick={() => changeQty(i, -1)}>
                          <Minus size={15} />
                        </button>
                        <input aria-label={`Cantidad de ${l.product.name}`} inputMode="decimal" value={l.quantity} onFocus={(e) => e.target.select()} onChange={(e) => update(i, { quantity: e.target.value.replace(/[^\d.,]/g, '') })} onBlur={() => !num(l.quantity) && update(i, { quantity: 1 })} onKeyDown={(e) => e.key === 'Enter' && focusSearch()} />
                        <button type="button" aria-label="Uno más" onClick={() => changeQty(i, 1)}>
                          <Plus size={15} />
                        </button>
                      </span>
                      <span className={s.price}>
                        {editPrice === l.key ? (
                          <input
                            autoFocus
                            aria-label="Precio"
                            defaultValue={shown.unitPrice}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                              if (e.key === 'Escape') setEditPrice(null)
                            }}
                            onBlur={(e) => {
                              const v = num(e.target.value)
                              update(i, { unitPrice: v && v !== shown.list ? String(v) : undefined })
                              setEditPrice(null)
                              focusSearch()
                            }}
                          />
                        ) : (
                          <button type="button" className={cn(l.unitPrice && s.overridden)} title="Cambiar precio (puede pedir autorización)" onClick={() => setEditPrice(l.key)}>
                            {formatMoney(shown.unitPrice)}
                          </button>
                        )}
                        <small>{l.unitPrice ? `Lista ${formatMoney(shown.list)}` : 'c/u'}</small>
                      </span>
                      <span className={s.lineTotal}>{formatMoney(shown.total)}</span>
                      <button type="button" className={s.remove} aria-label={`Quitar ${l.product.name}`} onClick={(e) => (e.stopPropagation(), removeLine(i))}>
                        <Trash2 size={16} />
                      </button>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            )}
          </div>

          <div className={s.checkout}>
            <div className={s.block}>
              <span className={s.block__label}>Cliente</span>
              <div className={s.customerRow}>
                <button type="button" className={s.customer} onClick={() => setDialog('customer')}>
                  <span className={cn(s.customer__avatar, !customer.isDefault && s['customer__avatar--on'])}>{customer.isDefault ? <UserRound size={17} /> : customer.name.slice(0, 1).toUpperCase()}</span>
                  <span className={s.customer__text}>
                    <strong>{customer.name}</strong>
                    <small>{customer.isDefault ? 'Venta de contado' : customer.doc || 'Cliente identificado'}</small>
                  </span>
                  <span className={s.kbd}>F4</span>
                  <ChevronDown size={16} className={s.customer__chev} />
                </button>
                {canNewCustomer && (
                  <button type="button" className={s.ghostBtn} aria-label="Nuevo cliente" onClick={() => setDialog('newCustomer')}>
                    <UserPlus size={16} aria-hidden="true" /> <span>Nuevo cliente</span>
                  </button>
                )}
              </div>
            </div>

            {canDiscount && (
              <div className={s.block}>
                <label className={s.block__label} htmlFor="pos-discount">
                  Descuento a la venta (%)
                </label>
                <div className={s.discount}>
                  <Percent size={16} />
                  <input
                    id="pos-discount"
                    inputMode="decimal"
                    placeholder="0"
                    value={discountDraft ?? cart.globalDiscountPct}
                    onChange={(e) => setDiscountDraft(e.target.value.replace(/[^\d.,]/g, ''))}
                    onBlur={applyDiscount}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        applyDiscount()
                        focusSearch()
                      }
                    }}
                    disabled={!lines.length}
                  />
                  <small>Tu límite {num(cat.limits.maxDiscountPct)} % · más pide supervisor</small>
                </div>
              </div>
            )}

            <div className={s.totals}>
              <span className={s.totals__sheen} aria-hidden="true" />
              <div className={s.totals__rows}>
                <div>
                  <span>Subtotal</span>
                  <strong>{preview ? formatMoney(preview.subtotal) : '—'}</strong>
                </div>
                {preview && num(preview.discountTotal) > 0 && (
                  <div>
                    <span>Descuentos</span>
                    <strong>− {formatMoney(preview.discountTotal)}</strong>
                  </div>
                )}
                <div>
                  <span>IVA</span>
                  <strong>{preview ? formatMoney(preview.taxTotal) : '—'}</strong>
                </div>
                {Math.abs(rounding) >= 1 && (
                  <div>
                    <span>Redondeo efectivo</span>
                    <strong>
                      {rounding > 0 ? '+ ' : '− '}
                      {money(Math.abs(rounding))}
                    </strong>
                  </div>
                )}
              </div>
              <div className={s.totals__grand}>
                <span>{payStatus.financing ? 'Total de la venta' : 'Total a cobrar'}</span>
                <strong>
                  <AnimatedNumber value={toPay} format={money} duration={420} />
                </strong>
              </div>
              {payStatus.financing && (
                <div className={s.totals__fin}>
                  <div>
                    <span>
                      Recargo {payStatus.financing.name} {Number(payStatus.financing.pct).toLocaleString('es-CO')} %
                    </span>
                    <strong>+ {money(payStatus.financing.surcharge)}</strong>
                  </div>
                  <div>
                    <span>Total con financiera</span>
                    <strong>
                      <AnimatedNumber value={payStatus.financing.totalWith} format={money} duration={420} />
                    </strong>
                  </div>
                </div>
              )}
            </div>
            {pvError && <p className={s.warn}>{pvError}</p>}
            {preview?.needs && Object.keys(preview.needs).length > 0 && <p className={s.notice}>Al cobrar se pedirá la autorización de un supervisor.</p>}

            <PaymentPanel key={saleNo} ref={payRef} total={canCharge ? num(preview.total) : 0} body={body} catalog={cat} customer={customer} notes={cart.notes} disabled={!canCharge} onDone={finish} onStatus={onPayStatus} />

            <div className={s.block}>
              <label className={s.block__label} htmlFor="pos-notes">
                Notas
              </label>
              <textarea id="pos-notes" className={s.notes} rows={2} maxLength={255} placeholder="Opcional (se guarda con la venta)" value={cart.notes} onChange={(e) => setCart((c) => ({ ...c, notes: e.target.value }))} />
            </div>

            <div className={s.actions}>
              <button type="button" className={cn(s.action, s['action--danger'])} onClick={() => setDialog('clear')} disabled={!lines.length} title="Cancelar venta (Esc)">
                <X size={18} />
                <span className={s.action__label}>Cancelar</span>
                <span className={s.action__key}>Esc</span>
              </button>
              <button type="button" className={s.action} onClick={parkSale} disabled={!lines.length} title="Dejar en espera (F9)">
                <PauseCircle size={18} />
                <span className={s.action__label}>En espera</span>
                <span className={s.action__key}>F9</span>
              </button>
              <button type="button" className={s.action} onClick={() => setDialog('held')} title="Recuperar una venta en espera (F10)">
                <Clock3 size={18} />
                <span className={s.action__label}>Recuperar</span>
                <span className={s.action__key}>F10</span>
              </button>
            </div>
          </div>

          {/* Cobrar queda siempre a la vista al final de la tarjeta mientras se recorre la venta */}
          <div className={s.payBar}>
            <motion.button type="button" className={cn(s.payBtn, canCharge && payStatus.ready && s['payBtn--ready'])} onClick={charge} disabled={!canCharge || !payStatus.ready || payStatus.busy} whileTap={{ scale: 0.98 }}>
              <span className={s.payBtn__label}>
                {payStatus.busy ? <Loader2 size={20} className={s.spin} /> : <Check size={20} />}
                {payStatus.busy ? 'Cobrando…' : (payStatus.label ?? `Cobrar ${money(toPay)}`)}
              </span>
              <span className={s.kbd}>F8</span>
            </motion.button>
          </div>
        </motion.section>
      </div>

      <CustomerDialog open={dialog === 'customer'} defaultCustomer={cat.defaultCustomer} onClose={() => (setDialog(null), focusSearch())} onPick={(c) => setCart((x) => ({ ...x, customer: c.isDefault ? null : c }))} />
      {canNewCustomer && (
        <CustomerStudio
          open={dialog === 'newCustomer'}
          onOpenChange={(o) => !o && (setDialog(null), focusSearch())}
          onCreated={(c) => setCart((x) => ({ ...x, customer: { uuid: c.uuid, name: c.displayName, isDefault: false, doc: c.idType === 'NONE' ? null : c.idFormatted, creditLimit: c.creditLimit } }))}
        />
      )}
      <SellerDialog open={dialog === 'seller'} current={cart.seller} onClose={() => (setDialog(null), focusSearch())} onPick={(x) => setCart((c) => ({ ...c, seller: x }))} />
      <HeldDialog open={dialog === 'held'} onClose={() => (setDialog(null), focusSearch())} onRestore={(payload) => setCart(withoutStock({ ...EMPTY_CART, ...payload }))} />
      <ConfirmDialog open={dialog === 'clear'} onOpenChange={(o) => !o && (setDialog(null), focusSearch())} title="¿Cancelar esta venta?" description="Se vacía el carrito. No se guarda nada." confirmLabel="Vaciar carrito" tone="danger" onConfirm={() => (clearCart(), setDialog(null))} />
      {done && (
        <DoneOverlay
          sale={done}
          onPrint={() => setPrinting(done)}
          onNext={() => {
            setDone(null)
            focusSearch()
          }}
        />
      )}
      {printing && <SaleTicket sale={printing} paper={paper} onDone={() => setPrinting(null)} />}
    </div>
  )
}
