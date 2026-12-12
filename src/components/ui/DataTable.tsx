import React from 'react';
import { cx } from './cx';

// DataTable: ruled rows with Bebas heads. Use it instead of a grid of
// boxed cards. On a phone each row becomes a ruled block: the primary
// column on top, then the other columns as "head word + value" lines.

export interface Column<T> {
  key: string;
  /** Head word. Shown as the column head, and before the value on a phone. */
  head: React.ReactNode;
  /** Cell content. Return null to leave the cell empty. */
  cell: (row: T, index: number) => React.ReactNode;
  align?: 'left' | 'right';
  /** Desktop column width: '7rem', '30%'. */
  width?: string;
  /** Numbers: tabular figures, right-aligned on desktop. */
  numeric?: boolean;
  /** Phone: shown first, full width, without its head word. */
  primary?: boolean;
  /** Phone: leave this column out. */
  hideOnPhone?: boolean;
  /** Keep the head for screen readers only (an actions column). */
  headHidden?: boolean;
}

export interface DataTableProps<T> {
  columns: Array<Column<T>>;
  rows: T[];
  rowKey: (row: T, index: number) => string | number;
  /** Names the table for screen readers. */
  caption: string;
  /** Shown in place of the rows when there are none. Pass an EmptyState. */
  empty?: React.ReactNode;
  /** Makes the whole row a click target. Keep real buttons inside cells too. */
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  /** Tighter rows. */
  dense?: boolean;
  className?: string;
}

export function DataTable<T>({ columns, rows, rowKey, caption, empty, onRowClick, rowClassName, dense = false, className }: DataTableProps<T>) {
  if (rows.length === 0 && empty) return <>{empty}</>;

  const padY = dense ? 'md:py-1.5' : 'md:py-2.5';

  return (
    <table role="table" className={cx('block md:table w-full border-collapse text-left', className)}>
      <caption className="sr-only">{caption}</caption>
      <colgroup className="hidden md:table-column-group">
        {columns.map((col) => (
          <col key={col.key} style={col.width ? { width: col.width } : undefined} />
        ))}
      </colgroup>
      <thead role="rowgroup" className="hidden md:table-header-group">
        <tr role="row">
          {columns.map((col) => (
            <th
              key={col.key}
              role="columnheader"
              scope="col"
              className={cx(
                't-label-sm text-muted font-normal border-b border-rule-strong pb-2 pr-4 last:pr-0 align-bottom',
                (col.align === 'right' || col.numeric) && 'text-right',
              )}
            >
              {col.headHidden ? <span className="sr-only">{col.head}</span> : col.head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {rows.map((row, i) => (
          <tr
            key={rowKey(row, i)}
            role="row"
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={cx(
              'block md:table-row border-b border-rule py-3 md:py-0',
              onRowClick && 'cursor-pointer hover:bg-raised/60 transition-colors duration-150',
              rowClassName?.(row),
            )}
          >
            {columns.map((col) => {
              const content = col.cell(row, i);
              const isEmpty = content === null || content === undefined || content === false || content === '';
              return (
                <td
                  key={col.key}
                  role="cell"
                  className={cx(
                    'md:table-cell align-top md:pr-4 md:last:pr-0 t-body',
                    padY,
                    col.numeric && 'tabular-nums',
                    (col.align === 'right' || col.numeric) && 'md:text-right',
                    // Phone form. From 768px `md:table-cell` above wins.
                    col.hideOnPhone || isEmpty
                      ? 'hidden'
                      : col.primary
                        ? 'block pb-1'
                        : 'grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 py-0.5',
                  )}
                >
                  {!col.primary && !col.headHidden && (
                    <span aria-hidden className="md:hidden t-label-sm text-muted pt-[3px]">
                      {col.head}
                    </span>
                  )}
                  {!col.primary && col.headHidden && <span aria-hidden className="md:hidden" />}
                  <div className="min-w-0">{content}</div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
