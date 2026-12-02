import { type ReactNode, useMemo, useState } from 'react';

import { IconArrowDown, IconArrowUp } from './icons';
import { EMPTY_TEXT } from './ui';

export interface Column<T> {
    key: string;
    label: string;
    render: (row: T) => ReactNode;
    align?: 'left' | 'right';
    /** Client-side sort value; columns without one (and without server sort) aren't sortable. */
    sortValue?: (row: T) => number | string;
    className?: string;
}

export interface ServerSort {
    key: string;
    dir: 'asc' | 'desc';
    sortable: string[];
    onSort: (key: string, dir: 'asc' | 'desc') => void;
}

export default function DataTable<T>({
    rows,
    columns,
    rowKey,
    caption,
    onRowClick,
    isRowClickable,
    rowActionLabel,
    serverSort,
    defaultSort,
    empty = EMPTY_TEXT,
    maxHeight = 'max-h-[560px]',
}: {
    rows: T[];
    columns: Column<T>[];
    rowKey: (row: T, index: number) => string;
    caption: string;
    onRowClick?: (row: T) => void;
    /** Rows that do nothing on click get no focus stop or pointer affordance. Defaults to every row. */
    isRowClickable?: (row: T) => boolean;
    rowActionLabel?: (row: T) => string;
    serverSort?: ServerSort;
    defaultSort?: { key: string; dir: 'asc' | 'desc' };
    empty?: ReactNode;
    maxHeight?: string;
}) {
    const [clientSort, setClientSort] = useState(defaultSort ?? null);

    const sorted = useMemo(() => {
        if (serverSort || !clientSort) return rows;
        const column = columns.find((c) => c.key === clientSort.key);
        if (!column?.sortValue) return rows;
        const value = column.sortValue;
        const factor = clientSort.dir === 'asc' ? 1 : -1;
        return [...rows].sort((a, b) => {
            const x = value(a);
            const y = value(b);
            return (
                (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id')) *
                factor
            );
        });
    }, [rows, columns, clientSort, serverSort]);

    const activeSort = serverSort ? { key: serverSort.key, dir: serverSort.dir } : clientSort;

    const toggle = (column: Column<T>) => {
        const dir = activeSort?.key === column.key && activeSort.dir === 'desc' ? 'asc' : 'desc';
        if (serverSort) serverSort.onSort(column.key, dir);
        else setClientSort({ key: column.key, dir });
    };

    const isSortable = (column: Column<T>) =>
        serverSort ? serverSort.sortable.includes(column.key) : !!column.sortValue;

    if (rows.length === 0) {
        return (
            <div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center text-sm text-neutral-500">
                {empty}
            </div>
        );
    }

    return (
        <div className={`relative overflow-auto rounded-lg border border-neutral-100 ${maxHeight}`}>
            <table className="w-full min-w-max border-separate border-spacing-0 text-left text-sm">
                <caption className="sr-only">{caption}</caption>
                <thead>
                    <tr>
                        {columns.map((column) => {
                            const sortable = isSortable(column);
                            const active = activeSort?.key === column.key;
                            const right = column.align === 'right';
                            return (
                                <th
                                    key={column.key}
                                    scope="col"
                                    aria-sort={
                                        active
                                            ? activeSort?.dir === 'asc'
                                                ? 'ascending'
                                                : 'descending'
                                            : sortable
                                              ? 'none'
                                              : undefined
                                    }
                                    className={`sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium whitespace-nowrap text-neutral-500 ${
                                        right ? 'text-right' : ''
                                    }`}
                                >
                                    {sortable ? (
                                        <button
                                            type="button"
                                            onClick={() => toggle(column)}
                                            className={`inline-flex items-center gap-1 rounded hover:text-ink focus-visible:outline-2 focus-visible:outline-ink ${
                                                right ? 'flex-row-reverse' : ''
                                            } ${active ? 'text-ink' : ''}`}
                                        >
                                            {column.label}
                                            {active ? (
                                                activeSort?.dir === 'asc' ? (
                                                    <IconArrowUp className="size-3" />
                                                ) : (
                                                    <IconArrowDown className="size-3" />
                                                )
                                            ) : (
                                                <span className="size-3" aria-hidden="true" />
                                            )}
                                        </button>
                                    ) : (
                                        column.label
                                    )}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sorted.map((row, index) => {
                        const rowClick = onRowClick && (isRowClickable?.(row) ?? true) ? onRowClick : undefined;
                        return (
                            <tr
                                key={rowKey(row, index)}
                                onClick={rowClick ? () => rowClick(row) : undefined}
                                onKeyDown={
                                    rowClick
                                        ? (event) => {
                                              if (
                                                  event.target === event.currentTarget &&
                                                  (event.key === 'Enter' || event.key === ' ')
                                              ) {
                                                  event.preventDefault();
                                                  rowClick(row);
                                              }
                                          }
                                        : undefined
                                }
                                tabIndex={rowClick ? 0 : undefined}
                                title={rowClick && rowActionLabel ? rowActionLabel(row) : undefined}
                                className={`group ${rowClick ? 'cursor-pointer hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink' : ''}`}
                            >
                                {columns.map((column) => (
                                    <td
                                        key={column.key}
                                        className={`border-b border-neutral-100 px-3 py-2 whitespace-nowrap group-last:border-b-0 ${
                                            column.align === 'right' ? 'text-right tabular-nums' : ''
                                        } ${column.className ?? ''}`}
                                    >
                                        {column.render(row)}
                                    </td>
                                ))}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
