import type { ReactNode } from 'react';

import { formatDuration, formatNumber, formatPercent } from '@/lib/analytics-format';
import type { DimensionRow, Metrics, NewVsReturning } from '@/types/analytics';

import type { Column } from './DataTable';
import { useDrillDown } from './filters';
import { SERIES, loyaltyColor } from './palette';
import { EmptyState } from './ui';

export interface BarItem {
    key: string;
    label: ReactNode;
    /** Plain-text label for titles and accessible names. */
    text: string;
    value: number;
    share: number;
    /** Drill-down value; rows without one aren't clickable. */
    filter?: string;
    color?: string;
    meta?: ReactNode;
}

/** Ranked list with thin share bars; rows narrow every report to their segment when a filter param is given. */
export function BarList({
    items,
    param,
    valueLabel = 'sesi',
    format = formatNumber,
    limit = 8,
}: {
    items: BarItem[];
    param?: string;
    valueLabel?: string;
    format?: (value: number) => string;
    limit?: number;
}) {
    const drill = useDrillDown(param);
    if (items.length === 0) return <EmptyState />;
    const shown = items.slice(0, limit);
    const max = Math.max(...shown.map((item) => item.share), 0.0001);

    return (
        <ul className="flex flex-col gap-1">
            {shown.map((item) => {
                const clickable = !!param && !!item.filter;
                const body = (
                    <>
                        <span className="flex items-baseline justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
                                {item.color && (
                                    <span
                                        aria-hidden="true"
                                        className="size-2 shrink-0 rounded-full"
                                        style={{ background: item.color }}
                                    />
                                )}
                                <span className="truncate">{item.label}</span>
                                {item.meta}
                            </span>
                            <span className="shrink-0 text-sm tabular-nums">
                                <span className="font-medium text-ink">{format(item.value)}</span>
                                <span className="ml-2 inline-block w-12 text-right text-xs text-neutral-500">
                                    {formatPercent(item.share)}
                                </span>
                            </span>
                        </span>
                        <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full rounded-full bg-neutral-100">
                            <span
                                className="block h-1.5 rounded-full"
                                style={{
                                    width: `${Math.max((item.share / max) * 100, 1.5)}%`,
                                    background: item.color ?? SERIES[0],
                                }}
                            />
                        </span>
                    </>
                );
                return (
                    <li key={item.key}>
                        {clickable ? (
                            <button
                                type="button"
                                onClick={() => drill(item.filter!)}
                                title={`Filter: ${item.text}`}
                                aria-label={`${item.text}: ${format(item.value)} ${valueLabel}, ${formatPercent(item.share)}. Terapkan sebagai filter`}
                                className="block w-full rounded-lg px-2 py-1.5 text-left transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                {body}
                            </button>
                        ) : (
                            <div className="px-2 py-1.5">{body}</div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

export function dimensionItems(
    rows: DimensionRow[],
    label: (row: DimensionRow) => ReactNode = (row) => row.label || row.value || '(tidak diketahui)',
    color?: (row: DimensionRow) => string,
): BarItem[] {
    return rows.map((row) => {
        const rendered = label(row);
        return {
            key: row.value,
            label: rendered,
            text: typeof rendered === 'string' ? rendered : row.label || row.value,
            value: row.sessions,
            share: row.share,
            filter: row.value || undefined,
            color: color?.(row),
        };
    });
}

/** Tall segmented bar for a part-to-whole split (≤ 6 parts); legend below names every part. */
export function SegmentedBar({
    parts,
    label,
}: {
    parts: { key: string; label: string; value: number; share: number; color: string }[];
    label: string;
}) {
    const visible = parts.filter((part) => part.value > 0);
    if (visible.length === 0) return <EmptyState />;

    return (
        <div className="flex flex-col gap-3">
            <div
                role="img"
                aria-label={`${label}: ${visible.map((p) => `${p.label} ${formatPercent(p.share)}`).join(', ')}`}
                className="flex h-7 w-full gap-0.5"
            >
                {visible.map((part) => (
                    <div
                        key={part.key}
                        title={`${part.label}: ${formatNumber(part.value)} (${formatPercent(part.share)})`}
                        className="flex h-full min-w-1 items-center overflow-hidden rounded px-2 text-xs font-semibold text-white"
                        style={{ width: `${part.share * 100}%`, background: part.color }}
                    >
                        {part.share >= 0.12 && <span className="whitespace-nowrap">{formatPercent(part.share)}</span>}
                    </div>
                ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-neutral-600">
                {parts.map((part) => (
                    <li key={part.key} className="flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="size-2.5 rounded-[3px]"
                            style={{ background: part.color }}
                        />
                        <span>{part.label}</span>
                        <span className="font-medium text-ink tabular-nums">{formatNumber(part.value)}</span>
                        {part.share < 0.12 && <span className="tabular-nums">({formatPercent(part.share)})</span>}
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** The standard metric columns for any row carrying `Metrics`. */
export function metricColumns<T extends Metrics>(options: { conversions?: boolean } = {}): Column<T>[] {
    const columns: Column<T>[] = [
        {
            key: 'sessions',
            label: 'Sesi',
            align: 'right',
            render: (r) => formatNumber(r.sessions),
            sortValue: (r) => r.sessions,
        },
        {
            key: 'visitors',
            label: 'Pengunjung',
            align: 'right',
            render: (r) => formatNumber(r.visitors),
            sortValue: (r) => r.visitors,
        },
        {
            key: 'pageviews',
            label: 'Tampilan',
            align: 'right',
            render: (r) => formatNumber(r.pageviews),
            sortValue: (r) => r.pageviews,
        },
        {
            key: 'engagementRate',
            label: 'Engagement',
            align: 'right',
            render: (r) => formatPercent(r.engagementRate),
            sortValue: (r) => r.engagementRate,
        },
        {
            key: 'bounceRate',
            label: 'Bounce',
            align: 'right',
            render: (r) => formatPercent(r.bounceRate),
            sortValue: (r) => r.bounceRate,
        },
        {
            key: 'avgDurationMs',
            label: 'Durasi rata-rata',
            align: 'right',
            render: (r) => formatDuration(r.avgDurationMs),
            sortValue: (r) => r.avgDurationMs,
        },
    ];
    if (options.conversions !== false) {
        columns.push(
            {
                key: 'conversions',
                label: 'Konversi',
                align: 'right',
                render: (r) => formatNumber(r.conversions),
                sortValue: (r) => r.conversions,
            },
            {
                key: 'conversionRate',
                label: 'Tingkat konversi',
                align: 'right',
                render: (r) => formatPercent(r.conversionRate),
                sortValue: (r) => r.conversionRate,
            },
        );
    }
    columns.push({
        key: 'share',
        label: 'Porsi',
        align: 'right',
        render: (r) => <ShareCell share={r.share} />,
        sortValue: (r) => r.share,
    });
    return columns;
}

export function ShareCell({ share }: { share: number }) {
    return (
        <span className="inline-flex items-center justify-end gap-2">
            <span aria-hidden="true" className="hidden h-1.5 w-14 rounded-full bg-neutral-100 sm:block">
                <span
                    className="block h-1.5 rounded-full"
                    style={{ width: `${Math.min(share, 1) * 100}%`, background: SERIES[0] }}
                />
            </span>
            <span className="w-12 text-right">{formatPercent(share)}</span>
        </span>
    );
}

export function LoyaltySplit({ data }: { data: NewVsReturning }) {
    return (
        <SegmentedBar
            label="Sesi pengunjung baru dan kembali"
            parts={[
                {
                    key: 'new',
                    label: 'Baru',
                    value: data.new.sessions,
                    share: data.new.share,
                    color: loyaltyColor('new'),
                },
                {
                    key: 'returning',
                    label: 'Kembali',
                    value: data.returning.sessions,
                    share: data.returning.share,
                    color: loyaltyColor('returning'),
                },
            ]}
        />
    );
}
