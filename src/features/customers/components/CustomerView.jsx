// Ficha del cliente en modo «ver» (mismo patrón que proveedores: primero se ve, abajo Editar / Inhabilitar / Eliminar).
import { CalendarClock, CreditCard, Mail, MessageCircle, Phone, ShieldCheck, Wallet } from 'lucide-react'
import { Badge, StudioFacts, StudioTiles } from '../../../design-system'
import { formatDate, formatMoney } from '../../../lib/format'
import { docText, whatsappUrl } from '../labels'
import s from '../../suppliers/components/SupplierView.module.css'
import own from './customers.module.css'
import { CustomerSales } from './CustomerSales'

export function CustomerView({ customer: c }) {
  const wa = whatsappUrl(c.mobile)
  const credit = Number(c.creditLimit) > 0
  return (
    <div className={s.view}>
      <div className={s.badges}>
        <Badge tone={c.status === 'active' ? 'success' : 'neutral'} dot>
          {c.status === 'active' ? 'Activo' : 'Inactivo'}
        </Badge>
        {c.isDefault && (
          <Badge tone="info">
            <ShieldCheck size={12} /> Cliente genérico del sistema
          </Badge>
        )}
        <Badge tone={credit ? 'warning' : 'neutral'}>{credit ? 'Con crédito' : 'Sin crédito'}</Badge>
        <Badge tone="neutral">{c.personType === 'legal' ? 'Empresa' : 'Persona'}</Badge>
      </div>
      <StudioTiles
        items={[
          { key: 'limit', icon: <Wallet size={16} />, label: 'Cupo de crédito', value: credit ? formatMoney(c.creditLimit) : '$ 0', hint: credit ? null : 'Solo paga de contado' },
          { key: 'days', icon: <CalendarClock size={16} />, label: 'Plazo', value: credit ? `${c.creditDays} días` : '—' },
          { key: 'doc', icon: <CreditCard size={16} />, label: 'Documento', value: c.idType === 'NONE' ? 'Sin documento' : c.idType },
        ]}
      />
      {(c.mobile || c.email) && (
        <div className={own.links}>
          {c.mobile && (
            <a className={own.link} href={`tel:${c.mobile.replace(/\s/g, '')}`}>
              <Phone size={15} /> Llamar {c.mobile}
            </a>
          )}
          {wa && (
            <a className={`${own.link} ${own['link--wa']}`} href={wa} target="_blank" rel="noreferrer">
              <MessageCircle size={15} /> WhatsApp
            </a>
          )}
          {c.email && (
            <a className={own.link} href={`mailto:${c.email}`}>
              <Mail size={15} /> {c.email}
            </a>
          )}
        </div>
      )}
      <StudioFacts
        items={[
          { label: 'Documento', value: docText(c) },
          { label: c.personType === 'legal' ? 'Razón social' : 'Nombre', value: c.displayName },
          { label: 'Celular / WhatsApp', value: c.mobile },
          { label: 'Teléfono fijo', value: c.phone },
          { label: 'Correo', value: c.email },
          { label: 'Ciudad', value: c.cityName },
          { label: 'Dirección', value: c.address, wide: true },
          { label: 'Régimen', value: c.taxRegime },
          { label: 'Código DANE', value: c.cityCode },
          { label: 'Cliente desde', value: c.createdAt ? formatDate(c.createdAt) : null },
          { label: 'Notas', value: c.notes, wide: true },
        ]}
      />
      <CustomerSales customer={c} />
    </div>
  )
}
