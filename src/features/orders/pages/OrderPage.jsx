import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useQueryClient } from '@tanstack/react-query'
import { Boxes, CheckCircle2, ChevronDown, ClipboardList, Loader2, Minus, Percent, Plus, ScanBarcode, Search, Send, Trash2, UserPlus, UserRound } from 'lucide-react'
import { AnimatedNumber, Button, ConfirmDialog, Skeleton, toast } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { CustomerStudio } from '../../customers/components/CustomerStudio'
import { getProduct, searchProducts } from '../../pos/api/pos.api'
import { CustomerDialog } from '../../pos/components/PosParts'
import { listPrice, money, num, qtyText, stockOf, withoutStock } from '../../pos/posUtils'
import { previewOrder, sendOrder, useMyOrders, useOrderContext } from '../api/orders.api'
import { MyOrders } from '../components/MyOrders'
import s from '../../pos/pos.module.css'
import o from '../orders.module.css'

const EMPTY = { lines: [], customer: null, globalDiscountPct: '', notes: '' }
const load = (k) => {
  try {
    const v = localStorage.getItem(k)
    return v ? withoutStock({ ...EMPTY, ...JSON.parse(v) }) : EMPTY
  } catch {
    return EMPTY
  }
}
const toLine = (l) => ({ productId: l.product.uuid, unitId: l.unitId, quantity: String(l.quantity) })

/**
 * Pedido a caja (ajuste 07/12/2026), pensado para el celular del vendedor: busca o escanea, ajusta cantidades y
 * presentación viendo las existencias de la sucursal, elige cliente y (si su rol puede) descuento, y lo envía a la caja.
 * Abajo ve sus pedidos de hoy y le llega el aviso cuando la caja los cobra o rechaza.
 */
