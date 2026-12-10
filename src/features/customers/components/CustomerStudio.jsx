import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Eye, EyeOff, FileText, IdCard, Lock, MapPin, Pencil, Phone, Plus, RotateCcw, Trash2, UserRound, Wallet } from 'lucide-react'
import { Button, ConfirmDialog, Input, MoneyInput, StudioDialog, StudioPreview, StudioSpacer, Switch, Tooltip } from '../../../design-system'
import { DURATION, EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { applyServerErrors } from '../../../lib/mutations'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { avatarStyle } from '../../access/visuals'
import { useCustomer, useSaveCustomer } from '../api/customers.api'
import { ID_TYPES, creditText, docText, nitCheckDigit } from '../labels'
import { CustomerView } from './CustomerView'
import styles from '../../suppliers/components/SupplierForm.module.css'
import own from './customers.module.css'
import { HistoryButton } from '../../audit/components/HistoryButton'

const opt = (max) => z.string().trim().max(max).optional().or(z.literal(''))
const schema = z
  .object({
    personType: z.enum(['natural', 'legal']),
    idType: z.enum(['CC', 'NIT', 'CE', 'TI', 'PP', 'NONE']),
    idNumber: z.string().trim(),
    firstName: opt(100),
    lastName: opt(100),
    legalName: opt(200),
    email: z.union([z.literal(''), z.string().trim().email('Correo inválido.')]),
    phone: opt(30),
    mobile: opt(30),
    address: opt(200),
    cityName: opt(80),
    cityCode: z.union([z.literal(''), z.string().regex(/^\d{5}$/, 'Código DANE de 5 dígitos.')]),
    taxRegime: opt(30),
    creditLimit: z.string(),
    creditDays: z.string(),
    notes: opt(2000),
    active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const n = v.idNumber.replace(/[.\s]/g, '')
    if (v.idType === 'NIT' && !/^\d{5,15}$/.test(n)) ctx.addIssue({ code: 'custom', path: ['idNumber'], message: 'El NIT lleva solo dígitos, sin el dígito de verificación.' })
    if (!['NIT', 'NONE'].includes(v.idType) && !/^[A-Za-z0-9-]{3,20}$/.test(n)) ctx.addIssue({ code: 'custom', path: ['idNumber'], message: 'Escribe el número de documento.' })
    if (v.personType === 'legal' && !v.legalName) ctx.addIssue({ code: 'custom', path: ['legalName'], message: 'Escribe la razón social.' })
    if (v.personType === 'natural' && !v.firstName) ctx.addIssue({ code: 'custom', path: ['firstName'], message: 'Escribe el nombre del cliente.' })
    if (Number(v.creditLimit) > 0 && !(Number(v.creditDays) > 0 && Number(v.creditDays) <= 365)) ctx.addIssue({ code: 'custom', path: ['creditDays'], message: 'Entre 1 y 365 días.' })
  })

const toForm = (c) => ({
  personType: c?.personType ?? 'natural',
  idType: c?.idType ?? 'CC',
  idNumber: c?.idNumber ?? '',
  firstName: c?.firstName ?? '',
  lastName: c?.lastName ?? '',
  legalName: c?.legalName ?? '',
  email: c?.email ?? '',
  phone: c?.phone ?? '',
  mobile: c?.mobile ?? '',
  address: c?.address ?? '',
  cityName: c?.cityName ?? '',
  cityCode: c?.cityCode ?? '',
  taxRegime: c?.taxRegime ?? '',
  creditLimit: c ? String(Number(c.creditLimit)) : '0',
  creditDays: c && c.creditDays ? String(c.creditDays) : '30',
  notes: c?.notes ?? '',
  active: (c?.status ?? 'active') === 'active',
})

function Segmented({ options, value, onChange, layoutId, label }) {
  return (
    <div className={styles.segmented} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={cn(styles.segmented__item, value === o.value && styles['segmented__item--on'])} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={layoutId} className={styles.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Cliente en ventana central: uno existente abre primero su ficha (ver); crear es por pasos. */
// layer="nested": cuando se abre encima de otra ventana (p. ej. crear cliente desde el cobro de un pedido)
export function CustomerStudio({ open, onOpenChange, uuid, onCreated, layer }) {
  const editing = Boolean(uuid)
  const { can } = useAuth()
  const canManage = can({ permission: 'customers.manage' })
  const canCredit = can({ permission: 'customers.credit_limit' })
  const customer = useCustomer(uuid)
  const { create, update, remove } = useSaveCustomer()
  const [viewing, setViewing] = useState(Boolean(uuid))
  const [confirm, setConfirm] = useState(null)
  const [tab, setTab] = useState('identidad')
  const [dir, setDir] = useState(1)
  const [visited, setVisited] = useState(() => new Set(['identidad']))
  const [fiscalOpen, setFiscalOpen] = useState(false)
  const loading = editing && !customer.data
  const values = useMemo(() => (loading ? undefined : toForm(editing ? customer.data : null)), [loading, editing, customer.data])

  const { register, control, handleSubmit, setError, setValue, trigger, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema), values })
  const [personType, idType, idNumber, firstName, lastName, legalName, creditLimit, creditDays, mobile, cityName] = useWatch({ control, name: ['personType', 'idType', 'idNumber', 'firstName', 'lastName', 'legalName', 'creditLimit', 'creditDays', 'mobile', 'cityName'] })
  const dv = idType === 'NIT' ? nitCheckDigit(idNumber) : null
  const display = (personType === 'legal' ? legalName : [firstName, lastName].filter(Boolean).join(' ')) || ''
  const hasCredit = Number(creditLimit) > 0

  const onSubmit = async (v) => {
    const body = {
      personType: v.personType,
      idType: v.idType,
      ...(v.idType !== 'NONE' && { idNumber: v.idNumber.replace(/[.\s]/g, '') }),
      firstName: v.personType === 'natural' ? v.firstName : null,
      lastName: v.personType === 'natural' ? v.lastName || null : null,
      legalName: v.personType === 'legal' ? v.legalName : null,
      email: v.email || null,
      phone: v.phone || null,
      mobile: v.mobile || null,
      address: v.address || null,
      cityName: v.cityName || null,
      cityCode: v.cityCode || null,
      taxRegime: v.taxRegime || null,
      notes: v.notes || null,
      // El cupo solo viaja si quien guarda puede cambiarlo (BR-CLI-003)
      ...(canCredit && { creditLimit: String(Number(v.creditLimit) || 0), creditDays: Number(v.creditLimit) > 0 ? Number(v.creditDays) : 0 }),
    }
    try {
      if (editing) {
        await update.mutateAsync({ uuid, version: customer.data.version, ...body, status: v.active ? 'active' : 'inactive' })
        setDir(-1)
        setViewing(true)
      } else {
        const c = await create.mutateAsync(body)
        onOpenChange(false)
        onCreated?.(c)
      }
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'CHECK_DIGIT_INVALID') setError('idNumber', { message: e.message })
      applyServerErrors(err, (field, m) => {
        setError(field, m)
        setTab(['mobile', 'phone', 'email', 'address', 'cityName'].includes(field) ? 'contacto' : ['creditLimit', 'creditDays', 'taxRegime', 'cityCode', 'notes'].includes(field) ? 'credito' : 'identidad')
      })
    }
  }

  const identidad = (
    <div className={styles.section}>
      <div className={styles.block}>
        <span className={styles.label}>¿Es una persona o una empresa?</span>
        <Controller
          name="personType"
          control={control}
          render={({ field }) => (
            <Segmented
              options={[
                { value: 'natural', label: 'Persona' },
                { value: 'legal', label: 'Empresa' },
              ]}
              value={field.value}
              onChange={(val) => {
                field.onChange(val)
                if (val === 'legal' && idType === 'CC') setValue('idType', 'NIT')
              }}
              layoutId="customer-person"
              label="Tipo de cliente"
            />
          )}
        />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {personType === 'legal' ? (
          <motion.div key="legal" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: DURATION.fast }}>
            <Input label="Razón social" required placeholder="Colegio San José S.A.S." error={errors.legalName?.message} {...register('legalName')} />
          </motion.div>
        ) : (
          <motion.div key="natural" className={styles.grid2} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: DURATION.fast }}>
            <Input label="Nombres" required placeholder="Ana María" error={errors.firstName?.message} {...register('firstName')} />
            <Input label="Apellidos" placeholder="Gómez" {...register('lastName')} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className={styles.block}>
        <span className={styles.label}>Documento</span>
        <Controller name="idType" control={control} render={({ field }) => <Segmented options={ID_TYPES} value={field.value} onChange={field.onChange} layoutId="customer-idtype" label="Tipo de documento" />} />
        <AnimatePresence initial={false}>
          {idType !== 'NONE' ? (
            <motion.div key="doc" className={styles.docRow} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: DURATION.base, ease: EASE }}>
              <Input label={idType === 'NIT' ? 'NIT (sin dígito de verificación)' : 'Número'} inputMode={['NIT', 'CC', 'TI'].includes(idType) ? 'numeric' : 'text'} placeholder={idType === 'NIT' ? '900123456' : '1020304050'} error={errors.idNumber?.message} {...register('idNumber')} />
              {idType === 'NIT' && (
                <div className={styles.dv} aria-live="polite">
                  <small>DV</small>
                  <motion.strong key={dv ?? 'x'} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
                    {dv ?? '—'}
                  </motion.strong>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.p key="none" className={styles.hint} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              Cliente de mostrador: basta con el nombre y el celular. Para venderle a crédito sí se pedirá el documento.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )

  const contacto = (
    <div className={styles.section}>
      <div className={styles.grid3}>
        <Input label="Celular / WhatsApp" inputMode="tel" placeholder="300 123 4567" {...register('mobile')} />
        <Input label="Teléfono fijo" inputMode="tel" placeholder="604 555 1234" {...register('phone')} />
        <Input label="Correo" type="email" placeholder="cliente@correo.com" error={errors.email?.message} {...register('email')} />
      </div>
      <div className={styles.grid2}>
        <Input label="Dirección" placeholder="Cra 50 # 30-20" {...register('address')} />
        <Input label="Ciudad" placeholder="Medellín" {...register('cityName')} />
      </div>
    </div>
  )

  const credito = (
    <div className={styles.section}>
      <div className={cn(own.credit, hasCredit && own['credit--on'])}>
        <div className={own.credit__head}>
          <Wallet size={18} />
          <div>
            <strong>Crédito</strong>
            <small>{canCredit ? 'Cupo $0 = solo paga de contado. Con cupo podrá comprar fiado hasta ese monto.' : 'Solo quien tiene permiso de crédito puede asignar o cambiar el cupo.'}</small>
          </div>
          {!canCredit && <Lock size={15} className={own.credit__lock} aria-label="Sin permiso para cambiar el cupo" />}
        </div>
        <div className={own.credit__fields}>
          <Controller name="creditLimit" control={control} render={({ field }) => <MoneyInput label="Cupo de crédito" value={field.value} onValueChange={field.onChange} disabled={!canCredit} />} />
          <AnimatePresence>
            {hasCredit && (
              <motion.div className={styles.days} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}>
                <Input aria-label="Días de plazo" inputMode="numeric" className={styles.days__input} error={errors.creditDays?.message} disabled={!canCredit} {...register('creditDays')} />
                <span>días</span>
                {canCredit && (
                  <div className={styles.quickDays}>
                    {[8, 15, 30, 45, 60].map((d) => (
                      <button key={d} type="button" onClick={() => setValue('creditDays', String(d), { shouldDirty: true })}>
                        {d}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <button type="button" className={styles.fiscalToggle} onClick={() => setFiscalOpen((o) => !o)} aria-expanded={fiscalOpen}>
        <FileText size={15} /> Datos fiscales (opcional, para la facturación electrónica futura)
        <motion.span animate={{ rotate: fiscalOpen ? 180 : 0 }}>
          <ChevronDown size={15} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {fiscalOpen && (
          <motion.div className={styles.grid2} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
            <Input label="Régimen" placeholder="No responsable de IVA" {...register('taxRegime')} />
            <Input label="Código DANE del municipio" inputMode="numeric" placeholder="05001" error={errors.cityCode?.message} {...register('cityCode')} />
          </motion.div>
        )}
      </AnimatePresence>
      <Input label="Notas" placeholder="Gustos, fechas especiales, recomendaciones…" {...register('notes')} />
      {editing && <Controller name="active" control={control} render={({ field }) => <Switch label="Cliente activo" description="Un cliente inactivo no aparece al vender; su historial se conserva." checked={field.value} onCheckedChange={field.onChange} />} />}
    </div>
  )

  const SECTIONS = {
    identidad: { label: 'Identidad', hint: 'Nombre y documento', icon: IdCard, title: '¿Quién es el cliente?', text: 'Persona o empresa. El documento es opcional para clientes de mostrador.', fields: ['personType', 'idType', 'idNumber', 'firstName', 'lastName', 'legalName'], content: identidad },
    contacto: { label: 'Contacto', hint: 'Celular y dirección', icon: Phone, title: 'Cómo contactarlo', text: 'Con el celular podrás llamarlo o escribirle por WhatsApp desde la lista.', fields: ['mobile', 'phone', 'email', 'address', 'cityName'], content: contacto },
    credito: { label: 'Crédito', hint: 'Cupo y plazo', icon: Wallet, title: 'Crédito y datos fiscales', text: 'Por defecto no tiene crédito. Los datos fiscales son opcionales.', fields: ['creditLimit', 'creditDays', 'taxRegime', 'cityCode', 'notes'], content: credito },
  }
  const flow = ['identidad', 'contacto', 'credito']
  const index = flow.indexOf(tab)
  const meta = SECTIONS[tab]
  const last = index === flow.length - 1
  const pending = create.isPending || update.isPending
  const errorSet = new Set(flow.filter((k) => SECTIONS[k].fields.some((f) => errors[f])))

  const go = async (to) => {
    const target = flow.indexOf(to)
    if (target === index || target < 0) return
    if (!editing && target > index && !(await trigger(SECTIONS[tab].fields))) return
    setDir(target > index ? 1 : -1)
    setTab(to)
    setVisited((v) => new Set(v).add(to))
  }
  const submit = handleSubmit(onSubmit, (errs) => {
    const key = flow.find((k) => SECTIONS[k].fields.some((f) => errs[f]))
    if (key) setTab(key)
  })

  const initials = (display || 'NC').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  const preview = (
    <StudioPreview
      media={initials}
      mediaStyle={{ ...avatarStyle(display || 'Nuevo cliente'), fontFamily: 'var(--nx-font-display)', fontWeight: 700, fontSize: 24 }}
      title={display}
      placeholder="Nuevo cliente"
      subtitle={idType === 'NONE' ? 'Sin documento · cliente de mostrador' : `${idType} ${idNumber || '—'}${dv ? `-${dv}` : ''}`}
      highlight={{ label: 'Crédito', value: hasCredit ? formatMoney(creditLimit) : 'Solo contado', badge: hasCredit ? `${creditDays || '?'} días de plazo` : null, tone: hasCredit ? 'low' : 'ok' }}
      chips={[
        { key: 'type', icon: <UserRound size={12} />, label: personType === 'legal' ? 'Empresa' : 'Persona' },
        ...(mobile ? [{ key: 'mobile', icon: <Phone size={12} />, label: mobile }] : []),
        ...(cityName ? [{ key: 'city', icon: <MapPin size={12} />, label: cityName }] : []),
      ]}
    />
  )

  const footer = !canManage ? (
    <Button variant="secondary" onClick={() => onOpenChange(false)}>
      Cerrar
    </Button>
  ) : editing ? (
    <>
      <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => { reset(toForm(customer.data)); setDir(-1); setViewing(true) }} disabled={pending}>
        Volver a la ficha
      </Button>
      <StudioSpacer />
      <Button onClick={submit} loading={pending} iconLeft={<Check />} disabled={loading}>
        Guardar cambios
      </Button>
    </>
  ) : (
    <>
      <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(flow[index - 1])} disabled={index === 0 || pending}>
        Atrás
      </Button>
      <StudioSpacer />
      {!last && (
        <Button variant="secondary" onClick={submit} loading={pending}>
          Crear ya
        </Button>
      )}
      {last ? (
        <Button onClick={submit} loading={pending} iconLeft={<Plus />}>
          Crear cliente
        </Button>
      ) : (
        <Button onClick={() => go(flow[index + 1])} iconRight={<ArrowRight />}>
          Siguiente
        </Button>
      )}
    </>
  )

  // ---------------------------------------------------------------- modo ver
  const c = customer.data
  const startEdit = () => {
    reset(toForm(c))
    setDir(1)
    setTab('identidad')
    setViewing(false)
  }
  const run = async (fn, after) => {
    try {
      await fn()
      after?.()
    } catch {
      // el aviso de error ya lo muestra la mutación
    } finally {
      setConfirm(null)
    }
  }
  if (editing && viewing) {
    const fixed = c?.isDefault
    return (
      <>
        <StudioDialog
          layer={layer}
          open={open}
          onOpenChange={onOpenChange}
          kicker="Ficha del cliente"
          kickerIcon={<Eye size={16} />}
          preview={c && <StudioPreview media={(c.displayName || 'CF').split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()} mediaStyle={{ ...avatarStyle(c.displayName), fontFamily: 'var(--nx-font-display)', fontWeight: 700, fontSize: 24 }} title={c.displayName} subtitle={docText(c)} highlight={{ label: 'Crédito', value: Number(c.creditLimit) > 0 ? formatMoney(c.creditLimit) : 'Solo contado', badge: Number(c.creditLimit) > 0 ? `${c.creditDays} días` : null, tone: Number(c.creditLimit) > 0 ? 'low' : 'ok' }} />}
          step="ver"
          direction={dir}
          eyebrow={c ? docText(c) : null}
          title={c?.displayName ?? 'Cliente'}
          description={c ? creditText(c) : null}
          loading={!c}
          asideNote={fixed ? 'El «Consumidor final» es fijo: se usa en las ventas a clientes que no dan sus datos.' : undefined}
          footer={
            canManage && !fixed ? (
              <>
                <Tooltip content={c?.status === 'active' ? 'Primero inhabilítalo: solo se eliminan clientes inactivos.' : 'Eliminar definitivamente'}>
                  <span>
                    <Button variant="ghost" className={styles.dangerBtn} iconLeft={<Trash2 />} disabled={!c || c.status === 'active'} onClick={() => setConfirm('delete')}>
                      Eliminar
                    </Button>
                  </span>
                </Tooltip>
                <Button variant="secondary" iconLeft={c?.status === 'active' ? <EyeOff /> : <RotateCcw />} disabled={!c} onClick={() => setConfirm('status')}>
                  {c?.status === 'active' ? 'Inhabilitar' : 'Activar'}
                </Button>
                <HistoryButton entityType="customer" entityId={c?.uuid} label={c?.name} onBeforeNavigate={() => onOpenChange(false)} />
                <StudioSpacer />
                <Button iconLeft={<Pencil />} onClick={startEdit} disabled={!c}>
                  Editar
                </Button>
              </>
            ) : (
              <>
                <HistoryButton entityType="customer" entityId={c?.uuid} label={c?.name} onBeforeNavigate={() => onOpenChange(false)} />
                <StudioSpacer />
                <Button variant="secondary" onClick={() => onOpenChange(false)}>
                  Cerrar
                </Button>
              </>
            )
          }
        >
          {c && <CustomerView customer={c} />}
        </StudioDialog>
        <ConfirmDialog
          open={confirm === 'status'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={c?.status === 'active' ? `¿Inhabilitar a «${c?.displayName}»?` : `¿Activar a «${c?.displayName}»?`}
          description={c?.status === 'active' ? 'No aparecerá al vender. Sus datos e historial se conservan; puedes activarlo cuando quieras.' : 'Volverá a aparecer al vender.'}
          confirmLabel={c?.status === 'active' ? 'Inhabilitar' : 'Activar'}
          tone={c?.status === 'active' ? 'danger' : 'primary'}
          loading={update.isPending}
          onConfirm={() => run(() => update.mutateAsync({ uuid, version: c.version, status: c.status === 'active' ? 'inactive' : 'active' }))}
        />
        <ConfirmDialog
          open={confirm === 'delete'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={`¿Eliminar a «${c?.displayName}»?`}
          description="Se borra definitivamente. Si ya tiene compras no se podrá: quedará inactivo para conservar su historial."
          confirmLabel="Eliminar definitivamente"
          tone="danger"
          loading={remove.isPending}
          onConfirm={() => run(() => remove.mutateAsync({ uuid }), () => onOpenChange(false))}
        />
      </>
    )
  }

  return (
    <StudioDialog
      layer={layer}
      open={open}
      onOpenChange={onOpenChange}
      kicker={editing ? 'Editar cliente' : 'Nuevo cliente'}
      kickerIcon={<UserRound size={16} />}
      preview={preview}
      steps={flow.map((k) => ({ key: k, label: SECTIONS[k].label, hint: SECTIONS[k].hint, icon: SECTIONS[k].icon }))}
      step={tab}
      onStepChange={go}
      wizard={!editing}
      done={new Set(flow.filter((k, i) => visited.has(k) && i < index))}
      errors={errorSet}
      direction={dir}
      title={editing ? customer.data?.displayName ?? 'Cliente' : meta.title}
      description={editing ? meta.title : meta.text}
      loading={loading}
      footer={footer}
    >
      {meta.content}
    </StudioDialog>
  )
}
