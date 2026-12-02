import { useId } from 'react';

import { formatDelta } from '@/lib/analytics-format';
import type { Kpi } from '@/types/analytics';

import { ACCENT, COMPARISON } from './palette';
import { IconArrowDown, IconArrowUp, IconInfo } from './icons';

/** Minimal sparkline: the period in a muted line, the latest point in the accent. */
export function Sparkline({ series, label }: { series: number[]; label: string }) {
    if (series.length < 2) return <div className="h-8" aria-hidden="true" />;
    const width = 120;
    const height = 32;
    const max = Math.max(...series);
    const min = Math.min(...series, 0);
    const range = max - min || 1;
    const points = series.map((value, i) => {
        const x = (i / (series.length - 1)) * (width - 6) + 3;
        const y = height - 4 - ((value - min) / range) * (height - 8);
        return [x, y] as const;
    });
    const last = points[points.length - 1];

    return (
        <div className="relative h-8 w-full" role="img" aria-label={label}>
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="h-8 w-full"
                preserveAspectRatio="none"
                aria-hidden="true"
            >
                <polyline
                    points={points.map(([x, y]) => `${x},${y}`).join(' ')}
                    fill="none"
                    stroke={COMPARISON}
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <span
                aria-hidden="true"
                className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                style={{ left: `${(last[0] / width) * 100}%`, top: `${(last[1] / height) * 100}%`, background: ACCENT }}
            />
        </div>
    );
}

export function Delta({
    delta,
    invert = false,
    compact = false,
}: {
    delta: number | null;
    invert?: boolean;
    compact?: boolean;
}) {
    if (delta === null) {
        return <span className="text-xs text-neutral-400">{compact ? '—' : 'Tanpa pembanding'}</span>;
    }
    const up = delta > 0;
    const flat = delta === 0;
    const good = flat ? null : invert ? !up : up;
    const tone =
        good === null
            ? 'text-neutral-500 bg-neutral-100'
            : good
              ? 'text-emerald-800 bg-emerald-50'
              : 'text-red-700 bg-red-50';
    const Arrow = up ? IconArrowUp : IconArrowDown;

    return (
        <span
            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums ${tone}`}
        >
            {!flat && <Arrow className="size-3" />}
            {formatDelta(delta)}
            <span className="sr-only">{good === null ? ' (tetap)' : good ? ' (membaik)' : ' (memburuk)'}</span>
        </span>
    );
}

export default function KpiCard({
    label,
    kpi,
    format,
    definition,
    invert = false,
}: {
    label: string;
    kpi: Kpi;
    format: (value: number) => string;
    definition: string;
    /** Lower is better (bounce rate). */
    invert?: boolean;
}) {
    const tipId = useId();

    return (
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
            <div className="flex items-start justify-between gap-2">
                <h3 className="text-[13px] font-medium text-neutral-600">{label}</h3>
                <span className="group relative">
                    <button
                        type="button"
                        aria-describedby={tipId}
                        className="flex size-5 items-center justify-center rounded-full text-neutral-400 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                    >
                        <IconInfo className="size-4" />
                        <span className="sr-only">Definisi {label}</span>
                    </button>
                    <span
                        id={tipId}
                        role="tooltip"
                        className="pointer-events-none invisible absolute top-6 right-0 z-30 w-60 rounded-lg max-sm:fixed max-sm:inset-x-4 max-sm:top-auto max-sm:mt-6 max-sm:w-auto bg-ink px-3 py-2 text-xs leading-relaxed font-normal text-white opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
                    >
                        {definition}
                    </span>
                </span>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-ink">{format(kpi.value)}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {(kpi.delta !== null || kpi.previous === null) && <Delta delta={kpi.delta} invert={invert} />}
                {kpi.previous !== null && (
                    <span className="text-xs text-neutral-500">sebelumnya {format(kpi.previous)}</span>
                )}
            </div>
            <Sparkline series={kpi.series} label={`Tren ${label}`} />
        </div>
    );
}
