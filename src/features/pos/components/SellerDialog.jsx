import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { BadgeCheck, Search, UsersRound } from 'lucide-react'
import { Modal, Skeleton } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { initials } from '../../../lib/format'
import { useSellers } from '../../orders/api/orders.api'
import s from '../pos.module.css'

/**
 * ¿Quién hace la venta? (Pedido a caja, 07/12/2026): cualquiera que venda puede registrar la venta a otro vendedor de
 * la sucursal (D-PED-4). La caja y el turno siguen siendo del cajero; el vendedor queda en la venta y en el comprobante.
 */
export function SellerDialog({ open, current, onClose, onPick }) {
  const { data, isLoading } = useSellers(open)
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (data ?? []).filter((x) => !term || x.name.toLowerCase().includes(term) || x.role.toLowerCase().includes(term))
  }, [data, q])
  const pick = (x) => {
    onPick(x.isMe ? null : { uuid: x.uuid, name: x.name })
    setQ('')
    onClose()
  }
  const selected = (x) => (current ? current.uuid === x.uuid : x.isMe)

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} icon={<UsersRound size={20} />} title="¿Quién hace esta venta?" description="La venta queda registrada a nombre del vendedor que elijas. Tú sigues siendo el cajero.">
      {(data?.length ?? 0) > 6 && (
        <label className={s.search__box} style={{ height: 46, marginBottom: 12 }}>
          <Search size={17} />
          <input autoFocus value={q} placeholder="Nombre o cargo…" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && list[0] && pick(list[0])} />
        </label>
      )}
      {isLoading ? (
        <div className={s.sellers}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={68} radius={16} />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className={s.sellers__empty}>No hay vendedores con ese nombre en esta sucursal.</p>
      ) : (
        <div className={s.sellers} role="listbox" aria-label="Vendedores">
          {list.map((x, i) => (
            <motion.button
              key={x.uuid}
              type="button"
              role="option"
              aria-selected={selected(x)}
              className={cn(s.seller, selected(x) && s['seller--on'])}
              onClick={() => pick(x)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.03, duration: 0.2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className={s.seller__avatar}>{initials(x.name)}</span>
              <span className={s.seller__text}>
                <strong>{x.name}</strong>
                <small>{x.isMe ? `Tú · ${x.role}` : x.role}</small>
              </span>
              {selected(x) && <BadgeCheck size={20} className={s.seller__check} aria-hidden="true" />}
            </motion.button>
          ))}
        </div>
      )}
    </Modal>
  )
}
