import { AlarmClock, ClipboardList, PackageCheck, Truck, Wallet } from 'lucide-react'
import dayjs from 'dayjs'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { formatMoney } from '../../../lib/format'
import { canAccess } from '../../../lib/permissions'
import { useAuth } from '../../auth/AuthContext'
import { useOrders, usePayables, useReceipts } from '../api/purchases.api'
import { PurchaseDesk } from '../components/PurchaseDesk'
import { PURCHASE_SECTIONS } from '../sections'

/** $ 12,5 M · $ 850 mil · $ 9.500 — cabe en la cifra de la portada. */
const compactMoney = (n) => {
  if (n >= 1e6) return `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`
  if (n >= 1e5) return `$ ${Math.round(n / 1e3).toLocaleString('es-CO')} mil`
  return formatMoney(n)
}

/** Compras: portada con la deuda y el movimiento del mes + pestañas de sus secciones. */
export function PurchasesLayout() {
  const { company, session, can } = useAuth()
  const canPurchases = can({ permission: 'purchases.view' })
  const canPayables = can({ permission: 'payables.view' })
  const payables = usePayables({ enabled: canPayables }).data
  const open = useOrders({ status: 'open', page: 1, pageSize: 1 }, { enabled: canPurchases }).data?.meta.total
  const month = useReceipts({ status: 'confirmed', from: dayjs().startOf('month').format('YYYY-MM-DD'), page: 1, pageSize: 1 }, { enabled: canPurchases }).data?.meta.total
  return (
    <PurchaseDesk>
      <ModuleLayout
        icon={Truck}
        title="Compras"
        description={`Órdenes a proveedores, mercancía recibida y lo que ${company?.name ?? 'tu empresa'} les debe, con su contabilidad al día.`}
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Compras' }]}
        stats={[
          ...(canPayables
            ? [
                { key: 'debt', label: 'Por pagar a proveedores', value: payables ? Number(payables.total) : undefined, format: compactMoney, icon: Wallet, tone: 'blue' },
                { key: 'overdue', label: 'Vencido', value: payables ? Number(payables.overdue) : undefined, format: compactMoney, icon: AlarmClock, tone: 'violet' },
              ]
            : []),
          ...(canPurchases
            ? [
                { key: 'open', label: 'Órdenes por recibir', value: open, icon: ClipboardList, tone: 'amber' },
                { key: 'month', label: 'Recepciones este mes', value: month, icon: PackageCheck, tone: 'green' },
              ]
            : []),
        ]}
        sections={PURCHASE_SECTIONS.filter((s) => canAccess(session, s.rule)).map((s) => ({ to: s.path ? `/compras/${s.path}` : '/compras', label: s.label, icon: s.icon }))}
        layoutId="purchases-pill"
        navLabel="Secciones de compras"
      />
    </PurchaseDesk>
  )
}
