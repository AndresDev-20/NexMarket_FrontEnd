// Documentos (F17): plantilla de impresión, logo de la empresa y descarga de PDF.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'
import { keys as settingsKeys } from '../../settings/api/settings.api'

export const templateKey = ['documents', 'template']

/** Plantilla para imprimir (cualquier usuario de la empresa la puede leer: el cajero imprime con ella). */
export const useDocTemplate = () => useQuery({ queryKey: templateKey, queryFn: () => http.get('/documents/template').then((r) => r.data.data), staleTime: 5 * 60_000 })

/** Subir o quitar el logo (permiso company.edit). Refresca la plantilla y los datos de la empresa. */
export function useLogoActions() {
  const qc = useQueryClient()
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: templateKey }), qc.invalidateQueries({ queryKey: settingsKeys.company })])
  return {
    upload: useApiMutation({
      mutationFn: (file) => {
        const form = new FormData()
        form.append('logo', file)
        return http.put('/company/logo', form).then((r) => r.data.data)
      },
      success: 'Logo actualizado',
      onSuccess: refresh,
    }),
    remove: useApiMutation({ mutationFn: () => http.delete('/company/logo'), success: 'Logo quitado', onSuccess: refresh }),
  }
}

/** Guarda papel, logo visible, encabezado y pie (permiso settings.manage). */
export function useSaveTemplate() {
  const qc = useQueryClient()
  return useApiMutation({
    mutationFn: (body) => http.patch('/company/settings', body).then((r) => r.data.data),
    invalidate: [settingsKeys.settings, templateKey],
    success: 'Plantilla de documentos guardada',
    onSuccess: () => qc.invalidateQueries({ queryKey: templateKey }),
  })
}

/** Trae el PDF tamaño carta de un documento (tipos: sale, payment, receipt, return, transfer, cash, expense). */
async function fetchPdf(type, uuid) {
  const res = await http.get(`/documents/${type}/${uuid}/pdf`, { responseType: 'blob', timeout: 60000 }).catch(async (err) => {
    // Con responseType blob el error también llega como Blob: se lee para mostrar el mensaje real del API.
    const data = err?.response?.data
    if (data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await data.text())
      } catch {
        /* no era JSON */
      }
    }
    throw err
  })
  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? `${type}.pdf`
  return { blob: res.data, name }
}

/** Descarga el PDF tamaño carta. */
export async function downloadPdf(type, uuid) {
  const { blob, name } = await fetchPdf(type, uuid)
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Imprime el PDF tamaño carta: lo carga en un marco oculto y abre el diálogo de impresión del navegador. */
export async function printPdf(type, uuid) {
  const { blob } = await fetchPdf(type, uuid)
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
  const frame = Object.assign(document.createElement('iframe'), { src: url, title: 'Documento para imprimir' })
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  frame.onload = () => {
    try {
      frame.contentWindow.focus()
      frame.contentWindow.print()
    } catch {
      // Si el navegador no deja imprimir desde el marco, se abre en otra pestaña para imprimir desde ahí
      window.open(url, '_blank', 'noopener')
    }
    setTimeout(() => {
      frame.remove()
      URL.revokeObjectURL(url)
    }, 60000)
  }
  document.body.appendChild(frame)
}

/** Ancho del papel: la preferencia del equipo (botón 58/80 mm del POS) manda; si no hay, la de la empresa. */
export function paperFor(template) {
  try {
    const own = JSON.parse(localStorage.getItem('nx.pos.paper'))
    if (own === 58 || own === 80) return own
  } catch {
    /* sin almacenamiento */
  }
  return template?.paper === 58 ? 58 : 80
}
