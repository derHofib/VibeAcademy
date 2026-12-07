import { useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/hooks/useMediaQuery';

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  /** Zugänglicher Name der Tabelle */
  label: string;
  /** Kompakte Karte je Zeile unter 768 px (statt horizontal scrollender Tabelle) */
  renderCard?: (row: T) => ReactNode;
  getRowId?: (row: T) => string;
  /** Zeile hervorheben (z. B. gelb für Hinweise) */
  rowClassName?: (row: T) => string | undefined;
  empty?: ReactNode;
  className?: string;
  /** Breakpoint für die Tabellenansicht */
  query?: string;
  /** Anfangssortierung (Spalten mit `accessorFn`/`accessorKey` sind per Klick auf den Kopf sortierbar) */
  initialSorting?: SortingState;
}

/**
 * Tabelle im weichen Stil (TanStack Table): Zeilen als getönte Flächen ohne Rahmen.
 * Mobil wird jede Zeile als Karte gerendert.
 */
export function DataTable<T>({
  data,
  columns,
  label,
  renderCard,
  getRowId,
  rowClassName,
  empty,
  className,
  query = '(min-width: 768px)',
  initialSorting = [],
}: DataTableProps<T>) {
  const wide = useMediaQuery(query);
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting },
    onSortingChange: setSorting,
    getRowId,
  });

  if (data.length === 0 && empty) return <>{empty}</>;

  if (!wide && renderCard) {
    return (
      <ul aria-label={label} className={cn('flex flex-col gap-2', className)}>
        {table.getRowModel().rows.map((row) => (
          <li key={row.id} className={cn('rounded-box bg-bg px-4 py-3.5', rowClassName?.(row.original))}>
            {renderCard(row.original)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={cn('-mx-2 overflow-x-auto px-2', className)}>
      <table aria-label={label} className="w-full border-separate border-spacing-y-1.5 text-left text-[14px]">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => {
                const sorted = h.column.getIsSorted();
                const head = h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext());
                const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
                return (
                  <th
                    key={h.id}
                    scope="col"
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    className={cn(
                      'px-4 pb-1 text-[12.5px] font-semibold whitespace-nowrap text-muted',
                      (h.column.columnDef.meta as { className?: string } | undefined)?.className,
                    )}
                  >
                    {h.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={h.column.getToggleSortingHandler()}
                        className="-mx-1.5 inline-flex min-h-8 items-center gap-1 rounded-pill px-1.5 hover:bg-surface hover:text-ink"
                      >
                        {head}
                        <SortIcon aria-hidden="true" className={cn('size-3.5', !sorted && 'opacity-40')} />
                      </button>
                    ) : (
                      head
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className={cn('bg-bg', rowClassName?.(row.original))}>
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  className={cn(
                    'px-4 py-3 align-middle text-ink-2 first:rounded-l-box last:rounded-r-box',
                    (cell.column.columnDef.meta as { className?: string } | undefined)?.className,
                  )}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
