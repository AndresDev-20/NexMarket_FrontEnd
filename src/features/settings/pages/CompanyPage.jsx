import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Building2, Gauge, Save, Users, Store, Monitor } from 'lucide-react'
import { Badge, Button, Card, Input, ProgressBar } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { useCompany, useUpdateCompany } from '../api/settings.api'
import { formatIdentification } from '../labels'
import { SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const optional = (max) => z.string().trim().max(max, `Máximo ${max} caracteres.`).optional()
const schema = z.object({
  legalName: z.string().trim().min(1, 'La razón social es obligatoria.').max(200),
  tradeName: optional(200),
  taxRegime: optional(30),
  address: optional(200),
  cityCode: z.string().trim().regex(/^(\d{5})?$/, 'Código DANE de 5 dígitos (ej. 05001).').optional(),
  phone: optional(30),
  email: z.string().trim().email('Correo inválido.').optional().or(z.literal('')),
})

const nullIfEmpty = (v) => (v === '' || v === undefined ? null : v)

function CompanyForm({ company, canEdit }) {
  const save = useUpdateCompany()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(schema),
    values: {
      legalName: company.legalName ?? '',
      tradeName: company.tradeName ?? '',
      taxRegime: company.taxRegime ?? '',
      address: company.address ?? '',
      cityCode: company.cityCode ?? '',
      phone: company.phone ?? '',
      email: company.email ?? '',
    },
  })

  const onSubmit = async (v) => {
    try {
      await save.mutateAsync({
        version: company.version,
        legalName: v.legalName,
        tradeName: nullIfEmpty(v.tradeName),
        taxRegime: nullIfEmpty(v.taxRegime),
        address: nullIfEmpty(v.address),
        cityCode: nullIfEmpty(v.cityCode),
        phone: nullIfEmpty(v.phone),
        email: nullIfEmpty(v.email),
      })
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  return (
    <Card title="Datos de la empresa" description="Aparecen en los comprobantes y documentos internos.">
      <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <fieldset disabled={!canEdit} className={styles.fieldset}>
          <div className={styles.grid2}>
            <Input label="Razón social" required error={errors.legalName?.message} {...register('legalName')} />
            <Input label="Nombre comercial" hint="Como te conocen tus clientes." error={errors.tradeName?.message} {...register('tradeName')} />
            <Input label="Identificación" value={formatIdentification(company)} readOnly hint="Para cambiarla, contacta al soporte de Nexoon." />
            <Input label="Régimen tributario" placeholder="Ej. Régimen simple" error={errors.taxRegime?.message} {...register('taxRegime')} />
            <Input label="Dirección" error={errors.address?.message} {...register('address')} />
            <Input label="Municipio (código DANE)" placeholder="05001" inputMode="numeric" error={errors.cityCode?.message} {...register('cityCode')} />
            <Input label="Teléfono" error={errors.phone?.message} {...register('phone')} />
            <Input label="Correo" type="email" error={errors.email?.message} {...register('email')} />
          </div>
        </fieldset>
        {canEdit && (
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => reset()} disabled={!isDirty || save.isPending}>
              Descartar cambios
            </Button>
            <Button type="submit" iconLeft={<Save />} loading={save.isPending} disabled={!isDirty}>
              Guardar cambios
            </Button>
          </div>
        )}
      </form>
    </Card>
  )
}

function PlanUsage({ subscription }) {
  if (!subscription?.plan) {
    return (
      <Card title="Plan">
        <Badge tone="danger">Sin suscripción activa</Badge>
      </Card>
    )
  }
  const rows = [
    { key: 'branches', label: 'Sucursales activas', icon: <Store size={15} /> },
    { key: 'registers', label: 'Cajas activas', icon: <Monitor size={15} /> },
    { key: 'users', label: 'Usuarios', icon: <Users size={15} /> },
  ]
  return (
    <Card
      title="Tu plan"
      description="Uso actual frente a los límites del plan."
      actions={
        <Badge tone="primary" icon={<Gauge />}>
          {subscription.plan.name}
        </Badge>
      }
    >
      <div className={styles.usage}>
        {rows.map((r) => {
          const used = subscription.usage[r.key]
          const limit = subscription.limits[r.key]
          const pct = limit ? (used / limit) * 100 : 0
          return (
            <div key={r.key} className={styles.usage__row}>
              <div className={styles.usage__meta}>
                <span className={styles.usage__label}>
                  {r.icon} {r.label}
                </span>
                <span className="nx-num">
                  <strong>{used}</strong> / {limit}
                </span>
              </div>
              <ProgressBar value={pct} size="sm" tone={pct >= 100 ? 'warning' : 'brand'} label={r.label} labelHidden />
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export function CompanyPage() {
  const query = useCompany()
  const { can } = useAuth()
  return (
    <SettingsSection title="Empresa" description="Información legal de tu negocio y uso de tu plan.">
      <LoadState query={query} />
      {query.data && (
        <div className={styles.split}>
          <CompanyForm company={query.data} canEdit={can({ permission: 'company.edit' })} />
          <div className={styles.side}>
            <PlanUsage subscription={query.data.subscription} />
            <Card>
              <div className={styles.identity}>
                <span className={styles.identity__icon}>
                  <Building2 size={20} />
                </span>
                <div>
                  <strong>{query.data.tradeName || query.data.legalName}</strong>
                  <span>{formatIdentification(query.data)}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </SettingsSection>
  )
}
