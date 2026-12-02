import { usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { formatRange } from '@/lib/analytics-format';
import type { Compare, ExportReport, GranularityMode, Period } from '@/types/analytics';

import { SEGMENTS, VISITOR_TYPES, exportUrl, segmentValueLabel, useReportFilters } from './filters';
import { IconChevronDown, IconClose, IconDownload, IconPlus } from './icons';
import { buttonClass, primaryButtonClass, selectClass } from './ui';

const PERIODS: { value: Period; label: string }[] = [
    { value: 'today', label: 'Hari ini' },
    { value: 'yesterday', label: 'Kemarin' },
    { value: '7d', label: '7 hari terakhir' },
    { value: '28d', label: '28 hari terakhir' },
    { value: '30d', label: '30 hari terakhir' },
    { value: '90d', label: '90 hari terakhir' },
    { value: '12m', label: '12 bulan terakhir' },
    { value: 'mtd', label: 'Bulan ini' },
    { value: 'ytd', label: 'Tahun ini' },
    { value: 'custom', label: 'Rentang khusus' },
];

const COMPARES: { value: Compare; label: string }[] = [
    { value: 'previous', label: 'Periode sebelumnya' },
    { value: 'year', label: 'Tahun lalu' },
    { value: 'none', label: 'Tanpa pembanding' },
];

const GRANULARITIES: { value: GranularityMode; label: string }[] = [
    { value: 'auto', label: 'Otomatis' },
    { value: 'hour', label: 'Per jam' },
    { value: 'day', label: 'Harian' },
    { value: 'week', label: 'Mingguan' },
    { value: 'month', label: 'Bulanan' },
];

export const EXPORT_REPORTS: { value: ExportReport; label: string }[] = [
    { value: 'overview', label: 'Ringkasan harian' },
    { value: 'channels', label: 'Kanal' },
    { value: 'sources', label: 'Sumber / medium' },
    { value: 'campaigns', label: 'Kampanye' },
    { value: 'pages', label: 'Halaman' },
    { value: 'events', label: 'Interaksi' },
    { value: 'visitors', label: 'Pengunjung' },
    { value: 'sessions', label: 'Sesi' },
];

function daysBetween(from: string, to: string): number {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

/** A dropdown built on <details>, closed on outside click and Escape. */
export function Popover({
    label,
    children,
    align = 'right',
    icon,
}: {
    label: ReactNode;
    children: (close: () => void) => ReactNode;
    align?: 'left' | 'right';
    icon?: ReactNode;
}) {
    const ref = useRef<HTMLDetailsElement>(null);
    const close = () => {
        if (ref.current) ref.current.open = false;
    };

    useEffect(() => {
        const onPointer = (event: PointerEvent) => {
            if (ref.current?.open && !ref.current.contains(event.target as Node)) close();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && ref.current?.open) {
                close();
                ref.current.querySelector('summary')?.focus();
            }
        };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, []);

    return (
        <details ref={ref} className="relative">
            <summary className={`${buttonClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                {icon}
                {label}
                <IconChevronDown className="size-3.5 text-neutral-400" />
            </summary>
            <div
                className={`z-40 mt-1.5 max-sm:fixed max-sm:inset-x-4 sm:absolute sm:top-full sm:w-72 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg ${
                    align === 'right' ? 'sm:right-0' : 'sm:left-0'
                }`}
            >
                {children(close)}
            </div>
        </details>
    );
}

function ExportMenu() {
    const { filters } = useReportFilters();
    return (
        <Popover label="Ekspor" icon={<IconDownload className="size-4 text-neutral-500" />}>
            {() => (
                <div className="max-h-[60vh] overflow-y-auto">
                    <p className="px-2.5 pt-1.5 pb-2 text-xs text-neutral-500">
                        Unduh laporan dengan filter yang aktif.
                    </p>
                    <ul className="flex flex-col">
                        {EXPORT_REPORTS.map((report) => (
                            <li
                                key={report.value}
                                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-neutral-50"
                            >
                                <span className="text-sm text-ink">{report.label}</span>
                                <span className="flex gap-1">
                                    {(['csv', 'xlsx'] as const).map((format) => (
                                        <a
                                            key={format}
                                            href={exportUrl(filters, report.value, format)}
                                            download
                                            className="rounded-md border border-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-700 uppercase hover:border-neutral-400 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                            aria-label={`Unduh ${report.label} sebagai ${format.toUpperCase()}`}
                                        >
                                            {format}
                                        </a>
                                    ))}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Popover>
    );
}

function SegmentAdder() {
    const { filters, options, apply } = useReportFilters();
    const available = SEGMENTS.filter((segment) => segment.key !== 'landing' && !filters[segment.key]);
    const [dimension, setDimension] = useState(available[0]?.param ?? '');
    const definition = SEGMENTS.find((segment) => segment.param === dimension) ?? available[0];
    const choices =
        definition?.key === 'visitorType'
            ? VISITOR_TYPES
            : definition?.options
              ? (options?.[definition.options] ?? []).map((choice) => ({
                    value: choice.value,
                    label: segmentValueLabel(definition, choice.value, options),
                }))
              : [];
    const [value, setValue] = useState('');

    if (available.length === 0) return null;

    return (
        <Popover label="Segmen" align="left" icon={<IconPlus className="size-4 text-neutral-500" />}>
            {(close) => (
                <form
                    className="flex flex-col gap-3 p-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!definition || !value) return;
                        apply({ [definition.param]: value });
                        setValue('');
                        close();
                    }}
                >
                    <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
                        Dimensi
                        <select
                            className={`${selectClass} w-full`}
                            value={definition?.param}
                            onChange={(event) => {
                                setDimension(event.target.value);
                                setValue('');
                            }}
                        >
                            {available.map((segment) => (
                                <option key={segment.param} value={segment.param}>
                                    {segment.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
                        Nilai
                        <select
                            className={`${selectClass} w-full`}
                            value={value}
                            onChange={(event) => setValue(event.target.value)}
                            disabled={choices.length === 0}
                        >
                            <option value="">
                                {choices.length === 0 ? 'Tidak ada nilai di periode ini' : 'Pilih…'}
                            </option>
                            {choices.map((choice) => (
                                <option key={choice.value} value={choice.value}>
                                    {choice.label || '(kosong)'}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button type="submit" className={primaryButtonClass} disabled={!value}>
                        Terapkan segmen
                    </button>
                </form>
            )}
        </Popover>
    );
}

function CustomRange({ from, to, onApply }: { from: string; to: string; onApply: (from: string, to: string) => void }) {
    const [start, setStart] = useState(from);
    const [end, setEnd] = useState(to);
    useEffect(() => {
        setStart(from);
        setEnd(to);
    }, [from, to]);
    const invalid = !start || !end || start > end;

    return (
        <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
                event.preventDefault();
                if (!invalid) onApply(start, end);
            }}
        >
            <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
                Dari
                <input
                    type="date"
                    className={selectClass}
                    value={start}
                    max={end || undefined}
                    onChange={(e) => setStart(e.target.value)}
                    required
                />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
                Sampai
                <input
                    type="date"
                    className={selectClass}
                    value={end}
                    min={start || undefined}
                    onChange={(e) => setEnd(e.target.value)}
                    required
                />
            </label>
            <button type="submit" className={buttonClass} disabled={invalid}>
                Terapkan
            </button>
        </form>
    );
}

export default function FilterBar({
    granularity = false,
    segments = true,
}: {
    granularity?: boolean;
    segments?: boolean;
}) {
    const { filters, options, apply } = useReportFilters();
    const { auth } = usePage().props;
    const canExport = auth?.permissions.includes('analytics.export') ?? false;
    const [customOpen, setCustomOpen] = useState(filters.period === 'custom');
    const span = daysBetween(filters.from, filters.to);

    useEffect(() => setCustomOpen(filters.period === 'custom'), [filters.period]);

    const active = SEGMENTS.filter((segment) => filters[segment.key]);

    return (
        <div className="relative z-20 -mx-4 border-b border-neutral-200 bg-neutral-50/95 px-4 py-3 sm:-mx-6 sm:px-6 lg:sticky lg:top-0 lg:backdrop-blur lg:-mx-8 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="filter-period">
                    Periode
                </label>
                <select
                    id="filter-period"
                    className={selectClass}
                    value={customOpen ? 'custom' : filters.period}
                    onChange={(event) => {
                        const period = event.target.value as Period;
                        if (period === 'custom') {
                            setCustomOpen(true);
                            return;
                        }
                        setCustomOpen(false);
                        if (period !== filters.period) apply({ period });
                    }}
                >
                    {PERIODS.map((period) => (
                        <option key={period.value} value={period.value}>
                            {period.label}
                        </option>
                    ))}
                </select>

                <label className="sr-only" htmlFor="filter-compare">
                    Pembanding
                </label>
                <select
                    id="filter-compare"
                    className={selectClass}
                    value={filters.compare}
                    onChange={(event) => apply({ compare: event.target.value })}
                >
                    {COMPARES.map((compare) => (
                        <option key={compare.value} value={compare.value}>
                            {compare.value === 'none' ? compare.label : `vs ${compare.label.toLowerCase()}`}
                        </option>
                    ))}
                </select>

                {granularity && (
                    <>
                        <label className="sr-only" htmlFor="filter-granularity">
                            Granularitas
                        </label>
                        <select
                            id="filter-granularity"
                            className={selectClass}
                            value={filters.granularityMode}
                            onChange={(event) => apply({ granularity: event.target.value }, { keepPage: true })}
                        >
                            {GRANULARITIES.map((option) => (
                                <option
                                    key={option.value}
                                    value={option.value}
                                    disabled={option.value === 'hour' && span > 31}
                                >
                                    {option.value === 'auto'
                                        ? `Otomatis (${GRANULARITIES.find((g) => g.value === filters.granularity)?.label.toLowerCase()})`
                                        : option.label}
                                </option>
                            ))}
                        </select>
                    </>
                )}

                {segments && <SegmentAdder key={active.map((segment) => segment.key).join()} />}

                <div className="ml-auto flex items-center gap-2">{canExport && <ExportMenu />}</div>
            </div>

            {customOpen && (
                <div className="mt-3">
                    <CustomRange
                        from={filters.from}
                        to={filters.to}
                        onApply={(from, to) => apply({ period: 'custom', from, to })}
                    />
                </div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-neutral-500">
                <span>
                    <span className="font-medium text-neutral-700">{formatRange(filters.from, filters.to)}</span>
                    {filters.compareFrom && filters.compareTo && (
                        <> · dibandingkan {formatRange(filters.compareFrom, filters.compareTo)}</>
                    )}
                </span>
                {active.length > 0 && (
                    <ul className="flex flex-wrap items-center gap-1.5" aria-label="Segmen aktif">
                        {active.map((segment) => {
                            const value = filters[segment.key] ?? '';
                            const label = `${segment.label}: ${segmentValueLabel(segment, value, options)}`;
                            return (
                                <li key={segment.key}>
                                    <button
                                        type="button"
                                        onClick={() => apply({ [segment.param]: null })}
                                        className="inline-flex max-w-[16rem] items-center gap-1 rounded-full border border-neutral-300 bg-white py-0.5 pr-1.5 pl-2.5 text-xs font-medium text-ink hover:border-neutral-500 focus-visible:outline-2 focus-visible:outline-ink"
                                        aria-label={`Hapus segmen ${label}`}
                                    >
                                        <span className="truncate">{label}</span>
                                        <IconClose className="size-3.5 shrink-0 text-neutral-500" />
                                    </button>
                                </li>
                            );
                        })}
                        {active.length > 1 && (
                            <li>
                                <button
                                    type="button"
                                    onClick={() =>
                                        apply(Object.fromEntries(active.map((segment) => [segment.param, null])))
                                    }
                                    className="rounded px-1 text-xs font-medium text-neutral-600 underline-offset-2 hover:text-ink hover:underline"
                                >
                                    Hapus semua
                                </button>
                            </li>
                        )}
                    </ul>
                )}
            </div>
        </div>
    );
}
