import { useEffect, useRef, useState } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import { SEGMENTS, useReportFilters } from '@/components/analytics/filters';
import { IconChevronLeft, IconChevronRight, IconFilter, IconSearch } from '@/components/analytics/icons';
import {
    DeferredBlock,
    PageHeader,
    Panel,
    SkeletonRows,
    buttonClass,
    inputClass,
    selectClass,
} from '@/components/analytics/ui';
import {
    channelLabel,
    countryName,
    deviceLabel,
    formatDuration,
    formatNumber,
    formatTimestamp,
    ipRegion,
    shortId,
    sourceLabel,
} from '@/lib/analytics-format';
import type { Paginator, VisitorRow, VisitorsProps } from '@/types/analytics';

const SORTABLE = [
    'id',
    'lastSeenAt',
    'sessions',
    'pageviews',
    'engagedMs',
    'conversions',
    'firstChannel',
    'firstSource',
    'device',
    'browser',
    'country',
    'city',
];

function SearchBox() {
    const { filters, apply } = useReportFilters();
    const [value, setValue] = useState(filters.q ?? '');
    const applied = useRef(filters.q ?? '');

    useEffect(() => {
        const next = filters.q ?? '';
        applied.current = next;
        // Cleared or changed elsewhere (e.g. "Hapus filter"): follow it, but keep what's being typed.
        setValue((current) => (current.trim() === next ? current : next));
    }, [filters.q]);

    useEffect(() => {
        const trimmed = value.trim();
        if (trimmed === applied.current) return;
        const timer = window.setTimeout(() => {
            applied.current = trimmed;
            apply({ q: trimmed || null });
        }, 350);
        return () => window.clearTimeout(timer);
    }, [value, apply]);

    return (
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:w-64 sm:flex-none">
            <label htmlFor="visitor-search" className="text-xs text-neutral-500">
                Cari
            </label>
            <div className="relative">
                <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
                <input
                    id="visitor-search"
                    type="search"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    placeholder="Cari pengunjung"
                    title="Cari menurut ID, kota, negara, sumber atau kampanye"
                    className={`${inputClass} pl-9`}
                    autoComplete="off"
                />
            </div>
        </div>
    );
}

const VISITOR_TYPE_SHORT = [
    { value: 'new', label: 'Baru' },
    { value: 'returning', label: 'Kembali' },
];

/** Params this page filters on; clearing them empties both the search and the selects. */
const LIST_PARAMS = ['q', 'converted', ...SEGMENTS.map((segment) => segment.param)];

function ListFilters() {
    const { filters, options, apply } = useReportFilters();
    const select = (
        id: string,
        label: string,
        value: string | null,
        param: string,
        choices: { value: string; label: string }[],
        span: string,
    ) => (
        <div className={`flex min-w-0 flex-col gap-1 ${span}`}>
            <label htmlFor={id} className="text-xs text-neutral-500">
                {label}
            </label>
            <select
                id={id}
                className={`${selectClass} w-full sm:w-auto sm:min-w-28`}
                value={value ?? ''}
                onChange={(event) => apply({ [param]: event.target.value || null })}
            >
                <option value="">Semua</option>
                {choices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                        {choice.label || 'Tidak diketahui'}
                    </option>
                ))}
            </select>
        </div>
    );

    // Phones: three filters on the first row, two on the second; from sm up one wrapping row.
    return (
        <div className="grid grid-cols-6 gap-2 sm:flex sm:flex-wrap sm:items-end">
            {select('filter-type', 'Jenis', filters.visitorType, 'visitor_type', VISITOR_TYPE_SHORT, 'col-span-2')}
            {select('filter-channel', 'Kanal', filters.channel, 'channel', options?.channels ?? [], 'col-span-2')}
            {select('filter-device', 'Perangkat', filters.device, 'device', options?.devices ?? [], 'col-span-2')}
            {select(
                'filter-country',
                'Negara',
                filters.country,
                'country',
                (options?.countries ?? []).map((choice) => ({ value: choice.value, label: countryName(choice.value) })),
                'col-span-3',
            )}
            {select(
                'filter-converted',
                'Konversi',
                filters.converted,
                'converted',
                [
                    { value: 'yes', label: 'Berkonversi' },
                    { value: 'no', label: 'Belum' },
                ],
                'col-span-3',
            )}
        </div>
    );
}

