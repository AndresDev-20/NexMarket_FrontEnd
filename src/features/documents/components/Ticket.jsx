import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../../lib/cn'
import { formatDateTime } from '../../../lib/format'
import { paperFor, useDocTemplate } from '../api/documents.api'
import s from './ticket.module.css'

/** Imprime su contenido en tirilla de 58 u 80 mm cuando `ready` y avisa al terminar. */
export function PrintPortal({ paper = 80, ready = true, onDone, children }) {
  const [root] = useState(() => {
    const el = document.createElement('div')
    el.setAttribute('data-print-root', '')
    return el
  })
  useEffect(() => {
    document.body.appendChild(root)
    return () => root.remove()
  }, [root])
  // onDone en una ref: si quien imprime pasa una función nueva en cada render, no se vuelve a imprimir
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    if (!ready) return undefined
    const style = document.createElement('style')
    style.textContent = `@page { size: ${paper}mm auto; margin: 0; }`
    document.head.appendChild(style)
    const after = () => done.current?.()
    window.addEventListener('afterprint', after)
    const t = setTimeout(() => window.print(), 120)
    return () => {
      clearTimeout(t)
      window.removeEventListener('afterprint', after)
      style.remove()
    }
  }, [ready, paper])
  return createPortal(<div className={s.printRoot}>{children}</div>, root)
}

/** Fila de la tirilla: concepto a la izquierda, valor a la derecha (`strong` la resalta). */
export const TicketRow = ({ a, b, strong }) => (
  <div className={cn(s.row, strong && s['row--strong'])}>
    <span>{a}</span>
    <span>{b}</span>
  </div>
)

/** Datos del documento (fecha, caja, cliente…) en dos columnas, como en el comprobante de referencia. */
export const TicketMeta = ({ rows }) => (
  <div className={s.meta}>
    {rows
      .filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false)
      .map(([a, b]) => (
        <div key={a} className={s.meta__row}>
          <span>{a}</span>
          <strong>{b}</strong>
        </div>
      ))}
  </div>
)

/** Título de sección («PRODUCTOS», «PAGO»…). */
export const TicketSection = ({ title, children }) => (
  <section className={s.section}>
    <h4 className={s.section__title}>{title}</h4>
    {children}
  </section>
)

/** Línea de producto: nombre en negrilla, código pequeño, detalle (cantidad × precio) y valor. */
export const TicketItem = ({ name, code, detail, value, note }) => (
  <div className={s.item}>
    <strong className={s.item__name}>{name}</strong>
    {code && <small className={s.item__code}>{code}</small>}
    <div className={s.item__line}>
      <span>{detail}</span>
      <strong>{value}</strong>
    </div>
    {note && <small className={s.item__note}>{note}</small>}
  </div>
)

/** Barra negra del total (se imprime en negro: `print-color-adjust: exact`). */
export const TicketTotal = ({ label = 'TOTAL', value, sub }) => (
  <div className={s.total}>
    <span>
      {label}
      {sub && <small>{sub}</small>}
    </span>
    <strong>{value}</strong>
  </div>
)

/** Recuadro destacado (financiera, saldo a favor…). */
export const TicketBox = ({ title, children }) => (
  <div className={s.box}>
    {title && <strong className={s.box__title}>{title}</strong>}
    {children}
  </div>
)

/** Hoja de la tirilla con el ancho útil del papel (58 u 80 mm). */
export const TicketPaper = ({ paper = 80, children }) => (
  <div className={cn(s.ticket, paper === 58 && s['ticket--58'])} style={{ width: paper === 58 ? '48mm' : '72mm' }}>
    {children}
  </div>
)

export const TicketNote = ({ children }) => <p className={s.note}>{children}</p>
export const TicketSign = ({ label }) => <p className={s.sign}>{label}</p>

/** Crédito del desarrollador en todos los documentos (decisión del usuario 07/12/2026). */
export const NEXOON_CREDIT = 'Desarrollado por Nexoon · Empresa de desarrollo de software · Fundador Yeison Marroquín (Andres.Dev)'

/**
 * Cuerpo común de todos los tiquetes (BR-DOC-001/002): logo, empresa y NIT; bloque negro con la sucursal; título y
 * número grande; al final las gracias, el pie de la plantilla, el aviso de documento interno y el crédito de Nexoon.
 * También sirve de vista previa en Configuración › Documentos.
 */
export function TicketBody({ template: t, paper, title, number, date, branch, voided, thanks, onLogo, children }) {
  const address = branch?.address || t.address
  const phone = branch?.phone || t.phone
  return (
    <TicketPaper paper={paper}>
      <header className={s.head}>
        {t.showLogo && t.logoUrl && <img className={s.logo} src={t.logoUrl} alt="" onLoad={onLogo} onError={onLogo} />}
        <h2 className={cn(s.brand, t.showLogo && t.logoUrl && s['brand--small'])}>{t.name}</h2>
        {t.legalName && t.legalName !== t.name && <p className={s.legal}>{t.legalName}</p>}
        <p className={s.nit}>{t.nit}</p>
      </header>

      <div className={s.banner}>
        <small>{branch?.name ? 'Sucursal' : 'Establecimiento'}</small>
        <strong>{(branch?.name || t.name).toUpperCase()}</strong>
        {address && <span>{address}</span>}
        {phone && <span>Tel. {phone}</span>}
      </div>
      {t.header && <p className={s.note}>{t.header}</p>}

      <div className={s.title}>
        <small>{title}</small>
        {number && <strong>{number}</strong>}
        {date && <span>{formatDateTime(date)}</span>}
      </div>
      {voided && <p className={s.void}>{voided === true ? 'DOCUMENTO ANULADO' : voided}</p>}

      {children}

      <footer className={s.foot}>
        {thanks && <strong className={s.thanks}>{thanks}</strong>}
        {t.footer && <p className={s.note}>{t.footer}</p>}
        <p className={s.legalNote}>
          Documento interno{number ? ` ${number}` : ''} · <b>No es factura electrónica</b>
        </p>
        <p className={s.credit}>{NEXOON_CREDIT}</p>
      </footer>
    </TicketPaper>
  )
}

/** Tiquete listo para imprimir con la plantilla de la empresa. Espera a que cargue la plantilla y el logo. */
export function DocTicket({ onDone, paper: forced, ...props }) {
  const t = useDocTemplate().data
  const [logoReady, setLogoReady] = useState(false)
  if (!t) return null
  const paper = forced ?? paperFor(t)
  return (
    <PrintPortal paper={paper} ready={!(t.showLogo && t.logoUrl) || logoReady} onDone={onDone}>
      <TicketBody template={t} paper={paper} onLogo={() => setLogoReady(true)} {...props} />
    </PrintPortal>
  )
}
