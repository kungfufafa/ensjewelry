import { useState } from 'react';
import {
    Area,
    Bar,
    BarChart,
    CartesianGrid,
    ComposedChart,
    Line,
    ResponsiveContainer,
    Tooltip,
    type TooltipContentProps,
    XAxis,
    YAxis,
} from 'recharts';

import { formatAxis, formatBucket, formatBucketLong, formatNumber } from '@/lib/analytics-format';
import type { Granularity, MinutePoint, Trend, TrendPoint } from '@/types/analytics';

import { ACCENT, AXIS, COMPARISON, GRID, SERIES, TEXT_SECONDARY } from './palette';
import { ChartDataTable, EmptyState } from './ui';

export interface Series {
    key: string;
    name: string;
    color: string;
    /** Comparison series: dashed line, no fill. */
    dashed?: boolean;
    area?: boolean;
    /** Row key holding this series' own bucket date (comparison window). */
    dateKey?: string;
}

type Row = Record<string, string | number | null>;

const axisTick = { fill: TEXT_SECONDARY, fontSize: 11 };

export function Legend({ series }: { series: Series[] }) {
    return (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
            {series.map((s) => (
                <li key={s.key} className="flex items-center gap-1.5">
                    {s.area ? (
                        <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
                    ) : (
                        <svg aria-hidden="true" width="16" height="4" className="shrink-0">
                            <line
                                x1="1"
                                y1="2"
                                x2="15"
                                y2="2"
                                stroke={s.color}
                                strokeWidth={2}
                                strokeLinecap="round"
                                strokeDasharray={s.dashed ? '3 3' : undefined}
                            />
                        </svg>
                    )}
                    {s.name}
                </li>
            ))}
        </ul>
    );
}

