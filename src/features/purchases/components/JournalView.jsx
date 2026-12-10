import { BookOpenCheck } from 'lucide-react'
import { StudioSection } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatMoney } from '../../../lib/format'
import { num } from '../labels'
import s from './purchases.module.css'

/** Asientos de partida doble de un documento: cuenta, débito y crédito (siempre cuadran). */
export function JournalView({ entries }) {
  if (!entries?.length) return null
  return (
    <StudioSection icon={<BookOpenCheck size={18} />} title="Contabilidad interna" text="El asiento que generó este documento. Débitos = créditos siempre.">
      {entries.map((e) => (
        <div key={e.uuid} className={s.journal}>
          <header>
            <strong>{e.number}</strong>
            <small>
              {formatDate(e.date)} · {e.description}
              {e.isReversal && ' · reverso'}
            </small>
          </header>
          <table>
            <thead>
              <tr>
                <th>Cuenta</th>
                <th>Débito</th>
                <th>Crédito</th>
              </tr>
            </thead>
            <tbody>
              {e.lines.map((l, i) => (
                <tr key={i}>
                  <td>
                    <span className={s.journal__code}>{l.account.code}</span> {l.account.name}
                  </td>
                  <td className={cn('nx-num', num(l.credit) > 0 && s.journal__dim)}>{num(l.debit) > 0 ? formatMoney(l.debit, { decimals: 2 }) : ''}</td>
                  <td className={cn('nx-num', num(l.debit) > 0 && s.journal__dim)}>{num(l.credit) > 0 ? formatMoney(l.credit, { decimals: 2 }) : ''}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="nx-num">{formatMoney(e.total, { decimals: 2 })}</td>
                <td className="nx-num">{formatMoney(e.total, { decimals: 2 })}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ))}
    </StudioSection>
  )
}