export function OrderPage() {
  const { user, can } = useAuth()
  const qc = useQueryClient()
  const ctxQuery = useOrderContext()
  const ctx = ctxQuery.data
  const mine = useMyOrders()
  const storeKey = `nx.order.cart.${user?.uuid ?? 'x'}`
  const [cart, setCart] = useState(() => load(storeKey))
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [active, setActive] = useState(0)
  const [searching, setSearching] = useState(false)
  const [flash, setFlash] = useState(null)
  const [pv, setPv] = useState(null)
  const [pvError, setPvError] = useState(null)
  const [dialog, setDialog] = useState(null) // 'customer' | 'newCustomer' | 'clear'
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)
  const [discountDraft, setDiscountDraft] = useState(null)
  const searchRef = useRef(null)
  const cache = useRef(new Map())
  const seq = useRef(0)
  const attempt = useRef({ sig: null, key: null })
  const stockAsked = useRef(new Set())
  const branchUuid = ctx?.branch?.uuid
  const lines = cart.lines
  const customer = cart.customer ?? (ctx?.defaultCustomer ? { ...ctx.defaultCustomer, isDefault: true } : { name: 'Consumidor final', isDefault: true })
  const focusSearch = useCallback(() => setTimeout(() => searchRef.current?.focus(), 0), [])

  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(cart))
    } catch {
      // sin almacenamiento: el pedido vive solo en esta pestaña
    }
  }, [cart, storeKey])

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2 || !branchUuid) return undefined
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

  const body = useMemo(
    () => ({
      ...(cart.customer && !cart.customer.isDefault && { customerId: cart.customer.uuid }),
      ...(num(cart.globalDiscountPct) > 0 && { globalDiscountPct: String(num(cart.globalDiscountPct)) }),
      ...(cart.notes.trim() && { notes: cart.notes.trim() }),
      lines: lines.map(toLine),
    }),
    [cart.customer, cart.globalDiscountPct, cart.notes, lines],
  )
  useEffect(() => {
    if (!lines.length) return undefined
    let alive = true
    const t = setTimeout(async () => {
      try {
        const r = await previewOrder(body)
        if (alive) {
          setPv(r)
          setPvError(null)
        }
      } catch (err) {
        if (alive) setPvError(toApiError(err).message)
      }
    }, 240)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [body, lines.length])
  const preview = lines.length ? pv : null

  // Existencias de líneas que vienen de un pedido guardado en el celular
  useEffect(() => {
    if (!branchUuid) return
    for (const l of lines) {
      if (l.stock !== undefined || stockAsked.current.has(l.product.uuid)) continue
      stockAsked.current.add(l.product.uuid)
      searchProducts(l.product.sku, branchUuid)
        .then((res) => {
          const hit = res.find((r) => r.uuid === l.product.uuid)
          const stock = hit && hit.tracksInventory ? num(hit.stock) : null
          setCart((c) => ({ ...c, lines: c.lines.map((x) => (x.product.uuid === l.product.uuid ? { ...x, stock } : x)) }))
        })
        .catch(() => stockAsked.current.delete(l.product.uuid))
    }
  }, [lines, branchUuid])

  const addProduct = async (item) => {
    setQ('')
    setResults([])
    try {
      let p = cache.current.get(item.uuid)
      if (!p) {
        p = await getProduct(item.uuid)
        cache.current.set(item.uuid, p)
      }
      const unitId = item.match?.presentation ? (p.presentations.find((x) => x.unit.code === item.match.presentation.unit)?.unit.uuid ?? p.baseUnit.uuid) : p.baseUnit.uuid
      const stock = item.tracksInventory ? num(item.stock) : null
      setCart((c) => {
        const i = c.lines.findIndex((l) => l.product.uuid === p.uuid && l.unitId === unitId)
        const next = c.lines.map((l) => (l.product.uuid === p.uuid ? { ...l, stock } : l))
        if (i >= 0) next[i] = { ...next[i], quantity: num(next[i].quantity) + 1 }
        else next.unshift({ key: crypto.randomUUID(), product: p, unitId, quantity: 1, stock })
        setFlash(next[i >= 0 ? i : 0].key)
        return { ...c, lines: next }
      })
      if (navigator.vibrate) navigator.vibrate(18)
    } catch (err) {
      toast.error(toApiError(err).message)
    }
    focusSearch()
  }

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
      const res = results.length && !searching ? results : await searchProducts(term, branchUuid).catch(() => [])
      if (res.length === 1 || res[0]?.match) addProduct(res[0])
      else if (res[active]) addProduct(res[active])
      else toast.error(`No se encontró «${term}»`)
    }
  }

  const update = (i, patch) => setCart((c) => ({ ...c, lines: c.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))
  const changeQty = (i, d) => {
    const next = Math.max(0, num(lines[i].quantity) + d)
    if (next === 0) removeLine(i)
    else update(i, { quantity: next })
  }
  const removeLine = (i) => setCart((c) => ({ ...c, lines: c.lines.filter((_, j) => j !== i) }))
  const clear = () => {
    setCart(EMPTY)
    setPv(null)
    attempt.current = { sig: null, key: null }
    focusSearch()
  }
  const maxDiscount = num(ctx?.limits?.maxDiscountPct)
  const applyDiscount = () => {
    if (discountDraft === null) return
    const v = Math.max(0, num(discountDraft))
    if (v > maxDiscount) toast.error(`Tu límite de descuento es ${maxDiscount} %.`)
    const p = Math.min(v, maxDiscount)
    setCart((c) => ({ ...c, globalDiscountPct: p ? String(p) : '' }))
    setDiscountDraft(null)
  }

  const canSend = lines.length > 0 && preview && !pvError && !sending
  const send = async () => {
    if (!canSend) return
    setSending(true)
    try {
      // La clave se conserva mientras el pedido sea el mismo: un reintento por mala señal no lo duplica
      const sig = JSON.stringify(body)
      if (attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() }
      const order = await sendOrder({ ...body, idempotencyKey: attempt.current.key })
      setSent(order)
      if (navigator.vibrate) navigator.vibrate([20, 60, 30])
      clear()
      qc.invalidateQueries({ queryKey: ['orders', 'mine'] })
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setSending(false)
    }
  }

  if (ctxQuery.isError) {
    return (
      <div className={s.gate}>
        <div className={s.gate__card}>
          <span className={s.gate__icon}>
            <ClipboardList size={30} />
          </span>
          <h1>No pudimos abrir los pedidos</h1>
          <p>{toApiError(ctxQuery.error).message}</p>
        </div>
      </div>
    )
  }
  if (!ctx) {
    return (
      <div className={s.gate}>
        <Skeleton width={320} height={160} radius={20} />
      </div>
    )
  }

  const total = preview ? num(preview.total) : lines.reduce((a, l) => a + (listPrice(l.product, null, l.unitId) ?? 0) * num(l.quantity), 0)
  const todays = mine.data ?? []
  const pendingCount = todays.filter((x) => x.status === 'pending').length
  const typing = q.trim().length >= 2

  return (
    <div className={s.pos}>
      <motion.header className={s.hero} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
        <span className={s.hero__trace} aria-hidden="true" />
        <div className={s.hero__title}>
          <span className={s.hero__icon}>
            <ClipboardList size={22} />
          </span>
          <div>
            <h1>Pedido a caja</h1>
            <p>Arma el pedido con el cliente y envíalo: la caja lo cobra.</p>
          </div>
        </div>
        <dl className={s.hero__info}>
          <div>
            <dt>Vendedor</dt>
            <dd>
              <span className={s.hero__live} aria-hidden="true" />
              {user?.fullName}
            </dd>
            <small>{ctx.branch.name}</small>
          </div>
          <div>
            <dt>Hoy</dt>
            <dd>
              {todays.length} {todays.length === 1 ? 'pedido' : 'pedidos'}
            </dd>
            <small>{pendingCount ? `${pendingCount} esperando en caja` : 'Ninguno esperando'}</small>
          </div>
        </dl>
      </motion.header>

      <div className={o.body}>
        {/* ---------- Buscar o escanear */}
        <motion.section className={cn(s.card, o.find)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.04 }}>
          <header className={s.card__head}>
            <span className={s.card__icon}>
              <Search size={18} />
            </span>
            <span className={s.card__titles}>
              <strong>Buscar o escanear</strong>
              <small>Nombre, SKU o código de barras</small>
            </span>
          </header>
          <label className={cn(s.search__box, searching && s['search__box--busy'])}>
            <span className={s.search__scan} aria-hidden="true">
              {searching ? <Loader2 size={22} className={s.spin} /> : <ScanBarcode size={22} />}
            </span>
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder="Escanea o escribe el producto…" aria-label="Buscar producto" enterKeyHint="search" />
          </label>
          <div className={cn(s.find__body, o.findBody)}>
            <AnimatePresence mode="wait" initial={false}>
              {typing ? (
                <motion.div key="results" className={s.results} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                  <small className={s.results__count}>{searching && !results.length ? 'Buscando…' : `${results.length} ${results.length === 1 ? 'resultado' : 'resultados'}`}</small>
                  {results.map((r, i) => {
                    const out = r.tracksInventory && num(r.stock) <= 0
                    return (
                      <motion.button
                        key={r.uuid}
                        type="button"
                        className={cn(s.result, i === active && s['result--on'])}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => addProduct(r)}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.025, duration: 0.18 } }}
                      >
                        <span className={s.result__avatar}>{r.name.slice(0, 1).toUpperCase()}</span>
                        <span className={s.result__main}>
                          <strong>{r.name}</strong>
                          <small>
                            {r.sku}
                            {r.match?.presentation && ` · ${r.match.presentation.name} × ${num(r.match.presentation.factor)}`}
                          </small>
                        </span>
                        <span className={s.result__end}>
                          <span className={s.result__price}>{r.price ? formatMoney(r.match?.presentation?.price ?? r.price) : 'Sin precio'}</span>
                          <span className={cn(s.result__stock, out && s.result__out)}>{r.tracksInventory ? (out ? 'Agotado' : `Hay ${qtyText(num(r.stock))} ${r.unit?.toLowerCase() ?? ''}`) : 'Servicio'}</span>
                        </span>
                      </motion.button>
                    )
                  })}
                  {!searching && results.length === 0 && <p className={s.results__none}>Nada con «{q.trim()}».</p>}
                </motion.div>
              ) : (
                <motion.div key="idle" className={cn(s.idle, o.idle)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <span className={s.idle__icon} aria-hidden="true">
                    <ScanBarcode size={30} />
                    <span className={s.idle__laser} />
                  </span>
                  <strong>Listo para tomar el pedido</strong>
                  <p>Busca el producto o escanéalo con el lector.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.section>

        {/* ---------- El pedido */}
        <motion.section className={cn(s.card, s.sale, o.sale)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.08 }}>
          <header className={s.card__head}>
            <span className={s.card__icon}>
              <ClipboardList size={18} />
            </span>
            <span className={s.card__titles}>
              <strong>Pedido</strong>
              <small>{lines.length ? `${lines.length} ${lines.length === 1 ? 'producto' : 'productos'}` : 'Aún no hay productos'}</small>
            </span>
            <motion.span key={lines.length} className={cn(s.count, lines.length > 0 && s['count--on'])} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }}>
              {lines.length}
            </motion.span>
          </header>
          <div className={s.cart} role="list" aria-label="Productos del pedido">
            {lines.length === 0 ? (
              <div className={s.cart__empty}>
                <span className={s.cart__emptyIcon}>
                  <ClipboardList size={28} />
                </span>
                <strong>Agrega el primer producto</strong>
                <p>Lo que agregues aquí llega a la caja al enviar el pedido.</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {lines.map((l, i) => {
                  const pl = preview?.lines?.[i]
                  const unitPrice = pl && pl.productId === l.product.uuid ? num(pl.unitPrice) : (listPrice(l.product, null, l.unitId) ?? 0)
                  const lineTotal = pl && pl.productId === l.product.uuid ? num(pl.lineTotal) : unitPrice * num(l.quantity)
                  const st = stockOf(l)
                  const presentations = [{ uuid: l.product.baseUnit.uuid, label: l.product.baseUnit.name }, ...l.product.presentations.map((p) => ({ uuid: p.unit.uuid, label: `${p.unit.name} × ${num(p.factor)}` }))]
                  return (
                    <motion.div
                      key={l.key}
                      layout="position"
                      role="listitem"
                      className={cn(s.line, flash === l.key && s['line--flash'])}
                      onAnimationEnd={() => setFlash(null)}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 24, height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0, transition: { duration: 0.16 } }}
                    >
                      <span className={s.line__name}>
                        <strong>{l.product.name}</strong>
                        <small>{l.product.sku}</small>
                        {(presentations.length > 1 || st) && (
                          <span className={s.line__meta}>
                            {presentations.length > 1 && (
                              <select aria-label="Presentación" value={l.unitId} onChange={(e) => update(i, { unitId: e.target.value })}>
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
                        <input aria-label={`Cantidad de ${l.product.name}`} inputMode="decimal" value={l.quantity} onFocus={(e) => e.target.select()} onChange={(e) => update(i, { quantity: e.target.value.replace(/[^\d.,]/g, '') })} onBlur={() => !num(l.quantity) && update(i, { quantity: 1 })} />
                        <button type="button" aria-label="Uno más" onClick={() => changeQty(i, 1)}>
                          <Plus size={15} />
                        </button>
                      </span>
                      <span className={s.price}>
                        <span className={o.unitPrice}>{unitPrice ? formatMoney(unitPrice) : '—'}</span>
                        <small>c/u</small>
                      </span>
                      <span className={s.lineTotal}>{formatMoney(lineTotal)}</span>
                      <button type="button" className={s.remove} aria-label={`Quitar ${l.product.name}`} onClick={() => removeLine(i)}>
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
                  <ChevronDown size={16} className={s.customer__chev} />
                </button>
                {can({ permission: 'customers.manage' }) && (
                  <button type="button" className={s.ghostBtn} aria-label="Nuevo cliente" onClick={() => setDialog('newCustomer')}>
                    <UserPlus size={16} aria-hidden="true" /> <span>Nuevo cliente</span>
                  </button>
                )}
              </div>
            </div>

            {ctx.canDiscount && maxDiscount > 0 && (
              <div className={s.block}>
                <label className={s.block__label} htmlFor="order-discount">
                  Descuento al pedido (%)
                </label>
                <div className={s.discount}>
                  <Percent size={16} />
                  <input
                    id="order-discount"
                    inputMode="decimal"
                    placeholder="0"
                    value={discountDraft ?? cart.globalDiscountPct}
                    onChange={(e) => setDiscountDraft(e.target.value.replace(/[^\d.,]/g, ''))}
                    onBlur={applyDiscount}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyDiscount())}
                    disabled={!lines.length}
                  />
                  <small>Hasta {maxDiscount} %</small>
                </div>
              </div>
            )}

            <div className={s.block}>
              <label className={s.block__label} htmlFor="order-notes">
                Nota para la caja
              </label>
              <textarea id="order-notes" className={s.notes} rows={2} maxLength={255} placeholder="Ej.: el cliente va con camisa azul" value={cart.notes} onChange={(e) => setCart((c) => ({ ...c, notes: e.target.value }))} />
            </div>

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
              </div>
              <div className={s.totals__grand}>
                <span>Total del pedido</span>
                <strong>
                  <AnimatedNumber value={total} format={money} duration={420} />
                </strong>
              </div>
            </div>
            {pvError && <p className={s.warn}>{pvError}</p>}
            {lines.length > 0 && (
              <button type="button" className={o.clearLink} onClick={() => setDialog('clear')}>
                <Trash2 size={14} /> Vaciar pedido
              </button>
            )}
          </div>

          <div className={s.payBar}>
            <motion.button type="button" className={cn(s.payBtn, o.sendBtn, canSend && s['payBtn--ready'])} onClick={send} disabled={!canSend} whileTap={{ scale: 0.98 }}>
              <span className={s.payBtn__label}>
                {sending ? <Loader2 size={20} className={s.spin} /> : <Send size={20} />}
                {sending ? 'Enviando…' : 'Enviar pedido a la caja'}
              </span>
              <span className={o.sendTotal}>{money(total)}</span>
            </motion.button>
          </div>
        </motion.section>

        <MyOrders className={o.mine} query={mine} />
      </div>

      <CustomerDialog open={dialog === 'customer'} defaultCustomer={ctx.defaultCustomer} onClose={() => setDialog(null)} onPick={(c) => setCart((x) => ({ ...x, customer: c.isDefault ? null : c }))} />
      {can({ permission: 'customers.manage' }) && (
        <CustomerStudio
          open={dialog === 'newCustomer'}
          onOpenChange={(open) => !open && setDialog(null)}
          onCreated={(c) => setCart((x) => ({ ...x, customer: { uuid: c.uuid, name: c.displayName, isDefault: false, doc: c.idType === 'NONE' ? null : c.idFormatted } }))}
        />
      )}
      <ConfirmDialog open={dialog === 'clear'} onOpenChange={(open) => !open && setDialog(null)} title="¿Vaciar el pedido?" description="Se quitan todos los productos. No se envía nada a la caja." confirmLabel="Vaciar pedido" tone="danger" onConfirm={() => (clear(), setDialog(null))} />

      <AnimatePresence>
        {sent && (
          <motion.div className={o.sent} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSent(null)}>
            <motion.div className={o.sent__card} initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }} onClick={(e) => e.stopPropagation()}>
              <span className={o.sent__icon}>
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 500, damping: 14 }}>
                  <CheckCircle2 size={44} />
                </motion.span>
                <span className={o.sent__ring} aria-hidden="true" />
              </span>
              <h2>¡Pedido enviado!</h2>
              <p>
                <strong>{sent.number}</strong> ya está en la caja de {ctx.branch.name}. Te avisamos aquí cuando lo cobren.
              </p>
              <div className={o.sent__total}>
                <small>Total del pedido</small>
                <strong>{formatMoney(sent.totalHint)}</strong>
                <span>
                  {sent.customer.name} · {sent.itemsCount} {sent.itemsCount === 1 ? 'producto' : 'productos'}
                </span>
              </div>
              <Button onClick={() => (setSent(null), focusSearch())} autoFocus>
                Tomar otro pedido
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

