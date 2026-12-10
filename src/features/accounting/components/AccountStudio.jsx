import { useState } from 'react'
import { Check, Landmark } from 'lucide-react'
import { Button, Input, StudioDialog, StudioPreview, StudioSpacer, Switch } from '../../../design-system'
import { toApiError } from '../../../lib/http'
import { useAccountingActions } from '../api/accounting.api'
import { CLASS_COLOR, CLASS_NAME } from '../labels'
import s from './accounting.module.css'

/**
 * Crear un auxiliar (8 dígitos) bajo una subcuenta del PUC, o renombrar / inactivar uno propio.
 * El código lo asigna el sistema (subcuenta + 01…99).
 */
export function AccountStudio({ open, parent, account, onClose }) {
  const { createAccount, updateAccount } = useAccountingActions()
  const [name, setName] = useState(account?.name ?? '')
  const [active, setActive] = useState(account?.isActive ?? true)
  const [error, setError] = useState(null)
  const busy = createAccount.isPending || updateAccount.isPending
  const code = account?.code ?? parent?.code ?? ''
  const color = CLASS_COLOR[code[0]] ?? '#1e6bff'

  const submit = async () => {
    if (name.trim().length < 3) return setError('Escribe el nombre de la cuenta (mínimo 3 caracteres).')
    try {
      if (account) await updateAccount.mutateAsync({ uuid: account.uuid, name: name.trim(), isActive: active })
      else await createAccount.mutateAsync({ parent: parent.code, name: name.trim() })
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    }
    return undefined
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      kicker={account ? 'Editar auxiliar' : 'Nuevo auxiliar'}
      kickerIcon={<Landmark size={16} />}
      preview={
        <StudioPreview
          media={<Landmark size={28} />}
          mediaStyle={{ background: `linear-gradient(135deg, ${color}, #050a18)`, color: '#fff' }}
          title={name.trim()}
          placeholder="Nueva cuenta auxiliar"
          subtitle={account ? `Código ${account.code}` : `Bajo ${parent.code} · ${parent.name}`}
          highlight={{ label: 'Clase', value: CLASS_NAME[code[0]] ?? '—', tone: 'info' }}
          chips={[{ key: 'n', label: (account ?? parent).nature === 'debit' ? 'Naturaleza débito' : 'Naturaleza crédito' }]}
        />
      }
      step="acc"
      title={account ? `${account.code} · ${account.name}` : `Auxiliar de ${parent.code} ${parent.name}`}
      description={account ? 'Puedes cambiar el nombre o inactivarla; su historial se conserva.' : 'El código se asigna solo (la subcuenta más dos dígitos). Úsala para separar, por ejemplo, cada banco o cada tipo de ingreso.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <StudioSpacer />
          <Button iconLeft={<Check />} onClick={submit} loading={busy}>
            {account ? 'Guardar cambios' : 'Crear auxiliar'}
          </Button>
        </>
      }
    >
      <div className={s.stack}>
        <Input label="Nombre de la cuenta" placeholder="Ej.: Bancolombia ahorros 1234" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        {account && <Switch label="Activa" description="Una cuenta inactiva no se puede usar en notas nuevas." checked={active} onCheckedChange={setActive} />}
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </StudioDialog>
  )
}
