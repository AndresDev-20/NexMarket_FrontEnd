import { useMemo, useState } from 'react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Pencil, RotateCcw, Trash2, ChevronDown, FileText, IdCard, MapPin, Package, Phone, Plus, Receipt, Star, Truck, UserPlus, Users, Wallet, X } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, Input, StudioDialog, StudioPreview, StudioSpacer, Switch, Tooltip } from '../../../design-system'
import { SupplierView } from './SupplierView'
import { DURATION, EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { applyServerErrors } from '../../../lib/mutations'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { avatarStyle } from '../../access/visuals'
import { useSaveSupplier, useSupplier } from '../api/suppliers.api'
import { ID_TYPES, nitCheckDigit, termsLabel } from '../labels'
import { LinksPanel } from './LinksPanel'
import styles from './SupplierForm.module.css'

const opt = (max) => z.string().trim().max(max).optional().or(z.literal(''))
const schema = z
  .object({
    idType: z.enum(['NIT', 'CC', 'CE', 'PP', 'NONE']),
    idNumber: z.string().trim(),
    legalName: z.string().trim().min(1, 'Escribe la razón social o el nombre.').max(200),
    tradeName: opt(200),
    email: z.union([z.literal(''), z.string().trim().email('Correo inválido.')]),
    phone: opt(30),
    mobile: opt(30),
    address: opt(200),
    cityName: opt(80),
    cityCode: z.union([z.literal(''), z.string().regex(/^\d{5}$/, 'Código DANE de 5 dígitos.')]),
    taxRegime: opt(30),
    paymentTerms: z.enum(['cash', 'credit']),
    creditDays: z.string(),
    notes: opt(2000),
    active: z.boolean(),
    contacts: z.array(z.object({ uuid: z.string().optional(), name: z.string().trim().min(1, 'Escribe el nombre.').max(120), role: opt(60), phone: opt(30), email: z.union([z.literal(''), z.string().email('Correo inválido.')]), isPrimary: z.boolean() })),
  })
  .superRefine((v, ctx) => {
    const n = v.idNumber.replace(/[.\s]/g, '')
    if (v.idType === 'NIT' && !/^\d{5,15}$/.test(n)) ctx.addIssue({ code: 'custom', path: ['idNumber'], message: 'El NIT lleva solo dígitos, sin el dígito de verificación.' })
    if (!['NIT', 'NONE'].includes(v.idType) && !/^[A-Za-z0-9-]{3,20}$/.test(n)) ctx.addIssue({ code: 'custom', path: ['idNumber'], message: 'Escribe el número de documento.' })
    if (v.paymentTerms === 'credit' && !(Number(v.creditDays) > 0 && Number(v.creditDays) <= 365)) ctx.addIssue({ code: 'custom', path: ['creditDays'], message: 'Entre 1 y 365 días.' })
  })

const toForm = (s) => ({
  idType: s?.idType ?? 'NIT',
  idNumber: s?.idNumber ?? '',
  legalName: s?.legalName ?? '',
  tradeName: s?.tradeName ?? '',
  email: s?.email ?? '',
  phone: s?.phone ?? '',
  mobile: s?.mobile ?? '',
  address: s?.address ?? '',
  cityName: s?.cityName ?? '',
  cityCode: s?.cityCode ?? '',
  taxRegime: s?.taxRegime ?? '',
  paymentTerms: s?.paymentTerms ?? 'cash',
  creditDays: s ? String(s.creditDays || 30) : '30',
  notes: s?.notes ?? '',
  active: (s?.status ?? 'active') === 'active',
  contacts: (s?.contacts ?? []).map((c) => ({ uuid: c.uuid, name: c.name, role: c.role ?? '', phone: c.phone ?? '', email: c.email ?? '', isPrimary: c.isPrimary })),
})

/** Selector segmentado con fondo que se desliza (tipo de documento y condición de pago). */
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

/** Ficha del proveedor en ventana central: al crear, por pasos; al editar, secciones libres. */
export function SupplierStudio({ open, onOpenChange, uuid }) {
  const editing = Boolean(uuid)
  const { can } = useAuth()
  const canManage = can({ permission: 'suppliers.manage' })
  const supplier = useSupplier(uuid)
  const { create, update, remove } = useSaveSupplier()
  // Un proveedor existente abre primero su ficha (modo ver)
  const [viewing, setViewing] = useState(Boolean(uuid))
  const [confirm, setConfirm] = useState(null) // 'status' | 'delete'
  const [tab, setTab] = useState('identidad')
  const [dir, setDir] = useState(1)
  const [visited, setVisited] = useState(() => new Set(['identidad']))
  const [fiscalOpen, setFiscalOpen] = useState(false)
  const loading = editing && !supplier.data
  const values = useMemo(() => (loading ? undefined : toForm(editing ? supplier.data : null)), [loading, editing, supplier.data])

  const { register, control, handleSubmit, setError, setValue, getValues, trigger, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema), values })
  const contacts = useFieldArray({ control, name: 'contacts' })
  const [idType, idNumber, paymentTerms, legalName, tradeName, creditDays, cityName, mobile] = useWatch({ control, name: ['idType', 'idNumber', 'paymentTerms', 'legalName', 'tradeName', 'creditDays', 'cityName', 'mobile'] })
  const dv = idType === 'NIT' ? nitCheckDigit(idNumber) : null
  const display = tradeName || legalName || 'Nuevo proveedor'

  const onSubmit = async (v) => {
    const body = {
      idType: v.idType,
      ...(v.idType !== 'NONE' && { idNumber: v.idNumber.replace(/[.\s]/g, '') }),
      legalName: v.legalName,
      tradeName: v.tradeName || null,
      email: v.email || null,
      phone: v.phone || null,
      mobile: v.mobile || null,
      address: v.address || null,
      cityName: v.cityName || null,
      cityCode: v.cityCode || null,
      taxRegime: v.taxRegime || null,
      paymentTerms: v.paymentTerms,
      creditDays: v.paymentTerms === 'credit' ? Number(v.creditDays) : 0,
      notes: v.notes || null,
      contacts: v.contacts.map((c) => ({ ...(c.uuid && { uuid: c.uuid }), name: c.name, role: c.role || null, phone: c.phone || null, email: c.email || null, isPrimary: c.isPrimary })),
    }
    try {
      if (editing) {
        await update.mutateAsync({ uuid, version: supplier.data.version, ...body, status: v.active ? 'active' : 'inactive' })
        setDir(-1)
        setViewing(true)
      } else {
        await create.mutateAsync(body)
        onOpenChange(false)
      }
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'CHECK_DIGIT_INVALID') setError('idNumber', { message: e.message })
      applyServerErrors(err, (field, m) => {
        setError(field, m)
        setTab(field.startsWith('contacts') ? 'contactos' : ['mobile', 'phone', 'email', 'address', 'cityName'].includes(field) ? 'ubicacion' : ['taxRegime', 'cityCode', 'creditDays', 'notes'].includes(field) ? 'pago' : 'identidad')
      })
    }
  }

  const identidad = (
    <div className={styles.section}>
      <div className={styles.block}>
        <span className={styles.label}>Documento</span>
        <Controller name="idType" control={control} render={({ field }) => <Segmented options={ID_TYPES} value={field.value} onChange={field.onChange} layoutId="supplier-idtype" label="Tipo de documento" />} />
        <AnimatePresence initial={false}>
          {idType !== 'NONE' ? (
            <motion.div key="doc" className={styles.docRow} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: DURATION.base, ease: EASE }}>
              <Input label={idType === 'NIT' ? 'NIT (sin dígito de verificación)' : 'Número'} inputMode={idType === 'NIT' || idType === 'CC' ? 'numeric' : 'text'} placeholder={idType === 'NIT' ? '900123456' : '1020304050'} error={errors.idNumber?.message} {...register('idNumber')} />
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
              Proveedor informal: no tendrá NIT ni cédula registrados. Úsalo solo cuando de verdad no haya documento.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <div className={styles.grid2}>
        <Input label="Razón social o nombre" required placeholder="Distribuidora Escolar S.A.S." error={errors.legalName?.message} {...register('legalName')} />
        <Input label="Nombre comercial" placeholder="Opcional" {...register('tradeName')} />
      </div>
    </div>
  )

  const ubicacion = (
    <div className={styles.section}>
      <div className={styles.grid3}>
        <Input label="Celular / WhatsApp" inputMode="tel" placeholder="300 123 4567" {...register('mobile')} />
        <Input label="Teléfono fijo" inputMode="tel" placeholder="604 555 1234" {...register('phone')} />
        <Input label="Correo" type="email" placeholder="ventas@proveedor.com" error={errors.email?.message} {...register('email')} />
      </div>
      <div className={styles.grid2}>
        <Input label="Dirección" placeholder="Cra 50 # 30-20" {...register('address')} />
        <Input label="Ciudad" placeholder="Medellín" {...register('cityName')} />
      </div>
    </div>
  )

  const pago = (
    <div className={styles.section}>
      <div className={styles.block}>
        <span className={styles.label}>Condiciones de pago</span>
        <div className={styles.termsRow}>
          <Controller
            name="paymentTerms"
            control={control}
            render={({ field }) => (
              <Segmented
                options={[
                  { value: 'cash', label: 'De contado' },
                  { value: 'credit', label: 'A crédito' },
                ]}
                value={field.value}
                onChange={field.onChange}
                layoutId="supplier-terms"
                label="Condición de pago"
              />
            )}
          />
          <AnimatePresence>
            {paymentTerms === 'credit' && (
              <motion.div className={styles.days} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}>
                <Input aria-label="Días de crédito" inputMode="numeric" className={styles.days__input} error={errors.creditDays?.message} {...register('creditDays')} />
                <span>días</span>
                <div className={styles.quickDays}>
                  {[8, 15, 30, 45, 60].map((d) => (
                    <button key={d} type="button" onClick={() => setValue('creditDays', String(d), { shouldDirty: true })}>
                      {d}
                    </button>
                  ))}
                </div>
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
            <Input label="Régimen" placeholder="Responsable de IVA" {...register('taxRegime')} />
            <Input label="Código DANE del municipio" inputMode="numeric" placeholder="05001" error={errors.cityCode?.message} {...register('cityCode')} />
          </motion.div>
        )}
      </AnimatePresence>
      <Input label="Notas" placeholder="Días de visita, horarios de despacho…" {...register('notes')} />
      {editing && <Controller name="active" control={control} render={({ field }) => <Switch label="Proveedor activo" description="Un proveedor inactivo no aparece al hacer compras; su historial se conserva." checked={field.value} onCheckedChange={field.onChange} />} />}
    </div>
  )

  const contactos = (
    <div className={styles.section}>
      <div className={styles.sectionHead}>
        <p>Las personas con quienes hablas: vendedor, cartera, despachos. La estrella marca el contacto principal.</p>
        <Button variant="subtle" size="sm" iconLeft={<UserPlus />} onClick={() => contacts.append({ name: '', role: '', phone: '', email: '', isPrimary: contacts.fields.length === 0 })}>
          Agregar contacto
        </Button>
      </div>
      {contacts.fields.length === 0 ? (
        <EmptyState compact icon={<UserPlus />} title="Sin contactos" description="Agrega al menos uno para llamarlo o escribirle por WhatsApp desde la lista." />
      ) : (
        <ul className={styles.contacts}>
          <AnimatePresence initial={false}>
            {contacts.fields.map((f, i) => (
              <motion.li key={f.id} layout className={styles.contact} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20, transition: { duration: 0.15 } }}>
                <Controller
                  name={`contacts.${i}.isPrimary`}
                  control={control}
                  render={({ field }) => (
                    <Tooltip content={field.value ? 'Contacto principal' : 'Marcar como principal'}>
                      <button type="button" className={cn(styles.star, field.value && styles['star--on'])} aria-label="Contacto principal" aria-pressed={field.value} onClick={() => getValues('contacts').forEach((_, j) => setValue(`contacts.${j}.isPrimary`, j === i, { shouldDirty: true }))}>
                        <Star size={15} />
                      </button>
                    </Tooltip>
                  )}
                />
                <div className={styles.contact__fields}>
                  <Input aria-label={`Nombre del contacto ${i + 1}`} placeholder="Nombre" error={errors.contacts?.[i]?.name?.message} {...register(`contacts.${i}.name`)} />
                  <Input aria-label={`Cargo del contacto ${i + 1}`} placeholder="Cargo (Vendedor, Cartera…)" {...register(`contacts.${i}.role`)} />
                  <Input aria-label={`Teléfono del contacto ${i + 1}`} inputMode="tel" placeholder="Celular" {...register(`contacts.${i}.phone`)} />
                  <Input aria-label={`Correo del contacto ${i + 1}`} type="email" placeholder="Correo" error={errors.contacts?.[i]?.email?.message} {...register(`contacts.${i}.email`)} />
                </div>
                <Button variant="ghost" size="sm" iconOnly aria-label={`Quitar contacto ${i + 1}`} onClick={() => contacts.remove(i)}>
                  <X />
                </Button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )

  const compras = (
    <div className={styles.section}>
      <EmptyState
        icon={<Receipt />}
        title="Compras y saldo llegan con el módulo de Compras"
        description="Aquí verás las órdenes de compra, las recepciones, lo que le debes a este proveedor y sus pagos. El saldo se calculará solo, a partir de las compras a crédito y los pagos."
      />
    </div>
  )

  const SECTIONS = {
    identidad: { label: 'Identidad', hint: 'Documento y nombre', icon: IdCard, title: '¿Quién es el proveedor?', text: 'Con el NIT el dígito de verificación se calcula solo.', fields: ['idType', 'idNumber', 'legalName', 'tradeName'], content: identidad },
    ubicacion: { label: 'Contacto', hint: 'Teléfonos y dirección', icon: Phone, title: 'Cómo contactarlo', text: 'El celular sirve para llamar o escribir por WhatsApp desde la lista.', fields: ['mobile', 'phone', 'email', 'address', 'cityName'], content: ubicacion },
    pago: { label: 'Pago', hint: 'Contado o crédito', icon: Wallet, title: 'Condiciones de pago', text: 'De contado o a crédito a N días. Los datos fiscales son opcionales.', fields: ['paymentTerms', 'creditDays', 'taxRegime', 'cityCode', 'notes'], content: pago },
    contactos: { label: `Personas${contacts.fields.length ? ` (${contacts.fields.length})` : ''}`, hint: 'Vendedor, cartera…', icon: Users, title: 'Personas de contacto', text: 'Con quién hablas en el proveedor. La estrella marca el principal.', fields: ['contacts'], content: contactos },
    productos: { label: 'Productos', hint: 'Lo que te suministra', icon: Package, title: 'Productos que suministra', text: 'Código del proveedor y último costo de cada producto.', content: <LinksPanel by="supplier" uuid={uuid} canManage={canManage} /> },
    compras: { label: 'Compras y saldo', hint: 'Llega con Compras', icon: Receipt, title: 'Compras y saldo', text: 'Se llena solo con las compras a crédito y los pagos.', content: compras },
  }
  const flow = editing ? ['identidad', 'ubicacion', 'pago', 'contactos', 'productos', 'compras'] : ['identidad', 'ubicacion', 'pago', 'contactos']
  const index = flow.indexOf(tab)
  const meta = SECTIONS[tab]
  const last = index === flow.length - 1
  const pending = create.isPending || update.isPending
  const errorSet = new Set(flow.filter((k) => (SECTIONS[k].fields ?? []).some((f) => errors[f])))

  const go = async (to) => {
    const target = flow.indexOf(to)
    if (target === index || target < 0) return
    if (!editing && target > index && !(await trigger(SECTIONS[tab].fields))) return
    setDir(target > index ? 1 : -1)
    setTab(to)
    setVisited((v) => new Set(v).add(to))
  }
  const submit = handleSubmit(onSubmit, (errs) => {
    const key = flow.find((k) => (SECTIONS[k].fields ?? []).some((f) => errs[f]))
    if (key) setTab(key)
  })

  const preview = (
    <StudioPreview
      media={display.slice(0, 2).toUpperCase()}
      mediaStyle={{ ...avatarStyle(display), fontFamily: 'var(--nx-font-display)', fontWeight: 700, fontSize: 24 }}
      title={tradeName || legalName}
      placeholder="Nuevo proveedor"
      subtitle={idType === 'NONE' ? 'Sin documento' : `${idType} ${idNumber || '—'}${dv ? `-${dv}` : ''}`}
      highlight={{ label: 'Condición de pago', value: paymentTerms === 'credit' ? `Crédito ${creditDays || '?'} días` : 'De contado', badge: paymentTerms === 'credit' ? 'Genera cuentas por pagar' : null, tone: 'low' }}
      chips={[
        ...(cityName ? [{ key: 'city', icon: <MapPin size={12} />, label: cityName }] : []),
        ...(mobile ? [{ key: 'mobile', icon: <Phone size={12} />, label: mobile }] : []),
        ...(contacts.fields.length ? [{ key: 'contacts', accent: true, icon: <Users size={12} />, label: `${contacts.fields.length} ${contacts.fields.length === 1 ? 'contacto' : 'contactos'}` }] : []),
      ]}
    />
  )

  const footer = !canManage ? (
    <Button variant="secondary" onClick={() => onOpenChange(false)}>
      Cerrar
    </Button>
  ) : editing ? (
    <>
      <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => { reset(toForm(supplier.data)); setDir(-1); setViewing(true) }} disabled={pending}>
        Volver a la ficha
      </Button>
      <StudioSpacer />
      {['identidad', 'ubicacion', 'pago', 'contactos'].includes(tab) && (
        <Button onClick={submit} loading={pending} iconLeft={<Check />} disabled={loading}>
          Guardar cambios
        </Button>
      )}
    </>
  ) : (
    <>
      <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(flow[index - 1])} disabled={index === 0 || pending}>
        Atrás
      </Button>
      <StudioSpacer />
      {!last && index >= 1 && (
        <Button variant="secondary" onClick={submit} loading={pending}>
          Crear ya
        </Button>
      )}
      {last ? (
        <Button onClick={submit} loading={pending} iconLeft={<Plus />}>
          Crear proveedor
        </Button>
      ) : (
        <Button onClick={() => go(flow[index + 1])} iconRight={<ArrowRight />}>
          Siguiente
        </Button>
      )}
    </>
  )

  // ---------------------------------------------------------------- modo ver
  const sp = supplier.data
  const startEdit = () => {
    reset(toForm(sp))
    setDir(1)
    setTab('identidad')
    setViewing(false)
  }
  const toggleStatus = async () => {
    try {
      await update.mutateAsync({ uuid, version: sp.version, status: sp.status === 'active' ? 'inactive' : 'active' })
    } catch {
      // el aviso de error ya lo muestra la mutación
    } finally {
      setConfirm(null)
    }
  }
  const doDelete = async () => {
    try {
      await remove.mutateAsync({ uuid })
      onOpenChange(false)
    } catch {
      // el aviso de error ya lo muestra la mutación
    } finally {
      setConfirm(null)
    }
  }
  if (editing && viewing) {
    return (
      <>
        <StudioDialog
          open={open}
          onOpenChange={onOpenChange}
          kicker="Ficha del proveedor"
          kickerIcon={<Eye size={16} />}
          preview={preview}
          step="ver"
          direction={dir}
          eyebrow={sp ? sp.idFormatted ?? 'Sin documento' : null}
          title={sp?.displayName ?? 'Proveedor'}
          description={sp ? termsLabel(sp) : null}
          loading={!sp}
          footer={
            canManage ? (
              <>
                <Tooltip content={sp?.status === 'active' ? 'Primero inhabilítalo: solo se eliminan proveedores inactivos.' : 'Eliminar definitivamente'}>
                  <span>
                    <Button variant="ghost" className={styles.dangerBtn} iconLeft={<Trash2 />} disabled={!sp || sp.status === 'active'} onClick={() => setConfirm('delete')}>
                      Eliminar
                    </Button>
                  </span>
                </Tooltip>
                <Button variant="secondary" iconLeft={sp?.status === 'active' ? <EyeOff /> : <RotateCcw />} disabled={!sp} onClick={() => setConfirm('status')}>
                  {sp?.status === 'active' ? 'Inhabilitar' : 'Activar'}
                </Button>
                <StudioSpacer />
                <Button iconLeft={<Pencil />} onClick={startEdit} disabled={!sp}>
                  Editar
                </Button>
              </>
            ) : (
              <>
                <StudioSpacer />
                <Button variant="secondary" onClick={() => onOpenChange(false)}>
                  Cerrar
                </Button>
              </>
            )
          }
        >
          {sp && <SupplierView supplier={sp} />}
        </StudioDialog>
        <ConfirmDialog
          open={confirm === 'status'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={sp?.status === 'active' ? `¿Inhabilitar a «${sp?.displayName}»?` : `¿Activar a «${sp?.displayName}»?`}
          description={sp?.status === 'active' ? 'No aparecerá al hacer compras. Sus datos e historial se conservan; puedes activarlo cuando quieras.' : 'Volverá a aparecer al hacer compras.'}
          confirmLabel={sp?.status === 'active' ? 'Inhabilitar' : 'Activar'}
          tone={sp?.status === 'active' ? 'danger' : 'primary'}
          loading={update.isPending}
          onConfirm={toggleStatus}
        />
        <ConfirmDialog
          open={confirm === 'delete'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={`¿Eliminar a «${sp?.displayName}»?`}
          description="Se borra definitivamente junto con sus contactos y los enlaces con productos (los productos no se borran). Esta acción no se puede deshacer."
          confirmLabel="Eliminar definitivamente"
          tone="danger"
          loading={remove.isPending}
          onConfirm={doDelete}
        />
      </>
    )
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker={editing ? 'Editar proveedor' : 'Nuevo proveedor'}
      kickerIcon={<Truck size={16} />}
      preview={preview}
      steps={flow.map((k) => ({ key: k, label: SECTIONS[k].label, hint: SECTIONS[k].hint, icon: SECTIONS[k].icon }))}
      step={tab}
      onStepChange={go}
      wizard={!editing}
      done={new Set(flow.filter((k, i) => visited.has(k) && i < index))}
      errors={errorSet}
      direction={dir}
      title={editing ? supplier.data?.displayName ?? 'Proveedor' : meta.title}
      description={editing ? `${meta.title} · ${supplier.data ? termsLabel(supplier.data) : ''}` : meta.text}
      loading={loading}
      footer={footer}
    >
      {meta.content}
    </StudioDialog>
  )
}