/**
 * The search, then the five filters. On a phone the filters fold behind a button, so the list starts on the first
 * screen; they open by themselves while any is set, so a filtered list never hides why it is short.
 */
function ListControls() {
    const { filters } = useReportFilters();
    const active = [filters.visitorType, filters.channel, filters.device, filters.country, filters.converted].filter(
        Boolean,
    ).length;
    const [open, setOpen] = useState(active > 0);

    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex items-end gap-2">
                <SearchBox />
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls="visitor-filters"
                    onClick={() => setOpen((value) => !value)}
                    className={`${buttonClass} shrink-0 sm:hidden`}
                >
                    <IconFilter className="size-4 text-ink-muted" />
                    Filter
                    {active > 0 && (
                        <span className="rounded-md bg-ink px-1.5 text-xs leading-5 text-white tabular-nums">
                            {active}
                        </span>
                    )}
                </button>
            </div>
            <div id="visitor-filters" className={open ? '' : 'max-sm:hidden'}>
                <ListFilters />
            </div>
        </div>
    );
}

function EmptyResults() {
    const { apply } = useReportFilters();
    return (
        <span className="flex flex-col items-center gap-3">
            Tidak ada pengunjung yang cocok dengan filter ini
            <button
                type="button"
                className={buttonClass}
                onClick={() => apply(Object.fromEntries(LIST_PARAMS.map((param) => [param, null])))}
            >
                Hapus filter
            </button>
        </span>
    );
}

function Pagination({ paginator }: { paginator: Paginator<VisitorRow> }) {
    const { filters, apply } = useReportFilters();
    const go = (page: number) => apply({ page }, { keepPage: true });
    const pages = paginator.links.slice(1, -1);

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-sm">
            <p className="text-neutral-500 tabular-nums">
                {`${formatNumber(paginator.from ?? 0)}–${formatNumber(paginator.to ?? 0)} dari ${formatNumber(paginator.total)} pengunjung`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="per-page" className="text-xs text-neutral-500">
                    Per halaman
                </label>
                <select
                    id="per-page"
                    className={selectClass}
                    value={filters.perPage}
                    onChange={(event) => apply({ per_page: Number(event.target.value) })}
                >
                    {[25, 50, 100].map((size) => (
                        <option key={size} value={size}>
                            {size}
                        </option>
                    ))}
                </select>
                <nav aria-label="Halaman daftar pengunjung" className="flex items-center gap-1">
                    <button
                        type="button"
                        className={`${buttonClass} px-2`}
                        disabled={paginator.current_page <= 1}
                        onClick={() => go(paginator.current_page - 1)}
                    >
                        <IconChevronLeft />
                        <span className="sr-only">Sebelumnya</span>
                    </button>
                    {pages.map((link, i) => {
                        const page = link.page ?? Number(link.label);
                        if (!Number.isFinite(page) || !link.url) {
                            return (
                                <span key={`gap-${i}`} className="hidden px-1 text-neutral-400 sm:inline">
                                    …
                                </span>
                            );
                        }
                        return (
                            <button
                                key={page}
                                type="button"
                                aria-current={link.active ? 'page' : undefined}
                                onClick={() => go(page)}
                                className={`hidden min-w-8 rounded-lg px-2 py-1.5 text-sm tabular-nums sm:inline-block focus-visible:outline-2 focus-visible:outline-ink ${
                                    link.active
                                        ? 'bg-ink font-medium text-white'
                                        : 'text-neutral-600 hover:bg-neutral-100'
                                }`}
                            >
                                {page}
                            </button>
                        );
                    })}
                    <span className="px-2 text-xs text-neutral-500 sm:hidden">
                        {paginator.current_page} / {paginator.last_page}
                    </span>
                    <button
                        type="button"
                        className={`${buttonClass} px-2`}
                        disabled={paginator.current_page >= paginator.last_page}
                        onClick={() => go(paginator.current_page + 1)}
                    >
                        <IconChevronRight />
                        <span className="sr-only">Berikutnya</span>
                    </button>
                </nav>
            </div>
        </div>
    );
}

