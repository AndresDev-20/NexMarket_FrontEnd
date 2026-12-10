import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, Building2, Receipt, Store, UserCog } from 'lucide-react'
import { Button, Input, Select, StudioDialog, StudioPreview, StudioSection, StudioSpacer, Switch } from '../../../design-system'
import { avatarStyle } from '../../access/visuals'
import { nitCheckDigit } from '../../suppliers/labels'
import { applyServerErrors } from '../../../lib/mutations'
import { usePlans, useCreateCompany } from '../api/platform.api'
import styles from '../pages/CompaniesPage.module.css'

const schema = z.object({
  legalName: z.string().trim().min(1, 'La razón social es obligatoria.').max(200),
  tradeName: z.string().trim().max(200).optional(),
  idType: z.enum(['NIT', 'CC', 'CE', 'PP']),
  idNumber: z.string().trim().regex(/^\d{5,15}$/, 'Solo dígitos, sin dígito de verificación.'),
  vatResponsible: z.enum(['yes', 'no'], { message: 'Indica si es responsable de IVA (lo define su contador).' }),
  pricesIncludeTax: z.boolean(),
  planCode: z.string().min(1, 'Selecciona el plan.'),
  email: z.string().trim().email('Correo inválido.').optional().or(z.literal('')),
  branchCode: z.string().trim().min(1, 'Obligatorio.').max(10).regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números o guion.'),
  branchName: z.string().trim().min(1, 'Obligatorio.').max(100),
  adminUsername: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,50}$/, 'De 3 a 50 caracteres: letras, números, punto o guion.'),
  adminFullName: z.string().trim().max(150).optional(),
  adminEmail: z.string().trim().email('Correo inválido.').optional().or(z.literal('')),
})

// Los errores del API llegan con rutas como "branch.code": se llevan a los campos planos del formulario
const FIELD_MAP = { 'branch.code': 'branchCode', 'branch.name': 'branchName', 'admin.username': 'adminUsername', 'admin.email': 'adminEmail' }

const STEPS = [
  { key: 'empresa', label: 'Empresa', hint: 'Razón social y documento', icon: Building2, title: 'Datos de la empresa', text: 'El dígito de verificación del NIT se calcula solo.', fields: ['legalName', 'tradeName', 'idType', 'idNumber'] },
  { key: 'plan', label: 'Impuestos y plan', hint: 'IVA, plan, correo', icon: Receipt, title: 'Impuestos y plan', text: 'Lo de IVA lo define su contador; el plan fija los límites de sucursales, cajas y usuarios.', fields: ['vatResponsible', 'pricesIncludeTax', 'planCode', 'email'] },
  { key: 'acceso', label: 'Sucursal y administrador', hint: 'Quién la administra', icon: UserCog, title: 'Sucursal principal y administrador', text: 'Se crea lista para operar: impuestos, medios de pago, denominaciones y numeración.', fields: ['branchCode', 'branchName', 'adminUsername', 'adminFullName', 'adminEmail'] },
]

function Group({ icon, title, children }) {
  return (
    <StudioSection icon={icon} title={title}>
      {children}
    </StudioSection>
  )
}

