import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { toApiError } from './http'

/** Errores que se pueden mostrar junto al campo: validación o valor duplicado con campo conocido. */
const FIELD_CODES = ['VALIDATION_ERROR', 'CONFLICT', 'USERNAME_TAKEN']
const isFieldError = (e) => FIELD_CODES.includes(e.code) && e.details?.some((d) => d.field && (d.message || e.message))

/**
 * Mutación estándar: invalida cachés, avisa con toast y maneja el conflicto de versión
 * (otro usuario cambió el registro → se recarga y se pide revisar).
 * @param {object} o { mutationFn, invalidate: queryKey[], success: string|fn, onSuccess }
 */
export function useApiMutation({ mutationFn, invalidate = [], success, onSuccess }) {
  const qc = useQueryClient()
  const refresh = () => Promise.all(invalidate.map((queryKey) => qc.invalidateQueries({ queryKey })))
  return useMutation({
    mutationFn,
    onSuccess: async (data, vars) => {
      await refresh()
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success)
      await onSuccess?.(data, vars)
    },
    onError: (err) => {
      const e = toApiError(err)
      if (e.code === 'VERSION_CONFLICT') {
        refresh()
        toast.warning('Otro usuario modificó este registro', { description: 'Cargamos la versión más reciente. Revisa y vuelve a guardar.' })
        return
      }
      if (isFieldError(e)) return // se muestran en el campo del formulario
      toast.error(e.message, e.requestId ? { description: `Referencia: ${e.requestId}` } : undefined)
    },
  })
}

/**
 * Lleva los errores de validación del API a los campos del formulario (React Hook Form).
 * @returns {boolean} true si se asignó al menos un error de campo
 */
export function applyServerErrors(err, setError) {
  const e = toApiError(err)
  if (!isFieldError(e)) return false
  e.details.forEach((d) => d.field && setError(d.field, { type: 'server', message: d.message || e.message }))
  return true
}
