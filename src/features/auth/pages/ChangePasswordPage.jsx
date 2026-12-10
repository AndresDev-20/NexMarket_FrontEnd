import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { CircleAlert, KeyRound, LogOut, ShieldCheck } from 'lucide-react'
import { Button, Card, Input, PageHeader, toast } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../AuthContext'
import { PasswordStrength } from '../components/PasswordStrength'
import { meetsPasswordPolicy } from '../passwordRules'
import styles from './ChangePasswordPage.module.css'

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Escribe tu contraseña actual.'),
    newPassword: z
      .string()
      .min(1, 'Escribe la nueva contraseña.')
      .max(72, 'Máximo 72 caracteres.')
      .refine(meetsPasswordPolicy, 'Debe tener mínimo 8 caracteres, con letras y números.'),
    confirmPassword: z.string().min(1, 'Confirma la nueva contraseña.'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ['confirmPassword'], message: 'Las contraseñas no coinciden.' })
  .refine((d) => d.newPassword !== d.currentPassword, { path: ['newPassword'], message: 'Debe ser diferente a la actual.' })

/** Cambio de contraseña. Si es obligatorio (primer ingreso), se muestra a pantalla completa sin menú. */
export function ChangePasswordPage() {
  const { user, changePassword, logout } = useAuth()
  const navigate = useNavigate()
  const forced = Boolean(user?.mustChangePassword)
  const [serverError, setServerError] = useState(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } })
  const newPassword = useWatch({ control, name: 'newPassword' })

  const onSubmit = async ({ currentPassword, newPassword }) => {
    setServerError(null)
    try {
      await changePassword({ currentPassword, newPassword })
      toast.success('Contraseña actualizada', { description: 'Cerramos tus otras sesiones abiertas por seguridad.' })
      navigate('/', { replace: true })
    } catch (err) {
      setServerError(toApiError(err).message)
    }
  }

  const form = (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
      {serverError && (
        <div className={styles.form__alert} role="alert">
          <CircleAlert size={18} /> {serverError}
        </div>
      )}
      <Input label="Contraseña actual" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
      <Input label="Nueva contraseña" type="password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
      <PasswordStrength value={newPassword} />
      <Input label="Confirmar nueva contraseña" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
      <div className={styles.form__actions}>
        {forced && (
          <Button variant="ghost" iconLeft={<LogOut />} onClick={() => logout().then(() => navigate('/login', { replace: true }))}>
            Salir
          </Button>
        )}
        <Button type="submit" loading={isSubmitting} iconLeft={<ShieldCheck />}>
          Guardar contraseña
        </Button>
      </div>
    </form>
  )

  if (forced) {
    return (
      <div className={styles.forced}>
        <motion.div className={styles.forced__card} initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45, ease: EASE }}>
          <div className={styles.forced__icon}>
            <KeyRound size={22} />
          </div>
          <h1>Crea tu contraseña personal</h1>
          <p>Por seguridad, antes de continuar debes reemplazar la contraseña temporal con la que ingresaste.</p>
          {form}
        </motion.div>
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Cambiar contraseña" description="Al guardarla se cerrarán tus sesiones abiertas en otros equipos." breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Cambiar contraseña' }]} />
      <Card className={styles.card}>{form}</Card>
    </>
  )
}
