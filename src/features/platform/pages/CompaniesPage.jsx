import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Building2, Check, Copy, KeyRound, LifeBuoy, MoreHorizontal, Pause, Pencil, Play, Plus } from 'lucide-react'
import { Badge, Button, ConfirmDialog, DataTable, Modal, PageHeader, toast } from '../../../design-system'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { formatIdentification } from '../../settings/labels'
import { usePlans, usePlatformCompanies, useUpdatePlatformCompany } from '../api/platform.api'
import { CreateCompanyStudio } from '../components/CreateCompanyStudio'
import { EditCompanyStudio } from '../components/EditCompanyStudio'
import styles from './CompaniesPage.module.css'

/** Muestra la contraseña temporal UNA sola vez, con botón para copiarla. */
function TemporaryPasswordModal({ result, onClose }) {
  const [copied, setCopied] = useState(false)
  if (!result) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.temporaryPassword)
      setCopied(true)
    } catch {
      toast.error('No se pudo copiar. Selecciónala y cópiala manualmente.')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={`${result.company.tradeName || result.company.legalName} está lista`}
      description={result.temporaryPassword ? 'Entrega estos datos al administrador. La contraseña no se volverá a mostrar.' : `${result.admin.username} ya tenía cuenta: ahora también tiene acceso a esta empresa.`}
      icon={<KeyRound size={20} />}
      footer={<Button onClick={onClose}>Entendido</Button>}
      dismissible={false}
    >
      {result.temporaryPassword && (
        <div className={styles.secret}>
          <div>
            <span>Usuario</span>
            <strong>{result.admin.username}</strong>
          </div>
          <div>
            <span>Contraseña temporal</span>
            <strong className={styles.secret__value}>{result.temporaryPassword}</strong>
          </div>
          <Button variant={copied ? 'subtle' : 'secondary'} size="sm" iconLeft={copied ? <Check /> : <Copy />} onClick={copy}>
            {copied ? 'Copiada' : 'Copiar contraseña'}
          </Button>
          <p>Deberá cambiarla en su primer ingreso.</p>
        </div>
      )}
    </Modal>
  )
}

