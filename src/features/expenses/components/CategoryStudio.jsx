import { useState } from 'react'
import { Check, Tags } from 'lucide-react'
import { Button, Input, StudioDialog, StudioPreview, StudioSpacer, Switch } from '../../../design-system'
import { useExpenseActions } from '../api/expenses.api'
import { GRADIENT } from '../labels'
import s from '../../purchases/components/purchases.module.css'

/** Crear o editar una categoría de gasto. Al crearla, el sistema le abre su propia cuenta de gasto. */
export function CategoryStudio({ open, category, onClose }) {
  const { createCategory, updateCategory } = useExpenseActions()
  const [name, setName] = useState(category?.name ?? '')
  const [description, setDescription] = useState(category?.description ?? '')
  const [active, setActive] = useState(category?.isActive ?? true)
  const [error, setError] = useState(null)
  const busy = createCategory.isPending || updateCategory.isPending

  const submit = async () => {
    if (name.trim().length < 2) return setError('Escribe el nombre de la categoría.')
    try {
      if (category) await updateCategory.mutateAsync({ uuid: category.uuid, version: category.version, name: name.trim(), description: description.trim() || null, isActive: active })
      else await createCategory.mutateAsync({ name: name.trim(), description: description.trim() || null })
      onClose()
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo guardar la categoría.')
    }
    return undefined
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      kicker={category ? 'Editar categoría' : 'Nueva categoría'}
      kickerIcon={<Tags size={16} />}
      preview={
        <StudioPreview
          media={<Tags size={28} />}
          mediaStyle={{ background: GRADIENT.category, color: '#fff' }}
          title={name.trim()}
          placeholder="Nueva categoría"
          subtitle={category?.account ? `Cuenta ${category.account.code} · ${category.account.name}` : 'Se le crea su cuenta de gasto'}
          highlight={{ label: 'Estado', value: active ? 'Activa' : 'Inactiva', tone: active ? 'good' : 'neutral' }}
        />
      }
      step="cat"
      title={category ? category.name : '¿Cómo se llama la categoría?'}
      description="Agrupa los gastos para el reporte de resultados (ej.: Publicidad, Seguros, Impuestos locales)."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <StudioSpacer />
          <Button iconLeft={<Check />} onClick={submit} loading={busy}>
            {category ? 'Guardar cambios' : 'Crear categoría'}
          </Button>
        </>
      }
    >
      <div className={s.editor}>
        <Input label="Nombre" placeholder="Ej.: Publicidad" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
        <Input label="Descripción" placeholder="Opcional" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} />
        {category && (
          <Switch label="Activa" description="Una categoría inactiva no aparece al registrar gastos; su historial se conserva." checked={active} onCheckedChange={setActive} />
        )}
        {error && (
          <p className={s.overdue} role="alert">
            {error}
          </p>
        )}
      </div>
    </StudioDialog>
  )
}
