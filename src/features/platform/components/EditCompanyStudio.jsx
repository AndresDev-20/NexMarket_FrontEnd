import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Building2, Contact, Pencil, Receipt } from 'lucide-react'
import { Button, Input, Select, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { avatarStyle } from '../../access/visuals'
import { nitCheckDigit } from '../../suppliers/labels'
import { useUpdatePlatformCompany } from '../api/platform.api'
import styles from '../pages/CompaniesPage.module.css'

const optional = (max) => z.string().trim().max(max, `Máximo ${max} caracteres.`).optional()
const schema = z.object({
  legalName: z.string().trim().min(1, 'La razón social es obligatoria.').max(200),
  tradeName: optional(200),
  idType: z.enum(['NIT', 'CC', 'CE', 'PP']),
  idNumber: z.string().trim().regex(/^\d{5,15}$/, 'Solo dígitos, sin dígito de verificación.'),
  taxRegime: optional(30),
  address: optional(200),
  cityCode: z.string().trim().regex(/^(\d{5})?$/, 'Código DANE de 5 dígitos (ej. 05001).').optional(),
  phone: optional(30),
  email: z.string().trim().email('Correo inválido.').optional().or(z.literal('')),
})

const SECTIONS = [
  { key: 'identificacion', label: 'Identificación', hint: 'Razón social y documento', icon: Receipt, title: 'Identificación', text: 'El dígito de verificación del NIT se recalcula solo. Los comprobantes ya emitidos conservan los datos con que salieron.', fields: ['legalName', 'tradeName', 'idType', 'idNumber', 'taxRegime'] },
  { key: 'contacto', label: 'Contacto', hint: 'Dirección, teléfono, correo', icon: Contact, title: 'Contacto', text: 'Salen en los comprobantes nuevos y en los documentos de la empresa.', fields: ['address', 'cityCode', 'phone', 'email'] },
]

const valuesOf = (c) => ({
  legalName: c?.legalName ?? '',
  tradeName: c?.tradeName ?? '',
  idType: c?.idType ?? 'NIT',
  idNumber: c?.idNumber ?? '',
  taxRegime: c?.taxRegime ?? '',
  address: c?.address ?? '',
  cityCode: c?.cityCode ?? '',
  phone: c?.phone ?? '',
  email: c?.email ?? '',
})
const orNull = (v) => (v === '' || v === undefined ? null : v)

/** Editar los datos de una empresa (solo superadmin de Nexoon). Ventana central con dos secciones libres. Se monta con key por empresa. */
export function EditCompanyStudio({ company, onOpenChange }) {
  const update = useUpdatePlatformCompany()
  const [section, setSection] = useState('identificacion')
  const { register, handleSubmit, control, setError, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: valuesOf(company) })
  const [legalName, tradeName, idType, idNumber, phone, email] = useWatch({ control, name: ['legalName', 'tradeName', 'idType', 'idNumber', 'phone', 'email'] })
  const display = tradeName || legalName || ''
  const dv = idType === 'NIT' && /^\d{5,15}$/.test(idNumber ?? '') ? nitCheckDigit(idNumber) : null
  const meta = SECTIONS.find((x) => x.key === section)

  const onSubmit = async (v) => {
    try {
      await update.mutateAsync({
        uuid: company.uuid,
        version: company.version,
        legalName: v.legalName,
        tradeName: orNull(v.tradeName),
        idType: v.idType,
        idNumber: v.idNumber,
        taxRegime: orNull(v.taxRegime),
        address: orNull(v.address),
        cityCode: orNull(v.cityCode),
        phone: orNull(v.phone),
        email: orNull(v.email),
      })
      onOpenChange(false)
    } catch (err) {
      applyServerErrors(err, (field, e) => {
        setError(field, e)
        const k = SECTIONS.find((x) => x.fields.includes(field))?.key
        if (k) setSection(k)
      })
    }
  }
  const submit = handleSubmit(onSubmit, (errs) => {
    const k = SECTIONS.find((x) => x.fields.some((f) => errs[f]))?.key
    if (k) setSection(k)
  })

  const content = {
    identificacion: (
      <div className={styles.form}>
        <Input label="Razón social" required error={errors.legalName?.message} {...register('legalName')} />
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
          <Input label="Número" required inputMode="numeric" hint={dv ? `Dígito de verificación: ${dv}` : 'Sin dígito de verificación.'} error={errors.idNumber?.message} {...register('idNumber')} />
        </div>
        <Input label="Régimen tributario" placeholder="Ej. Régimen simple" error={errors.taxRegime?.message} {...register('taxRegime')} />
      </div>
    ),
    contacto: (
      <div className={styles.form}>
        <Input label="Dirección" error={errors.address?.message} {...register('address')} />
        <div className={styles.row}>
          <Input label="Municipio (código DANE)" placeholder="05001" inputMode="numeric" error={errors.cityCode?.message} {...register('cityCode')} />
          <Input label="Teléfono" inputMode="tel" error={errors.phone?.message} {...register('phone')} />
        </div>
        <Input label="Correo de la empresa" type="email" error={errors.email?.message} {...register('email')} />
      </div>
    ),
  }

  return (
    <StudioDialog
      open={Boolean(company)}
      onOpenChange={onOpenChange}
      kicker="Editar empresa"
      kickerIcon={<Pencil size={16} />}
      preview={
        <StudioPreview
          media={(display || 'EM').slice(0, 2).toUpperCase()}
          mediaStyle={{ ...avatarStyle(display || 'empresa'), fontFamily: 'var(--nx-font-display)', fontWeight: 700, fontSize: 24 }}
          title={display}
          placeholder="Empresa"
          subtitle={idNumber ? `${idType} ${idNumber}${dv ? `-${dv}` : ''}` : 'Sin documento'}
          highlight={{ label: 'Plan', value: company?.subscription?.plan?.name ?? '—', badge: company?.status === 'active' ? 'Activa' : 'Suspendida', tone: company?.status === 'active' ? 'success' : 'danger' }}
          chips={[...(phone ? [{ key: 'phone', label: phone }] : []), ...(email ? [{ key: 'email', accent: true, label: email }] : [])]}
        />
      }
      steps={SECTIONS}
      step={section}
      onStepChange={setSection}
      errors={new Set(SECTIONS.filter((x) => x.fields.some((f) => errors[f])).map((x) => x.key))}
      title={meta.title}
      description={meta.text}
      asideNote="Cada cambio queda en la auditoría con el antes y el después."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={update.isPending}>
            Cancelar
          </Button>
          <StudioSpacer />
          <Button onClick={submit} loading={update.isPending} disabled={!isDirty} iconLeft={<Building2 />}>
            Guardar cambios
          </Button>
        </>
      }
    >
      {content[section]}
    </StudioDialog>
  )
}
