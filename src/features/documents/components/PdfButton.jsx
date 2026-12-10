import { useState } from 'react'
import { FileDown, Printer } from 'lucide-react'
import { Button, toast } from '../../../design-system'
import { toApiError } from '../../../lib/http'
import { downloadPdf, printPdf } from '../api/documents.api'

/**
 * Documento tamaño carta: «Imprimir carta» abre el diálogo de impresión con el PDF y «PDF» lo descarga
 * (para enviar por correo o archivar). `print={false}` deja solo la descarga.
 */
export function PdfButton({ type, uuid, variant = 'ghost', label = 'PDF', print = true }) {
  const [busy, setBusy] = useState(null)
  if (!uuid) return null
  const run = (kind, fn) => async () => {
    setBusy(kind)
    try {
      await fn(type, uuid)
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      {print && (
        <Button variant={variant} iconLeft={<Printer />} loading={busy === 'print'} disabled={Boolean(busy)} onClick={run('print', printPdf)} title="Imprimir en hoja tamaño carta">
          Imprimir carta
        </Button>
      )}
      <Button variant={variant} iconLeft={<FileDown />} loading={busy === 'pdf'} disabled={Boolean(busy)} onClick={run('pdf', downloadPdf)} title="Descargar en PDF tamaño carta">
        {label}
      </Button>
    </>
  )
}
