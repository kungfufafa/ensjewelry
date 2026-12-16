import { Link, router } from '@inertiajs/react';
import { type MouseEvent, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { IconArrowDown, IconArrowUp } from './icons';
import { EMPTY_TEXT, EmptyState } from './ui';

/** Hide a column while the table's own width (not the viewport) is below this breakpoint: sm 640, md 768, lg 1024, xl 1280px. */
export type HideBelow = 'sm' | 'md' | 'lg' | 'xl';

export interface Column<T> {
    key: string;
    label: string;
    render: (row: T) => ReactNode;
    align?: 'left' | 'right';
    /** Client-side sort value; columns without one (and without server sort) aren't sortable. */
    sortValue?: (row: T) => number | string;
    /** First direction on click; defaults to asc for text columns and desc for numbers. */
    defaultDir?: 'asc' | 'desc';
    /** Secondary columns drop out when the table is narrower than this breakpoint (header and cells). */
    hideBelow?: HideBelow;
    /** Plain text for the first column's tooltip when its content is truncated; string renders are used as-is. */
    title?: (row: T) => string;
    /** First column only: overrides the default max width (`max-w-40 @sm:max-w-56 @xl:max-w-80`). */
    maxWidth?: string;
    className?: string;
}

export interface ServerSort {
    key: string;
    dir: 'asc' | 'desc';
    sortable: string[];
    onSort: (key: string, dir: 'asc' | 'desc') => void;
}

// Literal class names so Tailwind picks them up; container queries measure the table wrapper.
const HIDE_BELOW: Record<HideBelow, string> = {
    sm: '@max-[40rem]:hidden',
    md: '@max-[48rem]:hidden',
    lg: '@max-[64rem]:hidden',
    xl: '@max-[80rem]:hidden',
};

const FIRST_MAX_WIDTH = 'max-w-40 @sm:max-w-56 @xl:max-w-80';

const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [role="button"]';

const rowControlClass =
    'block max-w-full rounded text-left text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

export default function DataTable<T>({
    rows,
    columns,
    rowKey,
    caption,
    onRowClick,
    rowHref,
    isRowClickable,
    isRowHighlighted,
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
    /** Row action (e.g. a drill-down filter). The first cell becomes a real button; the rest of the row stays clickable by mouse. */
    onRowClick?: (row: T) => void;
    /** Navigation rows: the first cell becomes a real link (new tab, middle click work). Takes precedence over onRowClick. */
    rowHref?: (row: T) => string | null | undefined;
    /** Rows that do nothing on click get no control or pointer affordance. Defaults to every row. */
    isRowClickable?: (row: T) => boolean;
    /** Subtle warm highlight for notable rows (such as conversions). */
    isRowHighlighted?: (row: T) => boolean;
    /** Accessible name of the row's button or link, e.g. "Filter kanal Langsung". */
    rowActionLabel?: (row: T) => string;
    serverSort?: ServerSort;
    defaultSort?: { key: string; dir: 'asc' | 'desc' };
    empty?: ReactNode;
    maxHeight?: string;
}) {
    const [clientSort, setClientSort] = useState(defaultSort ?? null);
    const scrollerRef = useRef<HTMLDivElement>(null);
    const tableRef = useRef<HTMLTableElement>(null);
    const [edges, setEdges] = useState({ left: false, right: false });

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
                (typeof x === 'number' && typeof y === 'number'
                    ? x - y
                    : String(x).localeCompare(String(y), 'id', { sensitivity: 'base', numeric: true })) * factor
            );
        });
    }, [rows, columns, clientSort, serverSort]);

    const hasRows = rows.length > 0;

    // Edge cues follow the real overflow: on scroll, on resize of the wrapper, and when columns appear or drop out.
    useLayoutEffect(() => {
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const update = () => {
            const max = scroller.scrollWidth - scroller.clientWidth;
            const left = scroller.scrollLeft > 1;
            const right = max > 1 && scroller.scrollLeft < max - 1;
            setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
        };
        update();
        scroller.addEventListener('scroll', update, { passive: true });
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        observer?.observe(scroller);
        if (tableRef.current) observer?.observe(tableRef.current);
        return () => {
            scroller.removeEventListener('scroll', update);
            observer?.disconnect();
        };
    }, [hasRows]);

    const activeSort = serverSort ? { key: serverSort.key, dir: serverSort.dir } : clientSort;

    const firstDir = (column: Column<T>): 'asc' | 'desc' => {
        if (column.defaultDir) return column.defaultDir;
        const sample = rows[0];
        return sample !== undefined && typeof column.sortValue?.(sample) === 'string' ? 'asc' : 'desc';
    };

    const toggle = (column: Column<T>) => {
        const active = activeSort?.key === column.key;
        const dir = active ? (activeSort.dir === 'desc' ? 'asc' : 'desc') : firstDir(column);
        if (serverSort) serverSort.onSort(column.key, dir);
        else setClientSort({ key: column.key, dir });
    };

    const isSortable = (column: Column<T>) =>
        serverSort ? serverSort.sortable.includes(column.key) : !!column.sortValue;

    if (!hasRows) return <EmptyState>{empty}</EmptyState>;

    const overflowing = edges.left || edges.right;

    return (
        // Isolated so the sticky header's z-index stays inside the table and never rides over the sticky filter bar.
        <div className="@container relative isolate">
            <div
                ref={scrollerRef}
                role="region"
                aria-label={caption}
                tabIndex={overflowing ? 0 : undefined}
                className={`overflow-auto overscroll-x-contain rounded-xl border border-ink/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${maxHeight}`}
            >
                <table ref={tableRef} className="w-full min-w-max border-separate border-spacing-0 text-left text-sm">
                    <caption className="sr-only">{caption}</caption>
                    <thead>
                        <tr>
                            {columns.map((column, index) => {
                                const sortable = isSortable(column);
                                const active = activeSort?.key === column.key;
                                const right = column.align === 'right';
                                const first = index === 0;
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
                                        className={`sticky top-0 border-b border-ink/8 bg-canvas px-3 py-2.5 text-xs font-medium whitespace-nowrap text-ink-muted ${
                                            first ? `left-0 z-20 ${stickyEdge(edges.left)}` : 'z-10'
                                        } ${right ? 'text-right' : ''} ${
                                            column.hideBelow && !first ? HIDE_BELOW[column.hideBelow] : ''
                                        }`}
                                    >
                                        {sortable ? (
                                            <button
                                                type="button"
                                                onClick={() => toggle(column)}
                                                className={`inline-flex items-center gap-1 rounded transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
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
                            const enabled = isRowClickable?.(row) ?? true;
                            const highlighted = isRowHighlighted?.(row) ?? false;
                            const href = enabled && rowHref ? rowHref(row) || undefined : undefined;
                            const action = enabled && !href && onRowClick ? onRowClick : undefined;
                            const clickable = !!href || !!action;
                            const label = clickable && rowActionLabel ? rowActionLabel(row) : undefined;

                            const onClick = clickable
                                ? (event: MouseEvent<HTMLTableRowElement>) => {
                                      // The row's own control (and any other control in a cell) handles its click.
                                      const target = event.target as HTMLElement;
                                      if (target.closest(INTERACTIVE)) return;
                                      // Selecting text in a cell shouldn't navigate or filter.
                                      if (window.getSelection()?.toString()) return;
                                      if (href) {
                                          if (event.metaKey || event.ctrlKey || event.shiftKey) {
                                              window.open(href, '_blank', 'noopener');
                                          } else {
                                              router.visit(href);
                                          }
                                      } else {
                                          action?.(row);
                                      }
                                  }
                                : undefined;

                            return (
                                <tr
                                    key={rowKey(row, index)}
                                    onClick={onClick}
                                    className={`group ${highlighted ? 'bg-orange-50/50' : ''} ${
                                        clickable
                                            ? highlighted
                                                ? 'cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-orange-50/80 focus-within:bg-orange-50/80 motion-reduce:transition-none'
                                                : 'cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-canvas focus-within:bg-well/70 motion-reduce:transition-none'
                                            : ''
                                    }`}
                                >
                                    {columns.map((column, cellIndex) => {
                                        const first = cellIndex === 0;
                                        const right = column.align === 'right';
                                        const content = column.render(row);
                                        if (!first) {
                                            return (
                                                <td
                                                    key={column.key}
                                                    className={`border-b border-ink/[0.06] px-3 py-2 whitespace-nowrap group-last:border-b-0 ${
                                                        right ? 'text-right tabular-nums' : ''
                                                    } ${column.hideBelow ? HIDE_BELOW[column.hideBelow] : ''} ${
                                                        column.className ?? ''
                                                    }`}
                                                >
                                                    {content}
                                                </td>
                                            );
                                        }

                                        const title =
                                            column.title?.(row) ?? (typeof content === 'string' ? content : undefined);
                                        const inner = (
                                            <span
                                                className={`block truncate ${column.maxWidth ?? FIRST_MAX_WIDTH}`}
                                                title={title}
                                            >
                                                {content}
                                            </span>
                                        );

                                        return (
                                            <th
                                                key={column.key}
                                                scope="row"
                                                className={`sticky left-0 z-[1] border-b border-ink/[0.06] px-3 py-2 text-left font-normal whitespace-nowrap group-last:border-b-0 ${
                                                    highlighted ? 'bg-orange-50/50' : 'bg-white'
                                                } ${
                                                    clickable
                                                        ? highlighted
                                                            ? 'transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within:bg-orange-50/80 group-hover:bg-orange-50/80 motion-reduce:transition-none'
                                                            : 'transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within:bg-well/70 group-hover:bg-canvas motion-reduce:transition-none'
                                                        : ''
                                                } ${stickyEdge(edges.left)} ${right ? 'text-right tabular-nums' : ''} ${
                                                    column.className ?? ''
                                                }`}
                                            >
                                                {href ? (
                                                    <Link href={href} aria-label={label} className={rowControlClass}>
                                                        {inner}
                                                    </Link>
                                                ) : action ? (
                                                    <button
                                                        type="button"
                                                        aria-label={label}
                                                        onClick={() => action(row)}
                                                        className={rowControlClass}
                                                    >
                                                        {inner}
                                                    </button>
                                                ) : (
                                                    inner
                                                )}
                                            </th>
                                        );
                                    })}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {/* Fades out the clipped edge while more columns sit offscreen on the right. */}
            <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-px right-px w-10 rounded-r-lg bg-linear-to-l from-white to-white/0 transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    edges.right ? 'opacity-100' : 'opacity-0'
                }`}
            />
        </div>
    );
}

/** Hairline plus a soft fall-off on the sticky column's right edge, shown only once the table is scrolled sideways. */
function stickyEdge(scrolled: boolean): string {
    return `before:pointer-events-none before:absolute before:inset-y-0 before:right-0 before:w-px before:bg-ink/8 after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-2 after:bg-linear-to-r after:from-ink/6 after:to-ink/0 before:transition-opacity after:transition-opacity before:duration-150 after:duration-150 motion-reduce:before:transition-none motion-reduce:after:transition-none ${
        scrolled ? 'before:opacity-100 after:opacity-100' : 'before:opacity-0 after:opacity-0'
    }`;
}