/** Alta de empresa (consola Nexoon) en ventana central, por pasos. */
export function CreateCompanyStudio({ open, onOpenChange, onCreated }) {
  const plans = usePlans()
  const create = useCreateCompany()
  const [step, setStep] = useState('empresa')
  const [dir, setDir] = useState(1)
  const { register, handleSubmit, control, setError, reset, trigger, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { idType: 'NIT', pricesIncludeTax: true, planCode: 'standard', branchCode: 'PRIN', branchName: 'Principal', vatResponsible: undefined },
  })
  const [legalName, tradeName, idType, idNumber, planCode, branchName, adminUsername] = useWatch({ control, name: ['legalName', 'tradeName', 'idType', 'idNumber', 'planCode', 'branchName', 'adminUsername'] })
  const index = STEPS.findIndex((x) => x.key === step)
  const meta = STEPS[index]
  const last = index === STEPS.length - 1
  const plan = plans.data?.find((p) => p.code === planCode)
  const display = tradeName || legalName || ''
  const dv = idType === 'NIT' ? nitCheckDigit(idNumber ?? '') : null

  const go = async (to) => {
    const target = STEPS.findIndex((x) => x.key === to)
    if (target < 0 || target === index) return
    if (target > index && !(await trigger(meta.fields))) return
    setDir(target > index ? 1 : -1)
    setStep(to)
  }
  const close = (o) => {
    if (!o) {
      reset()
      setStep('empresa')
    }
    onOpenChange(o)
  }

  const onSubmit = async (v) => {
    try {
      const result = await create.mutateAsync({
        legalName: v.legalName,
        tradeName: v.tradeName || undefined,
        idType: v.idType,
        idNumber: v.idNumber,
        vatResponsible: v.vatResponsible === 'yes',
        pricesIncludeTax: v.pricesIncludeTax,
        planCode: v.planCode,
        email: v.email || undefined,
        branch: { code: v.branchCode, name: v.branchName },
        admin: { username: v.adminUsername, fullName: v.adminFullName || undefined, email: v.adminEmail || undefined },
      })
      close(false)
      onCreated(result)
    } catch (err) {
      applyServerErrors(err, (field, e) => {
        const f = FIELD_MAP[field] ?? field
        setError(f, e)
        const k = STEPS.find((x) => x.fields.includes(f))?.key
        if (k) setStep(k)
      })
    }
  }
  const submit = handleSubmit(onSubmit, (errs) => {
    const k = STEPS.find((x) => x.fields.some((f) => errs[f]))?.key
    if (k) setStep(k)
  })

  const content = {
    empresa: (
      <div className={styles.form}>
        <Input label="Razón social" required autoFocus error={errors.legalName?.message} {...register('legalName')} />
        <Input label="Nombre comercial" error={errors.tradeName?.message} {...register('tradeName')} />
        <div className={styles.row}>
          <Controller
            name="idType"
            control={control}
            render={({ field }) => (
              <Select
                label="Tipo de documento"
                options={[
                  { value: 'NIT', label: 'NIT' },
                  { value: 'CC', label: 'Cédula de ciudadanía' },
                  { value: 'CE', label: 'Cédula de extranjería' },
                  { value: 'PP', label: 'Pasaporte' },
                ]}
                value={field.value}
                onValueChange={field.onChange}
              />
            )}
          />
          <Input label="Número" required inputMode="numeric" hint="El dígito de verificación se calcula solo." error={errors.idNumber?.message} {...register('idNumber')} />
        </div>
      </div>
    ),
    plan: (
      <div className={styles.form}>
        <Controller
          name="vatResponsible"
          control={control}
          render={({ field }) => (
            <Select
              label="¿Es responsable de IVA?"
              required
              placeholder="Selecciona según su contador"
              options={[
                { value: 'yes', label: 'Sí, responsable de IVA', description: 'El IVA de compras será descontable' },
                { value: 'no', label: 'No responsable', description: 'El IVA de compras se suma al costo' },
              ]}
              value={field.value}
              onValueChange={field.onChange}
              error={errors.vatResponsible?.message}
            />
          )}
        />
        <Controller name="pricesIncludeTax" control={control} render={({ field }) => <Switch label="Precios de venta con IVA incluido" checked={field.value} onCheckedChange={field.onChange} />} />
        <div className={styles.row}>
          <Controller
            name="planCode"
            control={control}
            render={({ field }) => (
              <Select
                label="Plan"
                options={(plans.data ?? []).map((p) => ({ value: p.code, label: p.name, description: `${p.limits.branches} sucursales · ${p.limits.registers} cajas · ${p.limits.users} usuarios` }))}
                value={field.value}
                onValueChange={field.onChange}
                error={errors.planCode?.message}
              />
            )}
          />
          <Input label="Correo de la empresa" type="email" error={errors.email?.message} {...register('email')} />
        </div>
      </div>
    ),
    acceso: (
      <div className={styles.form}>
        <Group icon={<Store size={16} />} title="Sucursal principal">
          <div className={styles.row}>
            <Input label="Código" required error={errors.branchCode?.message} {...register('branchCode')} />
            <Input label="Nombre" required error={errors.branchName?.message} {...register('branchName')} />
          </div>
        </Group>
        <Group icon={<UserCog size={16} />} title="Administrador">
          <Input label="Usuario" required hint="Si ya existe, solo recibe acceso a esta empresa." error={errors.adminUsername?.message} {...register('adminUsername')} />
          <div className={styles.row}>
            <Input label="Nombre completo" error={errors.adminFullName?.message} {...register('adminFullName')} />
            <Input label="Correo" type="email" error={errors.adminEmail?.message} {...register('adminEmail')} />
          </div>
        </Group>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={close}
      kicker="Nueva empresa"
      kickerIcon={<Building2 size={16} />}
      preview={
        <StudioPreview
          media={(display || 'NE').slice(0, 2).toUpperCase()}
          mediaStyle={{ ...avatarStyle(display || 'empresa'), fontFamily: 'var(--nx-font-display)', fontWeight: 700, fontSize: 24 }}
          title={display}
          placeholder="Nueva empresa"
          subtitle={idNumber ? `${idType} ${idNumber}${dv ? `-${dv}` : ''}` : 'Sin documento aún'}
          highlight={{ label: 'Plan', value: plan?.name ?? '—', badge: plan ? `${plan.limits.branches} sucursales · ${plan.limits.users} usuarios` : null, tone: 'info' }}
          chips={[
            ...(branchName ? [{ key: 'branch', icon: <Store size={12} />, label: branchName }] : []),
            ...(adminUsername ? [{ key: 'admin', accent: true, icon: <UserCog size={12} />, label: `@${adminUsername}` }] : []),
          ]}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      errors={new Set(STEPS.filter((x) => x.fields.some((f) => errors[f])).map((x) => x.key))}
      direction={dir}
      title={meta.title}
      description={meta.text}
      asideNote="El alta queda registrada en la auditoría de la plataforma."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || create.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {last ? (
            <Button onClick={submit} loading={create.isPending} iconLeft={<Building2 />}>
              Crear empresa
            </Button>
          ) : (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
              Siguiente
            </Button>
          )}
        </>
      }
    >
      {content[step]}
    </StudioDialog>
  )
}
