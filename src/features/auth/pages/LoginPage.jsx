import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, CircleAlert, Lock, User } from 'lucide-react'
import { Button, Input, Logo } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDateTime } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../AuthContext'
import { BrandPanel } from '../components/BrandPanel'
import { Garland } from '../../seasons/Garland'
import { unlockAudio } from '../../seasons/player'
import { requestWelcome } from '../../seasons/welcome'
import styles from './LoginPage.module.css'

const schema = z.object({
  username: z.string().trim().min(1, 'Escribe tu usuario o correo.').max(150, 'Máximo 150 caracteres.'),
  password: z.string().min(1, 'Escribe tu contraseña.').max(200, 'Máximo 200 caracteres.'),
})

function messageFor(err) {
  if (err.code === 'ACCOUNT_LOCKED') {
    const until = err.details?.[0]?.lockedUntil
    return until ? `${err.message} Podrás intentar de nuevo después de las ${formatDateTime(until).split(' ').slice(1).join(' ')}.` : err.message
  }
  if (err.code === 'RATE_LIMITED') return 'Hiciste muchos intentos seguidos. Espera unos minutos e intenta de nuevo.'
  return err.message
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState(null)
  const [capsLock, setCapsLock] = useState(false)
  const [shakeKey, setShakeKey] = useState(0)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } })

  const onSubmit = async (values) => {
    setServerError(null)
    unlockAudio() // dentro del clic/Enter de «Ingresar»: así la bienvenida puede sonar
    try {
      const result = await login(values)
      if (!result.user?.mustChangePassword) requestWelcome()
      const to = result.user?.mustChangePassword ? '/cambiar-clave' : (location.state?.from?.pathname ?? '/')
      navigate(to, { replace: true })
    } catch (err) {
      setServerError(messageFor(toApiError(err)))
      setShakeKey((k) => k + 1)
    }
  }

  const detectCaps = (e) => setCapsLock(Boolean(e.getModifierState?.('CapsLock')))

  return (
    <div className={styles.login}>
      <Garland placement="login" />
      <BrandPanel />

      <main className={styles.login__panel}>
        <motion.div
          className={styles.login__card}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
        >
          <div className={styles.login__mobileLogo}>
            <Logo variant="horizontal-light" height={34} />
          </div>

          <header className={styles.login__header}>
            <h2>Bienvenido de nuevo</h2>
            <p>Ingresa a tu cuenta para continuar.</p>
          </header>

          <AnimatePresence>
            {serverError && (
              <motion.div
                key={shakeKey}
                className={styles.login__alert}
                role="alert"
                initial={{ opacity: 0, y: -6, x: 0 }}
                animate={{ opacity: 1, y: 0, x: [0, -8, 8, -5, 5, 0] }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.4 }}
              >
                <CircleAlert size={18} />
                <span>{serverError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form className={styles.login__form} onSubmit={handleSubmit(onSubmit)} noValidate>
            <Input
              label="Usuario o correo"
              autoComplete="username"
              autoFocus
              size="lg"
              iconLeft={<User size={18} />}
              error={errors.username?.message}
              {...register('username')}
            />
            <Input
              label="Contraseña"
              type="password"
              autoComplete="current-password"
              size="lg"
              iconLeft={<Lock size={18} />}
              error={errors.password?.message}
              hint={capsLock ? 'Bloq Mayús está activado.' : undefined}
              onKeyUp={detectCaps}
              onKeyDown={detectCaps}
              {...register('password')}
            />
            <Button type="submit" size="lg" block loading={isSubmitting} iconRight={<ArrowRight />}>
              Ingresar
            </Button>
          </form>

          <p className={styles.login__help}>
            <Link to="/recuperar" className={styles.login__link}>
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        </motion.div>

        <footer className={styles.login__footer}>© {new Date().getFullYear()} Nexoon · NexMarket emite comprobantes internos de venta.</footer>
      </main>
    </div>
  )
}
