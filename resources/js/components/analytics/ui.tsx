import { Deferred } from '@inertiajs/react';
import type { ReactNode } from 'react';

export const EMPTY_TEXT = 'Belum ada data untuk periode ini';

export function PageHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
                {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
            </div>
            {actions}
        </div>
    );
}

export function Panel({
    title,
    description,
    actions,
    children,
    className = '',
    bodyClassName = 'p-4 sm:p-5',
}: {
    title?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    bodyClassName?: string;
}) {
    return (
        <section className={`min-w-0 rounded-xl border border-neutral-200 bg-white shadow-xs ${className}`}>
            {(title || actions) && (
                <header className="flex flex-wrap items-start justify-between gap-2 border-b border-neutral-100 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                        {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
                        {description && <p className="mt-0.5 text-xs text-neutral-500">{description}</p>}
                    </div>
                    {actions}
                </header>
            )}
            <div className={bodyClassName}>{children}</div>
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
        <div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center text-sm text-neutral-500">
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
    tone?: 'neutral' | 'brand' | 'green' | 'blue';
}) {
    const tones = {
        neutral: 'bg-neutral-100 text-neutral-700',
        brand: 'bg-orange-50 text-orange-800 ring-1 ring-orange-200',
        green: 'bg-emerald-50 text-emerald-800',
        blue: 'bg-sky-50 text-sky-800',
    };
    return (
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>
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

export const inputClass =
    'block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-ink shadow-xs outline-none transition placeholder:text-neutral-400 focus:border-ink focus:ring-3 focus:ring-ink/10 aria-invalid:border-red-500';

export const selectClass =
    'block rounded-lg border border-neutral-300 bg-white py-1.5 pr-8 pl-3 text-sm text-ink shadow-xs outline-none transition focus:border-ink focus:ring-3 focus:ring-ink/10';

export const buttonClass =
    'inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-ink shadow-xs transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50';

export const primaryButtonClass =
    'inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-ink shadow-xs transition hover:bg-[#ff7a26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60';
