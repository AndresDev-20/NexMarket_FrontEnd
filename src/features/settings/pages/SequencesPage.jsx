import { useId, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle, Hash, Pencil } from 'lucide-react'
import { Button, DataTable, Input, Modal, Select } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { useSequences, useUpdateSequence } from '../api/settings.api'
import { Notice, SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

function SequenceModal({ sequence: s, open, onOpenChange }) {
  const formId = useId()
  const save = useUpdateSequence()
  const schema = z.object({
    prefix: z.string().trim().max(10, 'Máximo 10 caracteres.').regex(/^[A-Za-z0-9-]*$/, 'Solo letras, números o guion.'),
    padding: z.coerce.number().int().min(1, 'Mínimo 1.').max(12, 'Máximo 12.'),
    nextNumber: z.coerce.number().int().min(s?.nextNumber ?? 1, `No puede ser menor a ${s?.nextNumber ?? 1}: los números usados no se reutilizan.`),
  })
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    values: { prefix: s?.prefix ?? '', padding: s?.padding ?? 6, nextNumber: s?.nextNumber ?? 1 },
  })
  const [prefix, padding, nextNumber] = useWatch({ control, name: ['prefix', 'padding', 'nextNumber'] })
  const preview = `${String(prefix || '').toUpperCase()}${String(Number(nextNumber) || 0).padStart(Math.min(12, Number(padding) || 1), '0')}`

  const onSubmit = async (v) => {
    try {
      await save.mutateAsync({ uuid: s.uuid, prefix: v.prefix, padding: v.padding, nextNumber: v.nextNumber })
      onOpenChange(false)
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  if (!s) return null
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Numeración · ${s.label}`}
      description={s.branch ? `Sucursal ${s.branch.name}` : 'Toda la empresa'}
      icon={<Hash size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            Guardar
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.preview} aria-live="polite">
          <span>Próximo documento</span>
          <strong>{preview}</strong>
        </div>
        <div className={styles.grid2}>
          <Input label="Prefijo" placeholder="V-" error={errors.prefix?.message} {...register('prefix')} />
          <Input label="Dígitos" type="number" min={1} max={12} error={errors.padding?.message} {...register('padding')} />
        </div>
        <Input label="Siguiente número" type="number" min={s.nextNumber} hint="Solo puede avanzar, por ejemplo para continuar la numeración de tu sistema anterior." error={errors.nextNumber?.message} {...register('nextNumber')} />
      </form>
    </Modal>
  )
}

export function SequencesPage() {
  const query = useSequences()
  const { can } = useAuth()
  const canManage = can({ permission: 'settings.manage' })
  const [branch, setBranch] = useState('all')
  const [modal, setModal] = useState({ open: false, sequence: null })

  const branches = useMemo(() => {
    const map = new Map()
    for (const s of query.data ?? []) if (s.branch) map.set(s.branch.uuid, s.branch.name)
    return [...map].map(([value, label]) => ({ value, label }))
  }, [query.data])

  const data = useMemo(
    () => (query.data ?? []).filter((s) => branch === 'all' || (branch === 'company' ? !s.branch : s.branch?.uuid === branch)),
    [query.data, branch],
  )

  const columns = useMemo(
    () => [
      { accessorKey: 'label', header: 'Documento', cell: ({ getValue }) => <strong>{getValue()}</strong> },
      { id: 'branch', accessorFn: (s) => s.branch?.name ?? 'Toda la empresa', header: 'Sucursal' },
      { accessorKey: 'preview', header: 'Próximo número', cell: ({ getValue }) => <span className={styles.code}>{getValue()}</span> },
      { accessorKey: 'nextNumber', header: 'Consecutivo', meta: { align: 'right', numeric: true } },
      ...(canManage
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              meta: { align: 'right' },
              cell: ({ row }) => (
                <div className={styles.rowActions}>
                  <Button variant="ghost" size="sm" iconOnly aria-label={`Editar numeración de ${row.original.label}`} onClick={() => setModal({ open: true, sequence: row.original })}>
                    <Pencil />
                  </Button>
                </div>
              ),
            },
          ]
        : []),
    ],
    [canManage],
  )

  return (
    <SettingsSection
      title="Numeración"
      description="Consecutivos de tus documentos internos por sucursal. Cada número se usa una sola vez."
      aside={
        <Notice tone="warning" icon={<AlertTriangle size={16} />}>
          El consecutivo nunca retrocede: un número emitido —aunque el documento se anule— no se vuelve a usar.
        </Notice>
      }
    >
      <LoadState query={query} />
      {query.data && (
        <>
          <div className={styles.toolbar}>
            <Select
              aria-label="Filtrar por sucursal"
              size="sm"
              options={[{ value: 'all', label: 'Todas' }, ...branches, { value: 'company', label: 'Toda la empresa' }]}
              value={branch}
              onValueChange={setBranch}
            />
          </div>
          <DataTable columns={columns} data={data} getRowId={(r) => r.uuid} pageSize={12} searchPlaceholder="Buscar documento…" aria-label="Numeración de documentos" />
        </>
      )}
      <SequenceModal {...modal} onOpenChange={(open) => setModal((m) => ({ ...m, open }))} />
    </SettingsSection>
  )
}