function RowMenu({ company, plans, onEdit, onSuspend, onActivate, onPlan, onSupport, canEdit }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button variant="ghost" size="sm" iconOnly aria-label={`Acciones de ${company.legalName}`}>
          <MoreHorizontal />
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.menu} align="end" sideOffset={6}>
          {canEdit && (
            <Menu.Item className={styles.menu__item} onSelect={() => onEdit(company)}>
              <Pencil size={15} /> Editar empresa
            </Menu.Item>
          )}
          <Menu.Item className={styles.menu__item} disabled={company.status !== 'active'} onSelect={() => onSupport(company)}>
            <LifeBuoy size={15} /> Entrar como soporte
          </Menu.Item>
          {canEdit && <Menu.Separator className={styles.menu__sep} />}
          {!canEdit ? null : company.status === 'active' ? (
            <Menu.Item className={`${styles.menu__item} ${styles['menu__item--danger']}`} onSelect={() => onSuspend(company)}>
              <Pause size={15} /> Suspender
            </Menu.Item>
          ) : (
            <Menu.Item className={styles.menu__item} onSelect={() => onActivate(company)}>
              <Play size={15} /> Reactivar
            </Menu.Item>
          )}
          {canEdit && <Menu.Separator className={styles.menu__sep} />}
          {canEdit && <Menu.Label className={styles.menu__label}>Cambiar plan</Menu.Label>}
          {canEdit && plans.map((p) => (
            <Menu.Item key={p.code} className={styles.menu__item} disabled={p.code === company.subscription?.plan?.code} onSelect={() => onPlan(company, p)}>
              {p.name}
              {p.code === company.subscription?.plan?.code && <Check size={14} />}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

export function CompaniesPage() {
  const query = usePlatformCompanies()
  const plans = usePlans()
  const update = useUpdatePlatformCompany()
  const mutate = update.mutate // estable entre renders (las columnas de la tabla deben ser estables)
  const { user, startSupport } = useAuth()
  const navigate = useNavigate()
  const [supporting, setSupporting] = useState(null)
  const [supportPending, setSupportPending] = useState(false)
  const canEdit = user?.platformRole === 'superadmin'
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState(null)
  const [suspending, setSuspending] = useState(null)
  const [editing, setEditing] = useState(null)

  const columns = useMemo(
    () => [
      {
        id: 'name',
        accessorFn: (c) => c.tradeName || c.legalName,
        header: 'Empresa',
        cell: ({ row }) => (
          <span className={styles.company}>
            <span className={styles.company__avatar}>
              <Building2 size={16} />
            </span>
            <span>
              <strong>{row.original.tradeName || row.original.legalName}</strong>
              <small>{formatIdentification(row.original)}</small>
            </span>
          </span>
        ),
      },
      { id: 'plan', accessorFn: (c) => c.subscription?.plan?.name ?? '—', header: 'Plan' },
      {
        id: 'usage',
        header: 'Uso',
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original.subscription
          if (!s?.limits) return '—'
          return (
            <span className={`${styles.usage} nx-num`}>
              {s.usage.branches}/{s.limits.branches} suc. · {s.usage.registers}/{s.limits.registers} cajas · {s.usage.users}/{s.limits.users} usu.
            </span>
          )
        },
      },
      {
        accessorKey: 'status',
        header: 'Estado',
        cell: ({ getValue }) => (getValue() === 'active' ? <Badge tone="success" dot size="sm">Activa</Badge> : <Badge tone="danger" size="sm">Suspendida</Badge>),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => (
          <RowMenu
            company={row.original}
            plans={plans.data ?? []}
            canEdit={canEdit}
            onEdit={setEditing}
            onSuspend={setSuspending}
            onActivate={(c) => mutate({ uuid: c.uuid, status: 'active' })}
            onPlan={(c, p) => mutate({ uuid: c.uuid, planCode: p.code })}
            onSupport={setSupporting}
          />
        ),
      },
    ],
    [plans.data, canEdit, mutate],
  )

  return (
    <>
      <PageHeader
        title="Empresas"
        description="Clientes de NexMarket: alta, plan y estado. Solo visible para el equipo de Nexoon."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Empresas' }]}
        actions={
          canEdit && (
            <Button iconLeft={<Plus />} onClick={() => setCreating(true)}>
              Nueva empresa
            </Button>
          )
        }
      />
      <DataTable
        columns={columns}
        data={query.data}
        loading={query.isLoading}
        getRowId={(r) => r.uuid}
        searchPlaceholder="Buscar por nombre o NIT…"
        aria-label="Empresas"
        emptyTitle="Aún no hay empresas"
        emptyDescription="Crea la primera empresa cliente con el botón Nueva empresa."
      />
      <EditCompanyStudio key={editing?.uuid ?? 'none'} company={editing} onOpenChange={(o) => !o && setEditing(null)} />
      <CreateCompanyStudio open={creating} onOpenChange={setCreating} onCreated={setCreated} />
      <TemporaryPasswordModal result={created} onClose={() => setCreated(null)} />
      <ConfirmDialog
        open={Boolean(supporting)}
        onOpenChange={(o) => !o && setSupporting(null)}
        tone="warning"
        title={`Entrar a ${supporting?.tradeName || supporting?.legalName} como soporte`}
        description="Tendrás acceso total a esta empresa durante 2 horas. Todo lo que hagas quedará en su auditoría ligado a esta sesión."
        confirmLabel="Entrar como soporte"
        requireReason
        reasonLabel="Motivo del soporte"
        minReasonLength={10}
        loading={supportPending}
        onConfirm={async (reason) => {
          setSupportPending(true)
          try {
            await startSupport({ companyId: supporting.uuid, reason })
            setSupporting(null)
            toast.success('Sesión de soporte iniciada')
            navigate('/')
          } catch (err) {
            toast.error(toApiError(err).message)
          } finally {
            setSupportPending(false)
          }
        }}
      />
      <ConfirmDialog
        open={Boolean(suspending)}
        onOpenChange={(o) => !o && setSuspending(null)}
        title={`¿Suspender ${suspending?.tradeName || suspending?.legalName}?`}
        description="Sus usuarios no podrán ingresar hasta que la reactives. Sus datos se conservan."
        confirmLabel="Suspender"
        loading={update.isPending}
        onConfirm={async () => {
          await update.mutateAsync({ uuid: suspending.uuid, status: 'suspended' })
          setSuspending(null)
        }}
      />
    </>
  )
}
