import { Deferred, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { IconChevronRight } from './icons';

export const EMPTY_TEXT = 'Belum ada data untuk periode ini';

export function PageHeader({
    title,
    description,
    actions,
    breadcrumbs,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    /** The pages above this one, as links; the page itself comes last without one. */
    breadcrumbs?: { label: string; href?: string }[];
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
                {breadcrumbs && (
                    <nav aria-label="Breadcrumb" className="mb-2">
                        <ol className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                            {breadcrumbs.map((crumb, index) => (
                                <li key={crumb.label} className="flex items-center gap-2">
                                    {index > 0 && (
                                        <IconChevronRight aria-hidden="true" className="size-3.5 text-ink-muted" />
                                    )}
                                    {crumb.href ? (
                                        <Link
                                            href={crumb.href}
                                            className="rounded transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                        >
                                            {crumb.label}
                                        </Link>
                                    ) : (
                                        <span aria-current="page" className="text-ink-secondary">
                                            {crumb.label}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ol>
                    </nav>
                )}
                <h1 className="text-2xl font-medium text-balance text-ink sm:text-[28px] sm:leading-[1.15]">{title}</h1>
                {description && <p className="mt-1 text-sm text-ink-secondary">{description}</p>}
            </div>
            {actions}
        </div>
    );
}

export function Panel({
    title,
    description,
    actions,
    icon,
    count,
    surface = 'card',
    children,
    className = '',
    bodyClassName,
}: {
    title?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    icon?: ReactNode;
    count?: number;
    surface?: 'card' | 'well';
    children: ReactNode;
    className?: string;
    bodyClassName?: string;
}) {
    const isWell = surface === 'well';
    const shell = isWell
        ? 'rounded-2xl border border-ink/[0.08] bg-well/70'
        : 'rounded-2xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]';
    const resolvedBodyClass = bodyClassName ?? (isWell ? 'p-2' : 'p-4 sm:p-5');

    return (
        <section className={`min-w-0 ${shell} ${className}`}>
            {(title || actions || icon || count !== undefined) && (
                <header
                    className={`flex items-start justify-between gap-3 ${isWell ? 'px-4 pt-3 pb-1' : 'px-4 pt-4 sm:px-5'}`}
                >
                    <div className="min-w-0 flex-1">
                        {title && (
                            <h2 className="flex items-center gap-2 text-sm font-medium text-ink">
                                {icon && <span className="shrink-0 text-ink-muted">{icon}</span>}
                                <span className="truncate">{title}</span>
                                {count !== undefined && (
                                    <span className="text-xs font-normal text-ink-muted tabular-nums">{count}</span>
                                )}
                            </h2>
                        )}
                        {description && <p className="mt-1 text-xs text-ink-muted">{description}</p>}
                    </div>
                    {actions && <div className="shrink-0">{actions}</div>}
                </header>
            )}
            <div className={resolvedBodyClass}>{children}</div>
        </section>
    );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
    return <div aria-hidden="true" className={`animate-pulse rounded-md bg-neutral-100 ${className}`} />;
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
    return (
        <div role="status" aria-label="Memuat data" className="flex flex-col gap-3">
            {Array.from({ length: rows }, (_, i) => (
                <Skeleton key={i} className="h-5 w-full" />
            ))}
        </div>
    );
}

export function SkeletonChart({ height = 260 }: { height?: number }) {
    return (
        <div role="status" aria-label="Memuat grafik" style={{ height }} className="flex items-end gap-2 pt-6">
            {Array.from({ length: 14 }, (_, i) => (
                <Skeleton key={i} className="w-full" />
            ))}
            <span className="sr-only">Memuat grafik</span>
        </div>
    );
}

export function EmptyState({ children = EMPTY_TEXT }: { children?: ReactNode }) {
    return (
        <div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-ink/10 bg-canvas px-4 py-8 text-center text-sm text-ink-muted">
            {children}
        </div>
    );
}

export function Rescue() {
    return (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            Bagian ini gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </div>
    );
}

/** Deferred block with a skeleton while loading and an error note when the server rescued it. */
export function DeferredBlock({
    data,
    fallback = <SkeletonRows />,
    children,
}: {
    data: string | string[];
    fallback?: ReactNode;
    children: () => ReactNode;
}) {
    return (
        <Deferred data={data} fallback={fallback} rescue={<Rescue />}>
            {children}
        </Deferred>
    );
}

export function Badge({
    children,
    tone = 'neutral',
}: {
    children: ReactNode;
    tone?: 'neutral' | 'brand' | 'green' | 'red' | 'blue';
}) {
    const tones = {
        neutral: 'bg-well text-ink-secondary ring-1 ring-inset ring-ink/[0.06]',
        brand: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-500/20',
        green: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15',
        red: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15',
        blue: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/15',
    };
    return (
        <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
            {children}
        </span>
    );
}

/** Data table view behind a chart, so no value is reachable only by hovering. */
export function ChartDataTable({
    caption,
    headers,
    rows,
}: {
    caption: string;
    headers: string[];
    rows: (string | number)[][];
}) {
    return (
        <details className="group mt-3 text-sm">
            <summary className="cursor-pointer text-xs font-medium text-neutral-500 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                Tampilkan tabel data
            </summary>
            <div className="relative mt-2 max-h-72 overflow-auto rounded-lg border border-neutral-100">
                <table className="w-full text-left text-xs">
                    <caption className="sr-only">{caption}</caption>
                    <thead className="sticky top-0 bg-neutral-50 text-neutral-500">
                        <tr>
                            {headers.map((header, i) => (
                                <th
                                    key={header}
                                    scope="col"
                                    className={`px-3 py-2 font-medium ${i > 0 ? 'text-right' : ''}`}
                                >
                                    {header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                        {rows.map((row, r) => (
                            <tr key={r}>
                                {row.map((cell, i) => (
                                    <td key={i} className={`px-3 py-1.5 ${i > 0 ? 'text-right tabular-nums' : ''}`}>
                                        {cell}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}

const fieldDisabled =
    'disabled:cursor-not-allowed disabled:border-ink/8 disabled:bg-neutral-50 disabled:text-neutral-500 disabled:hover:border-ink/8';

export const inputClass = `block h-9 w-full min-w-0 rounded-lg border border-ink/12 bg-white px-3 text-sm text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] outline-none transition-[color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-ink-muted hover:border-ink/20 focus:border-ink/40 focus:ring-3 focus:ring-ink/8 aria-invalid:border-red-500 motion-reduce:transition-none ${fieldDisabled}`;

/** Native date/time inputs: keeps the browser's calendar control, tabular digits, never a drawn chevron. */
export const dateInputClass = `${inputClass} tabular-nums [color-scheme:light] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60 [&::-webkit-calendar-picker-indicator]:hover:opacity-100 [&::-webkit-datetime-edit]:p-0`;

// Same shape as IconChevronDown, neutral-400; drawn as a background so the native arrow (and its gutter) goes away.
/** The drawn chevron every custom select uses (appearance-none removes the native one). */
export const selectChevron = `bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%20fill='none'%20stroke='%23a3a3a3'%20stroke-width='2'%20stroke-linecap='round'%20stroke-linejoin='round'%3E%3Cpath%20d='m6%209%206%206%206-6'/%3E%3C/svg%3E")] bg-[length:14px] bg-[position:right_0.625rem_center] bg-no-repeat`;

export const selectClass = `block h-9 max-w-full min-w-0 appearance-none truncate rounded-lg border border-ink/12 bg-white ${selectChevron} pr-8 pl-3 text-sm text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] outline-none transition-[color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ink/20 focus:border-ink/40 focus:ring-3 focus:ring-ink/8 motion-reduce:transition-none ${fieldDisabled}`;

/** A small select for chart settings inside a panel header (interval, metric), quieter than a report filter. */
export const compactSelectClass = `block h-8 max-w-full min-w-0 appearance-none truncate rounded-lg border border-ink/8 bg-white ${selectChevron} pr-7 pl-2.5 text-xs text-ink-secondary outline-none transition-[color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ink/20 hover:text-ink focus:border-ink/40 focus:ring-3 focus:ring-ink/8 motion-reduce:transition-none ${fieldDisabled}`;

export const buttonClass =
    'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-ink/12 bg-white px-3 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-[color,background-color,border-color,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ink/20 hover:bg-canvas active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-ink/8 disabled:bg-neutral-50 disabled:text-neutral-400 disabled:hover:border-ink/8 disabled:hover:bg-neutral-50 disabled:active:scale-100';

export const dangerButtonClass =
    'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-sm font-medium text-white transition-[color,background-color,border-color,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-red-700 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 motion-reduce:transition-none disabled:cursor-not-allowed disabled:bg-red-300 disabled:active:scale-100';

export const primaryButtonClass =
    'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-ink px-3.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-[color,background-color,border-color,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-ink/90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-400 disabled:hover:bg-neutral-100 disabled:active:scale-100';
