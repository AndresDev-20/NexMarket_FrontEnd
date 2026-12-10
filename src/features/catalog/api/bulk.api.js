// F18: importación masiva de productos, exportación del catálogo y precios masivos.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'
import { keys as catalogKeys } from './catalog.api'

export const TEMPLATE_URL = '/plantillas/NexMarket-Plantilla-Productos.xlsx'
export const importKeys = { list: ['catalog', 'imports'], one: (uuid) => ['catalog', 'imports', uuid] }
const data = (r) => r.data.data
const clean = (p = {}) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'))

export const useImports = ({ enabled = true } = {}) => useQuery({ queryKey: importKeys.list, queryFn: () => http.get('/products/import').then((r) => r.data.data), enabled })

/** Estado de una importación; mientras corre se consulta cada segundo y medio. */
export const useImport = (uuid) =>
  useQuery({
    queryKey: importKeys.one(uuid),
    queryFn: () => http.get(`/products/import/${uuid}`).then(data),
    enabled: Boolean(uuid),
    refetchInterval: (q) => (q.state.data?.status === 'running' ? 1500 : false),
  })

export function useImportActions() {
  const qc = useQueryClient()
  return {
    // La vista previa no crea nada: los errores del archivo se muestran en la ventana, no como aviso
    preview: useMutation({
      mutationFn: (file) => {
        const form = new FormData()
        form.append('file', file)
        return http.post('/products/import/preview', form, { timeout: 120000 }).then(data)
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: importKeys.list }),
    }),
    confirm: useApiMutation({
      mutationFn: ({ uuid, idempotencyKey, branchId }) => http.post(`/products/import/${uuid}/confirm`, branchId ? { branchId } : {}, { headers: { 'Idempotency-Key': idempotencyKey }, timeout: 120000 }).then(data),
      onSuccess: (job) => qc.setQueryData(importKeys.one(job.uuid), job),
    }),
    /** Al terminar: el catálogo y las existencias cambiaron. */
    refreshCatalog: () =>
      Promise.all([importKeys.list, catalogKeys.products, catalogKeys.categories, catalogKeys.brands, ['inventory']].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  }
}

async function saveBlob(res, fallback) {
  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? fallback
  const url = URL.createObjectURL(res.data)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Descarga el catálogo en Excel con los filtros de la pantalla de Productos. */
export async function downloadCatalog(params) {
  const res = await http.get('/products/export', { params: clean(params), responseType: 'blob', timeout: 120000 }).catch(async (err) => {
    const body = err?.response?.data
    if (body instanceof Blob) {
      try {
        err.response.data = JSON.parse(await body.text())
      } catch {
        /* no era JSON */
      }
    }
    throw err
  })
  await saveBlob(res, 'nexmarket-productos.xlsx')
}

export function useBulkPrices() {
  return {
    preview: useApiMutation({ mutationFn: (body) => http.post('/products/prices/bulk/preview', body, { timeout: 60000 }).then(data) }),
    apply: useApiMutation({
      mutationFn: ({ idempotencyKey, ...body }) => http.post('/products/prices/bulk/apply', body, { headers: { 'Idempotency-Key': idempotencyKey }, timeout: 120000 }).then(data),
      invalidate: [catalogKeys.products],
      success: (r) => `${r.changed.toLocaleString('es-CO')} precios actualizados en ${r.priceList.name}`,
    }),
  }
}