function VisitorTable({ paginator }: { paginator: Paginator<VisitorRow> }) {
    const { filters, apply } = useReportFilters();
    const location = (row: VisitorRow) =>
        [row.city, ipRegion(row.region)].filter(Boolean).join(', ') || (row.country ? countryName(row.country) : '');

    return (
        <>
            <DataTable<VisitorRow>
                rows={paginator.data}
                rowKey={(row) => row.id}
                caption="Daftar pengunjung"
                empty={<EmptyResults />}
                rowHref={(row) => `/analytics/visitors/${row.id}`}
                rowActionLabel={(row) =>
                    `Buka detail pengunjung ${shortId(row.id)}${row.isAnonymous ? ' (anonim)' : ''}`
                }
                serverSort={{
                    key: filters.sort,
                    dir: filters.dir,
                    sortable: SORTABLE,
                    onSort: (key, dir) => apply({ sort: key, dir }),
                }}
                maxHeight="max-h-[70vh]"
                columns={[
                    {
                        key: 'id',
                        label: 'Pengunjung',
                        title: (row) => (row.isAnonymous ? `${row.id} (anonim, dihitung per hari)` : row.id),
                        render: (row) => (
                            <>
                                <span className="font-mono text-xs font-medium">{shortId(row.id)}</span>
                                {row.isAnonymous && <span className="text-xs text-neutral-500"> anonim</span>}
                            </>
                        ),
                    },
                    {
                        key: 'lastSeenAt',
                        label: 'Terakhir terlihat',
                        render: (row) => <span className="tabular-nums">{formatTimestamp(row.lastSeenAt)}</span>,
                    },
                    { key: 'sessions', label: 'Sesi', align: 'right', render: (row) => formatNumber(row.sessions) },
                    {
                        key: 'pageviews',
                        label: 'Tampilan',
                        align: 'right',
                        hideBelow: 'md',
                        render: (row) => formatNumber(row.pageviews),
                    },
                    {
                        key: 'engagedMs',
                        label: 'Waktu aktif',
                        align: 'right',
                        hideBelow: 'lg',
                        render: (row) => formatDuration(row.engagedMs),
                    },
                    {
                        key: 'conversions',
                        label: 'Konversi',
                        align: 'right',
                        render: (row) =>
                            row.conversions > 0 ? (
                                <span className="font-medium text-ink">{formatNumber(row.conversions)}</span>
                            ) : (
                                '0'
                            ),
                    },
                    {
                        key: 'firstChannel',
                        label: 'Kanal pertama',
                        hideBelow: 'sm',
                        render: (row) => {
                            const source =
                                row.firstChannel === 'direct' || !row.firstSource ? '' : sourceLabel(row.firstSource);
                            const detail = [source, row.firstCampaign].filter(Boolean).join(' · ');
                            return (
                                <span className="block max-w-48">
                                    <span className="block truncate">{channelLabel(row.firstChannel)}</span>
                                    {detail && (
                                        <span className="block truncate text-xs text-neutral-500" title={detail}>
                                            {detail}
                                        </span>
                                    )}
                                </span>
                            );
                        },
                    },
                    {
                        key: 'device',
                        label: 'Perangkat & lokasi',
                        hideBelow: 'lg',
                        render: (row) => {
                            const place = location(row) || 'Lokasi tidak diketahui';
                            return (
                                <span className="block max-w-48">
                                    <span className="block truncate">
                                        {deviceLabel(row.device)}
                                        {row.browser && <span className="text-neutral-500"> · {row.browser}</span>}
                                    </span>
                                    <span className="block truncate text-xs text-neutral-500" title={place}>
                                        {place}
                                    </span>
                                </span>
                            );
                        },
                    },
                ]}
            />
            {paginator.total > 0 && <Pagination paginator={paginator} />}
        </>
    );
}

export default function Visitors({ visitors }: VisitorsProps) {
    return (
        <>
            <PageHeader title="Pengunjung" description="Pengunjung yang punya sesi pada periode ini" />
            {/* The list has its own filters below, so the global segment adder would duplicate them. */}
            <FilterBar segments={false} />

            <Panel bodyClassName="flex flex-col gap-3 p-4 sm:p-5">
                <ListControls />
                <DeferredBlock data="visitors" fallback={<SkeletonRows rows={10} />}>
                    {() => <VisitorTable paginator={visitors!} />}
                </DeferredBlock>
            </Panel>
        </>
    );
}

Visitors.layout = layout;
