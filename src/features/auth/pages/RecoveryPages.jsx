import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, CircleAlert, KeyRound, Lock, MailCheck, ShieldCheck, User } from 'lucide-react'
import { Button, Input, Logo } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { toApiError } from '../../../lib/http'
import { authApi } from '../api/auth.api'
import { BrandPanel } from '../components/BrandPanel'
import { PasswordStrength } from '../components/PasswordStrength'
import { meetsPasswordPolicy } from '../passwordRules'
import styles from './LoginPage.module.css'

/** Marco común (panel de marca + tarjeta animada) de las pantallas sin sesión. */
function GuestFrame({ children }) {
  return (
    <div className={styles.login}>
      <BrandPanel />
      <main className={styles.login__panel}>
        <motion.div className={styles.login__card} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}>
          <div className={styles.login__mobileLogo}>
            <Logo variant="horizontal-light" height={34} />
          </div>
          {children}
        </motion.div>
        <footer className={styles.login__footer}>© {new Date().getFullYear()} Nexoon · NexMarket emite comprobantes internos de venta.</footer>
      </main>
    </div>
  )
}

function Done({ icon, title, children, action }) {
  return (
    <motion.div className={styles.login__done} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: EASE }} role="status">
      <motion.span className={styles.login__doneIcon} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.1 }}>
        {icon}
      </motion.span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </motion.div>
  )
}

function ServerAlert({ message }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div className={styles.login__alert} role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
          <CircleAlert size={18} />
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const forgotSchema = z.object({ identifier: z.string().trim().min(1, 'Escribe tu usuario o correo.').max(150, 'Máximo 150 caracteres.') })

/** "¿Olvidaste tu contraseña?": pide el usuario o correo. La respuesta es la misma exista o no la cuenta. */
export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [serverError, setServerError] = useState(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { identifier: '' } })

  const onSubmit = async ({ identifier }) => {
    setServerError(null)
    try {
      await authApi.forgotPassword(identifier)
      setSent(true)
    } catch (err) {
      const e = toApiError(err)
      setServerError(e.code === 'RATE_LIMITED' ? 'Hiciste muchas solicitudes seguidas. Espera unos minutos e intenta de nuevo.' : e.message)
    }
  }

  return (
    <GuestFrame>
      {sent ? (
        <Done
          icon={<MailCheck size={26} />}
          title="Revisa tu correo"
          action={
            <Link to="/login" className={styles.login__link}>
              <ArrowLeft size={15} /> Volver a iniciar sesión
            </Link>
          }
        >
          Si el usuario existe y tiene un correo registrado, te enviamos un enlace para crear una nueva contraseña. Vence en 60 minutos. Si no te llega, pide a un administrador de tu empresa que
          la restablezca.
        </Done>
      ) : (
        <>
          <header className={styles.login__header}>
            <h2>Recupera tu acceso</h2>
            <p>Escribe tu usuario o correo y te enviaremos un enlace para crear una nueva contraseña.</p>
          </header>
          <ServerAlert message={serverError} />
          <form className={styles.login__form} onSubmit={handleSubmit(onSubmit)} noValidate>
            <Input label="Usuario o correo" autoComplete="username" autoFocus size="lg" iconLeft={<User size={18} />} error={errors.identifier?.message} {...register('identifier')} />
            <Button type="submit" size="lg" block loading={isSubmitting} iconRight={<ArrowRight />}>
              Enviar enlace
            </Button>
          </form>
          <p className={styles.login__help}>
            <Link to="/login" className={styles.login__link}>
              <ArrowLeft size={15} /> Volver a iniciar sesión
            </Link>
          </p>
        </>
      )}
    </GuestFrame>
  )
}

const resetSchema = z
  .object({
    newPassword: z.string().min(1, 'Escribe la nueva contraseña.').max(72, 'Máximo 72 caracteres.').refine(meetsPasswordPolicy, 'Debe tener mínimo 8 caracteres, con letras y números.'),
    confirmPassword: z.string().min(1, 'Confirma la nueva contraseña.'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ['confirmPassword'], message: 'Las contraseñas no coinciden.' })

/** Destino del enlace del correo: /restablecer?token=… */
export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [done, setDone] = useState(false)
  const [invalid, setInvalid] = useState(!token)
  const [serverError, setServerError] = useState(null)
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(resetSchema), defaultValues: { newPassword: '', confirmPassword: '' } })
  const newPassword = useWatch({ control, name: 'newPassword' })

  const onSubmit = async ({ newPassword: pwd }) => {
    setServerError(null)
    try {
      await authApi.resetPassword({ token, newPassword: pwd })
      setDone(true)
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'RESET_TOKEN_INVALID') setInvalid(true)
      else setServerError(e.message)
    }
  }

  if (invalid) {
    return (
      <GuestFrame>
        <Done
          icon={<KeyRound size={26} />}
          title="El enlace ya no sirve"
          action={
            <Link to="/recuperar" className={styles.login__link}>
              Solicitar un enlace nuevo <ArrowRight size={15} />
            </Link>
          }
        >
          Los enlaces de recuperación vencen a los 60 minutos y solo se pueden usar una vez. Si pediste varios, solo sirve el último.
        </Done>
      </GuestFrame>
    )
  }

  return (
    <GuestFrame>
      {done ? (
        <Done
          icon={<ShieldCheck size={26} />}
          title="Contraseña actualizada"
          action={
            <Link to="/login" className={styles.login__link}>
              Iniciar sesión <ArrowRight size={15} />
            </Link>
          }
        >
          Cerramos las sesiones que tenías abiertas en otros equipos. Ingresa con tu nueva contraseña.
        </Done>
      ) : (
        <>
          <header className={styles.login__header}>
            <h2>Crea una nueva contraseña</h2>
            <p>Úsala desde ahora para ingresar a NexMarket.</p>
          </header>
          <ServerAlert message={serverError} />
          <form className={styles.login__form} onSubmit={handleSubmit(onSubmit)} noValidate>
            <Input label="Nueva contraseña" type="password" autoComplete="new-password" autoFocus size="lg" iconLeft={<Lock size={18} />} error={errors.newPassword?.message} {...register('newPassword')} />
            <PasswordStrength value={newPassword} />
            <Input label="Confirmar contraseña" type="password" autoComplete="new-password" size="lg" iconLeft={<Lock size={18} />} error={errors.confirmPassword?.message} {...register('confirmPassword')} />
            <Button type="submit" size="lg" block loading={isSubmitting} iconRight={<ArrowRight />}>
              Guardar contraseña
            </Button>
          </form>
        </>
      )}
    </GuestFrame>
  )
}
