import { usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { formatDate, formatRange } from '@/lib/analytics-format';
import type { Compare, ExportReport, GranularityMode, Period } from '@/types/analytics';

import { SEGMENTS, VISITOR_TYPES, exportUrl, segmentValueLabel, useReportFilters } from './filters';
import { IconCalendar, IconChevronDown, IconClose, IconDownload, IconPlus } from './icons';
import { buttonClass, compactSelectClass, dateInputClass, primaryButtonClass, selectChevron, selectClass } from './ui';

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
    { value: 'previous', label: 'vs periode lalu' },
    { value: 'year', label: 'vs tahun lalu' },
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

/** Today's date in the browser's timezone as YYYY-MM-DD, the upper bound for a custom range. */
function todayIso(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function daysBetween(from: string, to: string): number {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

const GHOST_TRIGGER =
    'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-neutral-600 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-ink/[0.04] hover:text-ink open:bg-ink/[0.04] open:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none';

// The period and comparison selects share one bordered control, split by a hairline.
const JOINED_SELECT = `h-full min-w-0 appearance-none truncate bg-transparent ${selectChevron} pr-8 text-sm text-ink outline-none transition-colors duration-150 hover:bg-ink/[0.02] focus-visible:bg-ink/[0.03] motion-reduce:transition-none`;

/**
 * A dropdown built on <details>. Closes on outside click, on focus leaving the panel and on Escape;
 * Escape returns focus to the trigger.
 */
export function Popover({
    label,
    children,
    align = 'right',
    icon,
    triggerLabel,
    ghost = false,
}: {
    label: ReactNode;
    children: (close: () => void) => ReactNode;
    align?: 'left' | 'right';
    icon?: ReactNode;
    /** Accessible name for the trigger when `label` is visually hidden on some widths. */
    triggerLabel?: string;
    /** A borderless trigger for secondary actions next to the filters. */
    ghost?: boolean;
}) {
    const ref = useRef<HTMLDetailsElement>(null);
    const close = (restoreFocus = false) => {
        if (!ref.current?.open) return;
        ref.current.open = false;
        if (restoreFocus) ref.current.querySelector('summary')?.focus();
    };

    useEffect(() => {
        const onPointer = (event: PointerEvent) => {
            if (ref.current?.open && !ref.current.contains(event.target as Node)) close();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && ref.current?.open) close(true);
        };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, []);

    return (
        <details
            ref={ref}
            className="relative"
            onBlur={(event) => {
                // relatedTarget is null when clicking plain text inside the panel (and in Safari for any click),
                // so only close when focus demonstrably moved to something outside.
                const next = event.relatedTarget as Node | null;
                if (next && !event.currentTarget.contains(next)) close();
            }}
        >
            <summary
                aria-label={triggerLabel}
                className={`${ghost ? GHOST_TRIGGER : buttonClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
            >
                {icon}
                {label}
                {!ghost && <IconChevronDown className="size-3.5 text-neutral-400 max-sm:hidden" />}
            </summary>
            <div
                className={`z-40 mt-1.5 max-sm:fixed max-sm:inset-x-4 sm:absolute sm:top-full sm:w-72 rounded-xl border border-ink/[0.08] bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.06)] ${
                    align === 'right' ? 'sm:right-0' : 'sm:left-0'
                }`}
            >
                {children(() => close(true))}
            </div>
        </details>
    );
}

type ExportFormat = 'csv' | 'xlsx';

function ExportMenu({ compact }: { compact: boolean }) {
    const { filters } = useReportFilters();
    const [format, setFormat] = useState<ExportFormat>('csv');
    return (
        <Popover
            ghost
            label={<span className={compact ? 'max-sm:sr-only' : undefined}>Ekspor</span>}
            triggerLabel="Ekspor"
            icon={<IconDownload className="size-4" />}
        >
            {() => (
                <div className="flex max-h-[60vh] flex-col">
                    <div className="flex items-center justify-between gap-3 px-2.5 pt-1.5 pb-2">
                        <p className="text-xs text-neutral-500">Unduh dengan filter aktif</p>
                        <div
                            role="group"
                            aria-label="Format berkas"
                            className="flex shrink-0 rounded-lg border border-ink/8 p-0.5"
                        >
                            {(['csv', 'xlsx'] as const).map((option) => (
                                <button
                                    key={option}
                                    type="button"
                                    aria-pressed={format === option}
                                    onClick={() => setFormat(option)}
                                    className={`h-7 min-w-12 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                                        format === option ? 'bg-ink/[0.06] text-ink' : 'text-neutral-500 hover:text-ink'
                                    }`}
                                >
                                    {option === 'csv' ? 'CSV' : 'XLSX'}
                                </button>
                            ))}
                        </div>
                    </div>
                    <ul className="flex flex-col overflow-y-auto border-t border-ink/8 pt-1">
                        {EXPORT_REPORTS.map((report) => (
                            <li key={report.value}>
                                <a
                                    href={exportUrl(filters, report.value, format)}
                                    download
                                    className="flex h-9 items-center justify-between gap-3 rounded-lg px-2.5 text-sm text-ink transition-colors duration-150 hover:bg-ink/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink"
                                >
                                    {report.label}
                                    <span className="text-xs text-neutral-400">.{format}</span>
                                </a>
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
        <Popover ghost label="Segmen" align="right" icon={<IconPlus className="size-4" />}>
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

function CustomRange({
    from,
    to,
    onApply,
    onCancel,
}: {
    from: string;
    to: string;
    onApply: (from: string, to: string) => void;
    onCancel: () => void;
}) {
    const [start, setStart] = useState(from);
    const [end, setEnd] = useState(to);
    useEffect(() => {
        setStart(from);
        setEnd(to);
    }, [from, to]);
    const today = todayIso();
    const reversed = Boolean(start && end && start > end);
    const future = Boolean((start && start > today) || (end && end > today));
    const error = reversed
        ? 'Tanggal awal harus sebelum tanggal akhir'
        : future
          ? 'Tanggal tidak boleh melewati hari ini'
          : null;
    const invalid = !start || !end || error !== null;

    return (
        <form
            aria-label="Rentang khusus"
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end"
            onSubmit={(event) => {
                event.preventDefault();
                if (!invalid) onApply(start, end);
            }}
        >
            <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-neutral-600">
                Dari
                <input
                    type="date"
                    className={`${dateInputClass} sm:w-40`}
                    value={start}
                    max={end && end < today ? end : today}
                    onChange={(e) => setStart(e.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'custom-range-error' : undefined}
                    required
                />
            </label>
            <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-neutral-600">
                Sampai
                <input
                    type="date"
                    className={`${dateInputClass} sm:w-40`}
                    value={end}
                    min={start || undefined}
                    max={today}
                    onChange={(e) => setEnd(e.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'custom-range-error' : undefined}
                    required
                />
            </label>
            <button type="submit" className={primaryButtonClass} disabled={invalid}>
                Terapkan
            </button>
            <button type="button" className={buttonClass} onClick={onCancel}>
                Batal
            </button>
            {error && (
                <p id="custom-range-error" role="alert" className="col-span-2 text-xs text-red-600 sm:basis-full">
                    {error}
                </p>
            )}
        </form>
    );
}

/** The chart interval (Otomatis / per jam / harian / …), shown in the header of each trend chart it drives. */
export function GranularitySelect() {
    const { filters, apply } = useReportFilters();
    const span = daysBetween(filters.from, filters.to);
    const resolved = GRANULARITIES.find((g) => g.value === filters.granularity)?.label.toLowerCase();

    return (
        <label className="flex items-center gap-2 text-xs text-neutral-500">
            <span className="max-sm:sr-only">Interval</span>
            <select
                className={compactSelectClass}
                value={filters.granularityMode}
                onChange={(event) => apply({ granularity: event.target.value }, { keepPage: true })}
            >
                {GRANULARITIES.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.value === 'hour' && span > 31}>
                        {option.value === 'auto' ? `Otomatis (${resolved})` : option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

/**
 * The report filters: one date control (period + comparison) with the dates it resolves to beside it, and the
 * secondary actions (segment, export) as quiet buttons on the right. Chart intervals live with their charts.
 */
export default function FilterBar({ segments = true }: { segments?: boolean }) {
    const { filters, options, apply } = useReportFilters();
    const { auth } = usePage().props;
    const canExport = auth?.permissions.includes('analytics.export') ?? false;
    const [customOpen, setCustomOpen] = useState(filters.period === 'custom');

    useEffect(() => setCustomOpen(filters.period === 'custom'), [filters.period]);

    const active = SEGMENTS.filter((segment) => filters[segment.key]);
    const comparing = filters.compareFrom && filters.compareTo;
    const earliest = comparing && filters.compareFrom! < filters.from ? filters.compareFrom! : filters.from;
    const prunedBefore = filters.retainedFrom && earliest < filters.retainedFrom ? filters.retainedFrom : null;

    return (
        <div className="relative z-20 -mx-4 border-b border-ink/[0.08] bg-canvas/90 px-4 py-3 backdrop-blur-md sm:sticky sm:top-14 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex h-9 w-full items-stretch divide-x divide-ink/8 rounded-lg border border-ink/10 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-ink/40 focus-within:ring-3 focus-within:ring-ink/8 hover:border-ink/20 sm:w-auto">
                    <div className="relative flex min-w-0 flex-1 sm:flex-none">
                        <IconCalendar
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
                        />
                        <label className="sr-only" htmlFor="filter-period">
                            Periode
                        </label>
                        <select
                            id="filter-period"
                            className={`${JOINED_SELECT} w-full rounded-l-lg pl-9`}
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
                    </div>
                    <label className="sr-only" htmlFor="filter-compare">
                        Pembanding
                    </label>
                    <select
                        id="filter-compare"
                        className={`${JOINED_SELECT} shrink-0 rounded-r-lg pl-3 text-neutral-600`}
                        value={filters.compare}
                        onChange={(event) => apply({ compare: event.target.value })}
                    >
                        {COMPARES.map((compare) => (
                            <option key={compare.value} value={compare.value}>
                                {compare.label}
                            </option>
                        ))}
                    </select>
                </div>

                <p className="min-w-0 flex-1 truncate text-xs text-neutral-500 tabular-nums">
                    <span className="text-neutral-600">{formatRange(filters.from, filters.to)}</span>
                    {comparing && (
                        <span className="max-sm:hidden">
                            {' '}
                            · vs {formatRange(filters.compareFrom!, filters.compareTo!)}
                        </span>
                    )}
                </p>

                {(segments || canExport) && (
                    <div className="-mr-2.5 flex shrink-0 items-center">
                        {segments && <SegmentAdder key={active.map((segment) => segment.key).join()} />}
                        {canExport && <ExportMenu compact />}
                    </div>
                )}
            </div>

            {prunedBefore && (
                <p className="mt-2 text-xs text-neutral-500">
                    Rincian kunjungan sebelum {formatDate(prunedBefore)} tidak disimpan lagi, jadi angka per segmen dan
                    per pengunjung sebelum tanggal itu bisa kurang.
                </p>
            )}

            {customOpen && (
                <div className="mt-3">
                    <CustomRange
                        from={filters.from}
                        to={filters.to}
                        onApply={(from, to) => apply({ period: 'custom', from, to })}
                        onCancel={() => {
                            setCustomOpen(false);
                            document.getElementById('filter-period')?.focus();
                        }}
                    />
                </div>
            )}

            {active.length > 0 && (
                <ul className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Segmen aktif">
                    {active.map((segment) => {
                        const value = filters[segment.key] ?? '';
                        const label = `${segment.label}: ${segmentValueLabel(segment, value, options)}`;
                        return (
                            <li key={segment.key}>
                                <button
                                    type="button"
                                    onClick={() => apply({ [segment.param]: null })}
                                    className="inline-flex h-7 max-w-[16rem] items-center gap-1 rounded-md border border-ink/12 bg-white pr-1.5 pl-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-ink"
                                    aria-label={`Hapus segmen ${label}`}
                                    title={label}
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
                                className="rounded px-1 text-xs font-medium text-neutral-600 underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                            >
                                Hapus semua
                            </button>
                        </li>
                    )}
                </ul>
            )}
        </div>
    );
}