function TooltipBox({
    title,
    rows,
}: {
    title: string;
    rows: { key: string; color: string; dashed?: boolean; value: string; name: string; note?: string }[];
}) {
    return (
        <div className="min-w-44 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs shadow-lg">
            <p className="mb-1.5 text-neutral-500">{title}</p>
            <ul className="flex flex-col gap-1">
                {rows.map((row) => (
                    <li key={row.key} className="flex items-center gap-2">
                        <svg aria-hidden="true" width="12" height="4" className="shrink-0">
                            <line
                                x1="1"
                                y1="2"
                                x2="11"
                                y2="2"
                                stroke={row.color}
                                strokeWidth={2}
                                strokeLinecap="round"
                                strokeDasharray={row.dashed ? '2 2' : undefined}
                            />
                        </svg>
                        <span className="font-semibold text-ink tabular-nums">{row.value}</span>
                        <span className="text-neutral-500">
                            {row.name}
                            {row.note && <span className="text-neutral-400"> · {row.note}</span>}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Line/area chart over time buckets, one y-axis, crosshair tooltip listing every series. */
export function TimeSeriesChart({
    data,
    series,
    granularity,
    stacked = false,
    height = 260,
    format = formatNumber,
}: {
    data: Row[];
    series: Series[];
    granularity: Granularity;
    stacked?: boolean;
    height?: number;
    format?: (value: number) => string;
}) {
    const renderTooltip = ({ active, payload }: TooltipContentProps) => {
        if (!active || !payload?.length) return null;
        const row = payload[0].payload as Row;
        const ordered = stacked ? [...series].reverse() : series;
        return (
            <TooltipBox
                title={formatBucketLong(String(row.date), granularity)}
                rows={ordered
                    .filter((s) => row[s.key] !== null && row[s.key] !== undefined)
                    .map((s) => ({
                        key: s.key,
                        color: s.color,
                        dashed: s.dashed,
                        value: format(Number(row[s.key])),
                        name: s.name,
                        note:
                            s.dateKey && row[s.dateKey]
                                ? formatBucketLong(String(row[s.dateKey]), granularity)
                                : undefined,
                    }))}
            />
        );
    };

    return (
        <div style={{ height }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis
                        dataKey="date"
                        tickFormatter={(value: string) => formatBucket(value, granularity)}
                        tick={axisTick}
                        tickLine={false}
                        axisLine={{ stroke: AXIS }}
                        minTickGap={24}
                        tickMargin={8}
                    />
                    <YAxis
                        tickFormatter={(value: number) => formatAxis(value)}
                        tick={axisTick}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                        width={44}
                    />
                    <Tooltip
                        content={renderTooltip}
                        cursor={{ stroke: AXIS, strokeWidth: 1 }}
                        isAnimationActive={false}
                    />
                    {series.map((s) =>
                        s.area ? (
                            <Area
                                key={s.key}
                                type="monotone"
                                dataKey={s.key}
                                name={s.name}
                                stackId={stacked ? 'stack' : undefined}
                                stroke={stacked ? '#ffffff' : s.color}
                                strokeWidth={stacked ? 1.5 : 2}
                                fill={s.color}
                                fillOpacity={stacked ? 0.8 : 0.1}
                                dot={false}
                                activeDot={{ r: 4, stroke: '#ffffff', strokeWidth: 2, fill: s.color }}
                                isAnimationActive={false}
                            />
                        ) : (
                            <Line
                                key={s.key}
                                type="monotone"
                                dataKey={s.key}
                                name={s.name}
                                stroke={s.color}
                                strokeWidth={2}
                                strokeDasharray={s.dashed ? '5 4' : undefined}
                                dot={false}
                                activeDot={{ r: 4, stroke: '#ffffff', strokeWidth: 2, fill: s.color }}
                                isAnimationActive={false}
                                connectNulls
                            />
                        ),
                    )}
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}

const TREND_METRICS: { key: keyof Omit<TrendPoint, 'date'>; label: string }[] = [
    { key: 'visitors', label: 'Pengunjung' },
    { key: 'sessions', label: 'Sesi' },
    { key: 'pageviews', label: 'Tampilan halaman' },
    { key: 'conversions', label: 'Konversi' },
];

/** Main trend with metric switcher; the comparison window is dashed and aligned by bucket index. */
export function TrendChart({ trend }: { trend: Trend }) {
    const [metric, setMetric] = useState<(typeof TREND_METRICS)[number]['key']>('visitors');
    const label = TREND_METRICS.find((m) => m.key === metric)?.label ?? '';
    const hasComparison = trend.comparison.length > 0;
    const data: Row[] = trend.points.map((point, i) => ({
        date: point.date,
        current: point[metric],
        previous: trend.comparison[i]?.[metric] ?? null,
        previousDate: trend.comparison[i]?.date ?? null,
    }));
    const series: Series[] = [
        { key: 'current', name: 'Periode ini', color: ACCENT, area: true },
        ...(hasComparison
            ? [{ key: 'previous', name: 'Pembanding', color: COMPARISON, dashed: true, dateKey: 'previousDate' }]
            : []),
    ];
    const total = trend.points.reduce((sum, point) => sum + point[metric], 0);
    const peak = trend.points.reduce<TrendPoint | null>(
        (best, point) => (!best || point[metric] > best[metric] ? point : best),
        null,
    );
    const empty = total === 0 && trend.comparison.every((point) => point[metric] === 0);

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                    role="group"
                    aria-label="Metrik tren"
                    className="inline-flex flex-wrap rounded-lg bg-neutral-100 p-0.5"
                >
                    {TREND_METRICS.map((m) => (
                        <button
                            key={m.key}
                            type="button"
                            aria-pressed={metric === m.key}
                            onClick={() => setMetric(m.key)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-ink ${
                                metric === m.key ? 'bg-white text-ink shadow-xs' : 'text-neutral-600 hover:text-ink'
                            }`}
                        >
                            {m.label}
                        </button>
                    ))}
                </div>
                {hasComparison && <Legend series={series} />}
            </div>
            {empty ? (
                <EmptyState />
            ) : (
                <>
                    <p className="sr-only">
                        {label}: total {formatNumber(total)}
                        {peak &&
                            peak[metric] > 0 &&
                            `, tertinggi ${formatNumber(peak[metric])} pada ${formatBucketLong(peak.date, trend.granularity)}`}
                        .
                    </p>
                    <TimeSeriesChart data={data} series={series} granularity={trend.granularity} />
                    <ChartDataTable
                        caption={`Tren ${label}`}
                        headers={['Waktu', 'Periode ini', ...(hasComparison ? ['Pembanding'] : [])]}
                        rows={data.map((row) => [
                            formatBucketLong(String(row.date), trend.granularity),
                            formatNumber(Number(row.current)),
                            ...(hasComparison
                                ? [row.previous === null ? '—' : formatNumber(Number(row.previous))]
                                : []),
                        ])}
                    />
                </>
            )}
        </div>
    );
}

/** Pageviews per minute, last 30 minutes. */
export function MinuteBars({ minutes }: { minutes: MinutePoint[] }) {
    const renderTooltip = ({ active, payload }: TooltipContentProps) => {
        if (!active || !payload?.length) return null;
        const row = payload[0].payload as MinutePoint;
        return (
            <TooltipBox
                title={`Pukul ${row.label.replace(':', '.')}`}
                rows={[{ key: 'pv', color: SERIES[0], value: formatNumber(row.pageviews), name: 'tampilan halaman' }]}
            />
        );
    };

    return (
        <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={minutes} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis
                        dataKey="label"
                        tick={axisTick}
                        tickLine={false}
                        axisLine={{ stroke: AXIS }}
                        interval="preserveStartEnd"
                        minTickGap={28}
                        tickFormatter={(value: string) => value.replace(':', '.')}
                    />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
                    <Tooltip content={renderTooltip} cursor={{ fill: 'rgba(0,0,0,0.04)' }} isAnimationActive={false} />
                    <Bar
                        dataKey="pageviews"
                        fill={SERIES[0]}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                        isAnimationActive={false}
                    />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
