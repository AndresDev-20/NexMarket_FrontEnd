import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { BadgePercent, Banknote, CalendarRange, Landmark, Plus, Receipt, Sparkles, Wallet } from 'lucide-react'
import { Button, EmptyState, ErrorState, ModuleHero, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { useFinanciers } from '../api/financiers.api'
import { FinancierCard } from '../components/FinancierCard'
import { FinancierDetail } from '../components/FinancierDetail'
import { FinancierStudio } from '../components/FinancierStudio'
import s from '../financiers.module.css'

const num = (v) => Number(v) || 0

const HOW = [
  { icon: Banknote, title: 'Cuota inicial en caja', text: 'El cliente la paga en el POS con efectivo, tarjeta o transferencia.' },
  { icon: Landmark, title: 'El resto lo cubre la financiera', text: 'No entra a la caja: queda por cobrarle a la financiera.' },
  { icon: BadgePercent, title: 'El recargo es de ella', text: 'No suma a la venta ni a tu utilidad; solo se informa al cliente.' },
]

/** Financieras: lo que deben, cuánto se financió este mes y la tarjeta de cada aliada. */
export function FinanciersPage() {
  const { can } = useAuth()
  const reduce = useReducedMotion()
  const canManage = can({ permission: 'financiers.manage' })
  const q = useFinanciers()
  const d = q.data
  const [studio, setStudio] = useState(null) // { uuid? }
  const [detail, setDetail] = useState(null)
  const items = [...(d?.items ?? [])].sort((a, b) => (a.status === b.status ? num(b.balance) - num(a.balance) : a.status === 'active' ? -1 : 1))

  return (
    <>
      <ModuleHero
        icon={Landmark}
        title="Financieras"
        description="ADDI, Sistecrédito y demás aliadas que le financian la compra a tus clientes. Lo financiado no entra a la caja: queda por cobrar hasta que la financiera te pague."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Financieras' }]}
        stats={[
          { key: 'owed', label: 'Te deben las financieras', value: d ? num(d.totalOwed) : undefined, format: (n) => formatMoney(Math.round(n)), icon: Wallet, tone: 'blue' },
          { key: 'month', label: 'Financiado este mes', value: d ? num(d.monthFinanced) : undefined, format: (n) => formatMoney(Math.round(n)), icon: CalendarRange, tone: 'violet' },
          { key: 'sales', label: 'Ventas financiadas (mes)', value: d ? items.reduce((a, f) => a + (f.monthSales || 0), 0) : undefined, icon: Receipt, tone: 'green' },
          { key: 'active', label: 'Financieras activas', value: d ? items.filter((f) => f.status === 'active').length : undefined, icon: Sparkles, tone: 'amber' },
        ]}
        actions={
          canManage && (
            <Button iconLeft={<Plus />} onClick={() => setStudio({})}>
              Nueva financiera
            </Button>
          )
        }
      />

      <ol className={s.how} aria-label="Cómo funciona">
        {HOW.map((h, i) => (
          <motion.li key={h.title} className={s.how__step} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.15 + i * 0.08, duration: 0.4, ease: EASE } }}>
            <span className={s.how__icon}>
              <h.icon size={18} />
              <em>{i + 1}</em>
            </span>
            <span>
              <strong>{h.title}</strong>
              <small>{h.text}</small>
            </span>
          </motion.li>
        ))}
      </ol>

      {q.isError ? (
        <ErrorState message={toApiError(q.error).message} onRetry={() => q.refetch()} />
      ) : !d ? (
        <div className={s.grid}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={210} radius={22} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Landmark />}
          title="Aún no tienes financieras"
          description="Crea ADDI, Sistecrédito o la que trabajes, con su recargo, cuotas y cuota inicial. Luego aparecerá como medio de pago en el POS."
          action={
            canManage && (
              <Button iconLeft={<Plus />} onClick={() => setStudio({})}>
                Crear la primera
              </Button>
            )
          }
        />
      ) : (
        <div className={s.grid}>
          {items.map((f, i) => (
            <motion.div key={f.uuid} className={s.grid__item} initial={reduce ? false : { opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: Math.min(i, 8) * 0.07, type: 'spring', stiffness: 260, damping: 24 } }}>
              <FinancierCard as="button" financier={f} balance={f.balance} onClick={() => setDetail(f.uuid)} />
              <div className={s.grid__foot}>
                <span>
                  Este mes <strong className="nx-num">{formatMoney(f.monthFinanced)}</strong>
                </span>
                <span>
                  {f.monthSales} {f.monthSales === 1 ? 'venta' : 'ventas'}
                </span>
              </div>
            </motion.div>
          ))}
          {canManage && (
            <motion.button type="button" className={s.addCard} onClick={() => setStudio({})} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.3 } }} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
              <span>
                <Plus size={22} />
              </span>
              Agregar financiera
            </motion.button>
          )}
        </div>
      )}

      {studio && <FinancierStudio open uuid={studio.uuid} onOpenChange={(o) => !o && setStudio(null)} />}
      {detail && (
        <FinancierDetail
          open
          uuid={detail}
          onOpenChange={(o) => !o && setDetail(null)}
          onEdit={() => {
            setStudio({ uuid: detail })
            setDetail(null)
          }}
        />
      )}
    </>
  )
}
