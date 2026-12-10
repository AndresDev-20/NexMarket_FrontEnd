import { motion } from 'motion/react'
import { Minus, Plus } from 'lucide-react'
import { AnimatedNumber, Skeleton } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { useCashCatalog } from '../api/cash.api'
import { BILL_COLORS, COIN_COLORS, countTotal, num } from '../labels'
import s from './cash.module.css'

const short = (v) => (v >= 1000 ? `${(v / 1000).toLocaleString('es-CO')} mil` : `$ ${v}`)

/**
 * Conteo por billetes y monedas (BR-CAJ-006): se cuenta cuántos hay de cada uno y el total se calcula solo.
 * @param {{ counts: Record<string, number|string>, onChange: (next) => void, title?: string }} props
 */
export function DenominationCounter({ counts, onChange, title = 'Cuente el efectivo' }) {
  const catalog = useCashCatalog()
  const denoms = catalog.data?.denominations
  if (!denoms) return <Skeleton height={260} radius={16} />
  const total = countTotal(denoms, counts)
  const set = (uuid, q) => onChange({ ...counts, [uuid]: Math.max(0, Math.floor(num(q))) })
  const groups = [
    ['bill', 'Billetes'],
    ['coin', 'Monedas'],
  ]
  return (
    <div className={s.counter}>
      {groups.map(([kind, label]) => {
        const list = denoms.filter((d) => d.kind === kind)
        if (!list.length) return null
        return (
          <section key={kind} className={s.counter__group}>
            <h4>{label}</h4>
            <div className={s.counter__grid}>
              {list.map((d, i) => {
                const v = num(d.value)
                const q = num(counts[d.uuid])
                const [from, to] = kind === 'bill' ? (BILL_COLORS[v] ?? ['#1e3a8a', '#60a5fa']) : COIN_COLORS
                return (
                  <motion.div key={d.uuid} className={cn(s.tile, q > 0 && s['tile--on'], kind === 'coin' && s['tile--coin'])} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.025 } }}>
                    <span className={s.tile__face} style={{ background: `linear-gradient(135deg, ${from}, ${to})` }} aria-hidden="true">
                      {short(v)}
                    </span>
                    <div className={s.tile__qty}>
                      <button type="button" aria-label={`Quitar un ${formatMoney(v)}`} onClick={() => set(d.uuid, q - 1)} disabled={q === 0}>
                        <Minus size={14} />
                      </button>
                      <input
                        inputMode="numeric"
                        aria-label={`Cantidad de ${formatMoney(v)}`}
                        value={counts[d.uuid] ?? ''}
                        placeholder="0"
                        onChange={(e) => set(d.uuid, e.target.value.replace(/\D/g, ''))}
                        onFocus={(e) => e.target.select()}
                      />
                      <button type="button" aria-label={`Agregar un ${formatMoney(v)}`} onClick={() => set(d.uuid, q + 1)}>
                        <Plus size={14} />
                      </button>
                    </div>
                    <small className="nx-num">{q > 0 ? formatMoney(v * q) : '—'}</small>
                  </motion.div>
                )
              })}
            </div>
          </section>
        )
      })}
      <div className={s.counter__total} aria-live="polite">
        <span>{title}</span>
        <strong className="nx-num">
          <AnimatedNumber value={total} format={(n) => formatMoney(n)} />
        </strong>
      </div>
    </div>
  )
}
