import { useMemo } from 'react'
import { Info } from 'lucide-react'
import { Badge, DataTable } from '../../../design-system'
import { useAccounts } from '../api/settings.api'
import { ACCOUNT_TYPES } from '../labels'
import { Notice, SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

/** Plan de cuentas interno (solo lectura). Los asientos automáticos llegan con compras (F8). */
export function AccountsPage() {
  const query = useAccounts()
  const columns = useMemo(
    () => [
      { accessorKey: 'code', header: 'Código', cell: ({ getValue }) => <span className={styles.code}>{getValue()}</span> },
      { accessorKey: 'name', header: 'Cuenta', cell: ({ getValue }) => <strong>{getValue()}</strong> },
      { accessorKey: 'type', header: 'Naturaleza', cell: ({ getValue }) => <Badge size="sm" tone={ACCOUNT_TYPES[getValue()].tone}>{ACCOUNT_TYPES[getValue()].label}</Badge> },
    ],
    [],
  )
  return (
    <SettingsSection
      title="Plan de cuentas"
      description="Cuentas internas donde el sistema registra cada operación para que los números siempre cuadren."
      aside={
        <Notice tone="info" icon={<Info size={16} />}>
          Es contabilidad interna de gestión, no el PUC oficial. Los registros se generan solos con cada venta, compra o gasto; no se digitan a mano.
        </Notice>
      }
    >
      <LoadState query={query} />
      {query.data && <DataTable columns={columns} data={query.data} getRowId={(r) => r.uuid} pageSize={20} searchPlaceholder="Buscar cuenta…" aria-label="Plan de cuentas" />}
    </SettingsSection>
  )
}
