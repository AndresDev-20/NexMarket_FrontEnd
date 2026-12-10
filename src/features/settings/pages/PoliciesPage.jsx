import { Controller, useForm, useWatch } from 'react-hook-form'
import { AlertTriangle, Clock, Globe2, HandCoins, Info, PackageX, Percent, Save, Wallet } from 'lucide-react'
import { Button, Card, Combobox, Input, MoneyInput, Select, Switch } from '../../../design-system'
import { useAuth } from '../../auth/AuthContext'
import { usePolicies, useUpdatePolicies } from '../api/settings.api'
import { Notice, SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const ROUNDING = [
  { value: '0', label: 'Sin redondeo', description: 'Se cobra el valor exacto' },
  { value: '50', label: 'Al múltiplo de $50', description: 'La moneda más pequeña en circulación' },
  { value: '100', label: 'Al múltiplo de $100' },
  { value: '200', label: 'Al múltiplo de $200' },
  { value: '500', label: 'Al múltiplo de $500' },
  { value: '1000', label: 'Al múltiplo de $1.000' },
]

const TIMEZONES = (() => {
  try {
    return Intl.supportedValuesOf('timeZone')
      .filter((z) => z.startsWith('America/'))
      .map((z) => ({ value: z, label: z.replace('America/', '').replace(/_/g, ' '), description: z }))
  } catch {
    return [{ value: 'America/Bogota', label: 'Bogota', description: 'America/Bogota' }]
  }
})()

function Policy({ icon, title, description, children }) {
  return (
    <div className={styles.policy}>
      <div className={styles.policy__head}>
        <h3>
          {icon} {title}
        </h3>
        <p>{description}</p>
      </div>
      <div className={styles.policy__body}>{children}</div>
    </div>
  )
}

function PoliciesForm({ settings, canEdit }) {
  const save = useUpdatePolicies()
  const { control, handleSubmit, register, reset, formState } = useForm({
    values: {
      pricesIncludeTax: settings.pricesIncludeTax,
      vatResponsible: settings.vatResponsible,
      cashRoundingUnit: String(Number(settings.cashRoundingUnit)),
      cashOpenAlertTime: settings.cashOpenAlertTime ?? '',
      allowNegativeStock: settings.allowNegativeStock,
      adjustmentApprovalThreshold: String(Number(settings.adjustmentApprovalThreshold ?? 200000)),
      cashDifferenceThreshold: String(Number(settings.cashDifferenceThreshold ?? 5000)),
      creditLimitPolicy: settings.creditLimitPolicy,
      timezone: settings.timezone,
      timeFormat: settings.timeFormat,
    },
  })
  const [vat, negative] = useWatch({ control, name: ['vatResponsible', 'allowNegativeStock'] })

  const onSubmit = (v) =>
    save.mutate({ ...v, version: settings.version, cashOpenAlertTime: v.cashOpenAlertTime || null, adjustmentApprovalThreshold: v.adjustmentApprovalThreshold || '0', cashDifferenceThreshold: v.cashDifferenceThreshold || '0' })

  const sw = (name, label, description) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => <Switch label={label} description={description} checked={field.value} onCheckedChange={field.onChange} disabled={!canEdit} />}
    />
  )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Card>
        <Policy icon={<Percent size={17} />} title="Precios e IVA" description="Cómo se muestran los precios y cómo se trata el IVA de lo que compras.">
          {sw('pricesIncludeTax', 'Los precios de venta incluyen IVA', 'Recomendado en tiendas: el cliente ve y paga el precio final.')}
          {sw('vatResponsible', 'La empresa es responsable de IVA', 'Defínelo con tu contador.')}
          <div className={styles.derived}>
            <Info size={15} />
            {vat
              ? 'El IVA de tus compras se registrará como descontable.'
              : 'El IVA de tus compras se sumará al costo de la mercancía (no es descontable).'}
          </div>
        </Policy>

        <Policy icon={<Wallet size={17} />} title="Caja" description="Redondeo del cobro en efectivo y alerta de cajas que siguen abiertas.">
          <Controller
            name="cashRoundingUnit"
            control={control}
            render={({ field }) => (
              <Select label="Redondeo del cobro en efectivo" options={ROUNDING} value={field.value} onValueChange={field.onChange} disabled={!canEdit} hint="La diferencia queda registrada; nunca se pierde." />
            )}
          />
          <Input label="Alerta de caja abierta" type="time" iconLeft={<Clock size={16} />} disabled={!canEdit} hint="Hora local en que se avisa si una caja sigue abierta." {...register('cashOpenAlertTime')} />
          <Controller
            name="cashDifferenceThreshold"
            control={control}
            render={({ field }) => (
              <MoneyInput label="Diferencia de cierre que exige explicación" value={field.value} onValueChange={field.onChange} disabled={!canEdit} hint="Si al cerrar falta o sobra más que esto, el cajero debe escribir qué pasó y el cierre queda para revisión." />
            )}
          />
        </Policy>

        <Policy icon={<PackageX size={17} />} title="Inventario" description="Qué pasa si se intenta vender más de lo que hay, y desde qué valor un ajuste necesita aprobación.">
          <Controller
            name="adjustmentApprovalThreshold"
            control={control}
            render={({ field }) => (
              <MoneyInput label="Ajustes que necesitan aprobación desde" value={field.value} onValueChange={field.onChange} disabled={!canEdit} hint="Los ajustes de mayor valor quedan pendientes hasta que un supervisor los apruebe. Con $ 0 todos requieren aprobación." />
            )}
          />
          {sw('allowNegativeStock', 'Permitir vender sin existencias (stock negativo)', 'Solo útil mientras cargas el inventario inicial.')}
          {negative && (
            <Notice tone="warning" icon={<AlertTriangle size={16} />}>
              Con stock negativo el costo y la utilidad pueden quedar mal calculados hasta que registres las compras. Desactívalo cuando termines de cargar tu inventario.
            </Notice>
          )}
        </Policy>

        <Policy icon={<HandCoins size={17} />} title="Crédito a clientes" description="Qué hacer cuando una venta a crédito supera el cupo del cliente.">
          <Controller
            name="creditLimitPolicy"
            control={control}
            render={({ field }) => (
              <Select
                label="Si se supera el cupo"
                options={[
                  { value: 'block', label: 'Bloquear la venta', description: 'Recomendado' },
                  { value: 'authorize', label: 'Pedir autorización de un supervisor' },
                ]}
                value={field.value}
                onValueChange={field.onChange}
                disabled={!canEdit}
              />
            )}
          />
        </Policy>

        <Policy icon={<Globe2 size={17} />} title="Región" description="Zona horaria para la fecha de negocio de ventas y cierres, y formato de hora.">
          <div className={styles.grid2}>
            <Controller
              name="timezone"
              control={control}
              render={({ field }) => <Combobox label="Zona horaria" options={TIMEZONES} value={field.value} onValueChange={field.onChange} searchPlaceholder="Buscar ciudad…" />}
            />
            <Controller
              name="timeFormat"
              control={control}
              render={({ field }) => (
                <Select
                  label="Formato de hora"
                  options={[
                    { value: '12h', label: '12 horas (3:45 p. m.)' },
                    { value: '24h', label: '24 horas (15:45)' },
                  ]}
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={!canEdit}
                />
              )}
            />
          </div>
        </Policy>

        {canEdit && (
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => reset()} disabled={!formState.isDirty || save.isPending}>
              Descartar cambios
            </Button>
            <Button type="submit" iconLeft={<Save />} loading={save.isPending} disabled={!formState.isDirty}>
              Guardar políticas
            </Button>
          </div>
        )}
      </Card>
    </form>
  )
}

export function PoliciesPage() {
  const query = usePolicies()
  const { can } = useAuth()
  return (
    <SettingsSection
      title="Políticas"
      description="Reglas con las que el sistema calcula precios, cobra y controla el inventario."
      aside={
        <Notice tone="primary" icon={<Info size={16} />}>
          Los cambios aplican solo a operaciones nuevas: cada venta y compra guarda el precio, impuesto y costo con que se hizo.
        </Notice>
      }
    >
      <LoadState query={query} rows={2} />
      {query.data && <PoliciesForm settings={query.data} canEdit={can({ permission: 'settings.manage' })} />}
    </SettingsSection>
  )
}
