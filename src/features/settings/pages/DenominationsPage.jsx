import { useId, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'motion/react'
import { Banknote, Plus } from 'lucide-react'
import { Button, Card, Modal, MoneyInput, Select, Switch } from '../../../design-system'
import { fadeUp, staggerContainer } from '../../../design-system/motion'
import { applyServerErrors } from '../../../lib/mutations'
import { formatMoney } from '../../../lib/format'
import { cn } from '../../../lib/cn'
import { useAuth } from '../../auth/AuthContext'
import { useDenominations, useSaveDenomination } from '../api/settings.api'
import { SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const schema = z.object({
  kind: z.enum(['bill', 'coin']),
  value: z.string().regex(/^\d+$/, 'Valor en pesos.').refine((v) => Number(v) > 0, 'Debe ser mayor a 0.'),
})

const short = (v) => {
  const n = Number(v)
  return n >= 1000 ? `${n / 1000}k` : String(n)
}

function DenominationGrid({ title, items, kind, canManage, onToggle }) {
  return (
    <Card title={title} description={`${items.filter((d) => d.isActive).length} de ${items.length} activas para el arqueo`}>
      <motion.div className={styles.money} variants={staggerContainer(0.03)} initial="initial" animate="animate">
        {items.map((d) => (
          <motion.div key={d.uuid} className={cn(styles.bill, !d.isActive && styles['bill--off'])} variants={fadeUp}>
            <span className={kind === 'coin' ? styles.coin : styles.note}>{short(d.value)}</span>
            <span className={`${styles.bill__value} nx-num`}>{formatMoney(d.value)}</span>
            <Switch
              aria-label={`${kind === 'coin' ? 'Moneda' : 'Billete'} de ${formatMoney(d.value)} activo`}
              checked={d.isActive}
              onCheckedChange={(v) => onToggle(d, v)}
              disabled={!canManage}
            />
          </motion.div>
        ))}
      </motion.div>
    </Card>
  )
}

function AddModal({ open, onOpenChange }) {
  const formId = useId()
  const { create } = useSaveDenomination()
  const { handleSubmit, control, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { kind: 'bill', value: '' } })
  const onSubmit = async (v) => {
    try {
      await create.mutateAsync(v)
      onOpenChange(false)
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Agregar denominación"
      description="Para billetes o monedas nuevas que emita el Banco de la República."
      icon={<Banknote size={20} />}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={create.isPending}>
            Agregar
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Controller
          name="kind"
          control={control}
          render={({ field }) => (
            <Select label="Tipo" options={[{ value: 'bill', label: 'Billete' }, { value: 'coin', label: 'Moneda' }]} value={field.value} onValueChange={field.onChange} />
          )}
        />
        <Controller name="value" control={control} render={({ field }) => <MoneyInput label="Valor" value={field.value} onValueChange={field.onChange} error={errors.value?.message} />} />
      </form>
    </Modal>
  )
}

export function DenominationsPage() {
  const query = useDenominations()
  const { update } = useSaveDenomination()
  const { can } = useAuth()
  const canManage = can({ permission: 'settings.manage' })
  const [adding, setAdding] = useState(false)
  const bills = (query.data ?? []).filter((d) => d.kind === 'bill')
  const coins = (query.data ?? []).filter((d) => d.kind === 'coin')
  const toggle = (d, isActive) => update.mutate({ uuid: d.uuid, isActive })

  return (
    <SettingsSection
      title="Denominaciones"
      description="Billetes y monedas que el cajero cuenta en el arqueo. Desactiva los que ya no circulan."
      action={
        canManage && (
          <Button variant="secondary" iconLeft={<Plus />} onClick={() => setAdding(true)}>
            Agregar
          </Button>
        )
      }
    >
      <LoadState query={query} />
      {query.data && (
        <>
          <DenominationGrid title="Billetes" kind="bill" items={bills} canManage={canManage} onToggle={toggle} />
          <DenominationGrid title="Monedas" kind="coin" items={coins} canManage={canManage} onToggle={toggle} />
        </>
      )}
      <AddModal open={adding} onOpenChange={setAdding} />
    </SettingsSection>
  )
}
