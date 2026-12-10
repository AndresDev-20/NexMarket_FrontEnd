import { useEffect, useMemo, useState } from 'react'
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { Checkbox } from '../Checkbox/Checkbox'
import { EmptyState } from '../EmptyState/EmptyState'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './DataTable.module.css'

// TanStack Table v9: las funcionalidades se registran una vez, a nivel de módulo (objeto estable).
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
})

const EMPTY = []

/**
 * Tabla profesional: orden, búsqueda, paginación, selección, carga y vacío.
 * `columns` debe ser estable (useMemo o constante de módulo).
 * Columnas: { accessorKey, header, cell?, meta?: { align?: 'right'|'center', numeric?: boolean } }
 */
export function DataTable({
  columns,
  data,
  loading = false,
  searchable = true,
  searchPlaceholder = 'Buscar…',
  selectable = false,
  pageSize = 10,
  getRowId,
  onSelectionChange,
  toolbar,
  emptyTitle = 'No hay registros',
  emptyDescription = 'Cuando existan datos aparecerán aquí.',
  onRowClick,
  'aria-label': ariaLabel,
}) {
  const rows = data ?? EMPTY

  const allColumns = useMemo(() => {
    if (!selectable) return columns
    const selectColumn = {
      id: '__select',
      enableSorting: false,
      enableGlobalFilter: false,
      header: ({ table }) => (
        <Checkbox
          aria-label="Seleccionar todas las filas de la página"
          checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))}
        />
      ),
      cell: ({ row }) => (
        <Checkbox aria-label="Seleccionar fila" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(Boolean(v))} />
      ),
      meta: { width: 44 },
    }
    return [selectColumn, ...columns]
  }, [columns, selectable])

  const table = useTable({
    features,
    columns: allColumns,
    data: rows,
    getRowId,
    globalFilterFn: 'includesString',
    enableRowSelection: selectable,
    initialState: { pagination: { pageIndex: 0, pageSize } },
  })

  const { globalFilter = '', rowSelection = {}, pagination } = table.state
  const [search, setSearch] = useState('')

  // Búsqueda con pequeño retraso para no recalcular en cada tecla con listas grandes.
  useEffect(() => {
    const t = setTimeout(() => table.setGlobalFilter(search), 150)
    return () => clearTimeout(t)
  }, [search, table])

  useEffect(() => {
    onSelectionChange?.(Object.keys(rowSelection).filter((k) => rowSelection[k]))
  }, [rowSelection, onSelectionChange])

  const filteredCount = table.getFilteredRowModel().rows.length
  const pageRows = table.getRowModel().rows
  const pageCount = Math.max(1, table.getPageCount())
  const from = filteredCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1
  const to = Math.min(filteredCount, (pagination.pageIndex + 1) * pagination.pageSize)
  const selectedCount = Object.values(rowSelection).filter(Boolean).length

  return (
    <div className={styles.table}>
      {(searchable || toolbar) && (
        <div className={styles.table__toolbar}>
          {searchable && (
            <label className={styles.table__search}>
              <Search size={16} aria-hidden="true" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
            </label>
          )}
          {selectable && selectedCount > 0 && <span className={styles.table__selected}>{selectedCount} seleccionada(s)</span>}
          <div className={styles.table__tools}>{toolbar}</div>
        </div>
      )}

      <div className={styles.table__scroll}>
        <table aria-label={ariaLabel} aria-busy={loading || undefined}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta ?? {}
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      style={{ width: meta.width }}
                      className={cn(meta.align && styles[`align--${meta.align}`])}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button type="button" className={styles.table__sort} onClick={header.column.getToggleSortingHandler()}>
                          <table.FlexRender header={header} />
                          <span className={cn(styles.table__sortIcon, sorted && styles['table__sortIcon--active'])} aria-hidden="true">
                            {sorted === 'asc' ? <ArrowUp size={13} /> : sorted === 'desc' ? <ArrowDown size={13} /> : <ArrowUpDown size={13} />}
                          </span>
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: Math.min(pageSize, 6) }, (_, i) => (
                  <tr key={`sk-${i}`} className={styles.table__skeletonRow}>
                    {allColumns.map((c, j) => (
                      <td key={j}>
                        <Skeleton width={j === 0 ? '70%' : '50%'} />
                      </td>
                    ))}
                  </tr>
                ))
              : pageRows.map((row, i) => (
                  <tr
                    key={row.id}
                    className={cn(styles.table__row, row.getIsSelected() && styles['table__row--selected'], onRowClick && styles['table__row--clickable'])}
                    style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}
                    {...(onRowClick && {
                      onClick: () => onRowClick(row.original),
                      onKeyDown: (e) => e.key === 'Enter' && onRowClick(row.original),
                      tabIndex: 0,
                    })}
                  >
                    {row.getAllCells().map((cell) => {
                      const meta = cell.column.columnDef.meta ?? {}
                      return (
                        <td key={cell.id} className={cn(meta.align && styles[`align--${meta.align}`], meta.numeric && 'nx-num')}>
                          <table.FlexRender cell={cell} />
                        </td>
                      )
                    })}
                  </tr>
                ))}
          </tbody>
        </table>
        {!loading && pageRows.length === 0 && (
          <EmptyState
            compact
            icon={<Inbox />}
            title={globalFilter ? 'Sin resultados' : emptyTitle}
            description={globalFilter ? `No encontramos coincidencias para “${globalFilter}”.` : emptyDescription}
          />
        )}
      </div>

      <div className={styles.table__footer}>
        <span className={cn(styles.table__count, 'nx-num')}>
          {filteredCount === 0 ? '0 registros' : `${from}–${to} de ${filteredCount}`}
        </span>
        <div className={styles.table__pager}>
          <button type="button" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Página anterior">
            <ChevronLeft size={16} />
          </button>
          <span className="nx-num">
            {pagination.pageIndex + 1} / {pageCount}
          </span>
          <button type="button" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Página siguiente">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
