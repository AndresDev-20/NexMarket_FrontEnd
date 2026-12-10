import { useSearchParams } from 'react-router-dom'
import { QUICK } from '../labels'

/** Filtro del reporte en la URL (se comparte entre pestañas): periodo rápido o fechas, y sucursal. */
export function useReportParams() {
  const [sp, setSp] = useSearchParams()
  const quick = sp.get('p') ?? (sp.get('from') ? 'custom' : 'month')
  const q = QUICK.find((x) => x.value === quick)
  const [from, to] = q ? q.range() : [sp.get('from'), sp.get('to')]
  const update = (patch) =>
    setSp(
      (cur) => {
        const next = new URLSearchParams(cur)
        for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k))
        return next
      },
      { replace: true }
    )
  return {
    quick,
    params: { from, to, branchId: sp.get('branch') || undefined },
    setQuick: (v) => update({ p: v, from: null, to: null }),
    setRange: (f, t) => update({ p: 'custom', from: f, to: t }),
    setBranch: (b) => update({ branch: b === 'all' ? null : b }),
  }
}
