import { useId, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ShieldCheck } from 'lucide-react'
import { Button, Input, Modal, PinInput, toast } from '../../../design-system'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../AuthContext'
import { authApi } from '../api/auth.api'
import { pinIsValid } from '../passwordRules'

const schema = z
  .object({
    pin: z.string().regex(/^\d{6}$/, 'El PIN tiene 6 dígitos.').refine(pinIsValid, 'Evita secuencias (123456) y un mismo dígito repetido.'),
    confirm: z.string(),
    currentPassword: z.string().min(1, 'Confirma con tu contraseña.'),
  })
  .refine((v) => v.pin === v.confirm, { path: ['confirm'], message: 'Los PIN no coinciden.' })

/** Crear o cambiar el PIN de autorización propio (se confirma con la contraseña). */
export function PinDialog({ open, onOpenChange }) {
  const formId = useId()
  const { session, reload } = useAuth()
  const hasPin = Boolean(session?.hasPin)
  const [pending, setPending] = useState(false)
  const { control, register, handleSubmit, reset, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { pin: '', confirm: '', currentPassword: '' },
  })

  const close = (o) => {
    if (!o) reset()
    onOpenChange(o)
  }

  const onSubmit = async (v) => {
    setPending(true)
    try {
      await authApi.setPin({ currentPassword: v.currentPassword, pin: v.pin })
      await reload()
      toast.success(hasPin ? 'PIN actualizado' : 'PIN creado', { description: 'Ya puedes autorizar operaciones de tu equipo.' })
      close(false)
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'INVALID_CREDENTIALS') setError('currentPassword', { message: e.message })
      else if (e.code === 'PIN_POLICY') setError('pin', { message: e.message })
      else toast.error(e.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={hasPin ? 'Cambiar PIN de autorización' : 'Crear PIN de autorización'}
      description="Con este PIN autorizas en caja descuentos, cambios de precio o anulaciones de otras personas. No lo compartas."
      icon={<ShieldCheck size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {hasPin ? 'Cambiar PIN' : 'Crear PIN'}
          </Button>
        </>
      }
    >
      <form id={formId} style={{ display: 'grid', gap: 18 }} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Controller name="pin" control={control} render={({ field }) => <PinInput label="Nuevo PIN" autoFocus value={field.value} onChange={field.onChange} error={errors.pin?.message} />} />
        <Controller name="confirm" control={control} render={({ field }) => <PinInput label="Repite el PIN" value={field.value} onChange={field.onChange} error={errors.confirm?.message} />} />
        <Input label="Tu contraseña" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
      </form>
    </Modal>
  )
}
