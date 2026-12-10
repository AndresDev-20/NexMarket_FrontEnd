// Ficha del proveedor en modo «ver» (pedido del usuario, 29/11/2026).
import { motion } from 'motion/react'
import { Mail, MessageCircle, Package, Phone, Star, Users, Wallet } from 'lucide-react'
import { Badge, StudioFacts, StudioSection, StudioTiles } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { avatarStyle } from '../../access/visuals'
import { termsLabel, whatsappUrl } from '../labels'
import { LinksPanel } from './LinksPanel'
import { SupplierPurchases } from './SupplierPurchases'
import s from './SupplierView.module.css'

function ContactCard({ c, index }) {
  const wa = whatsappUrl(c.phone)
  return (
    <motion.li className={s.contact} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: index * 0.05, ease: EASE } }}>
      <span className={s.contact__avatar} style={avatarStyle(c.name)}>
        {c.name.slice(0, 2).toUpperCase()}
      </span>
      <div className={s.contact__text}>
        <strong>
          {c.name} {c.isPrimary && <Star size={13} className={s.star} aria-label="Contacto principal" />}
        </strong>
        <small>{[c.role, c.phone, c.email].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</small>
      </div>
      <div className={s.contact__actions}>
        {c.phone && (
          <a href={`tel:${c.phone}`} aria-label={`Llamar a ${c.name}`}>
            <Phone size={15} />
          </a>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${c.name}`}>
            <MessageCircle size={15} />
          </a>
        )}
        {c.email && (
          <a href={`mailto:${c.email}`} aria-label={`Correo a ${c.name}`}>
            <Mail size={15} />
          </a>
        )}
      </div>
    </motion.li>
  )
}

export function SupplierView({ supplier }) {
  const contacts = [...supplier.contacts].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
  return (
    <div className={s.view}>
      <div className={s.badges}>
        <Badge tone={supplier.status === 'active' ? 'success' : 'neutral'} dot>
          {supplier.status === 'active' ? 'Activo' : 'Inactivo'}
        </Badge>
        <Badge tone={supplier.paymentTerms === 'credit' ? 'warning' : 'success'}>{termsLabel(supplier)}</Badge>
      </div>
      <StudioTiles
        items={[
          { key: 'terms', icon: <Wallet size={16} />, label: 'Condición de pago', value: supplier.paymentTerms === 'credit' ? `${supplier.creditDays} días` : 'Contado', hint: supplier.paymentTerms === 'credit' ? 'A crédito' : null },
          { key: 'products', icon: <Package size={16} />, label: 'Productos que suministra', value: String(supplier.productCount ?? 0) },
          { key: 'contacts', icon: <Users size={16} />, label: 'Contactos', value: String(contacts.length) },
        ]}
      />
      <StudioSection icon={<Users size={18} />} title="Personas de contacto">
        {contacts.length === 0 ? (
          <p className={s.muted}>Sin contactos registrados.</p>
        ) : (
          <ul className={s.contacts}>
            {contacts.map((c, i) => (
              <ContactCard key={c.uuid} c={c} index={i} />
            ))}
          </ul>
        )}
      </StudioSection>
      <StudioFacts
        items={[
          { label: 'Documento', value: supplier.idFormatted ?? 'Sin documento' },
          { label: 'Razón social', value: supplier.legalName },
          { label: 'Celular / WhatsApp', value: supplier.mobile },
          { label: 'Teléfono fijo', value: supplier.phone },
          { label: 'Correo', value: supplier.email },
          { label: 'Ciudad', value: supplier.cityName },
          { label: 'Dirección', value: supplier.address, wide: true },
          { label: 'Régimen', value: supplier.taxRegime },
          { label: 'Código DANE', value: supplier.cityCode },
          { label: 'Notas', value: supplier.notes, wide: true },
        ]}
      />
      <SupplierPurchases supplierId={supplier.uuid} />
      <StudioSection icon={<Package size={18} />} title="Productos que suministra">
        <LinksPanel by="supplier" uuid={supplier.uuid} canManage={false} />
      </StudioSection>
    </div>
  )
}

