import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import { VISITOR_TYPES, useReportFilters } from '@/components/analytics/filters';
import { IconChevronLeft, IconChevronRight, IconSearch } from '@/components/analytics/icons';
import {
    Badge,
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
    shortId,
} from '@/lib/analytics-format';
import type { Paginator, VisitorRow, VisitorsProps } from '@/types/analytics';

const SORTABLE = [
    'id',
    'firstSeenAt',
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
        applied.current = filters.q ?? '';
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
        <div className="relative w-full sm:max-w-xs">
            <label htmlFor="visitor-search" className="sr-only">
                Cari pengunjung
            </label>
            <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
            <input
                id="visitor-search"
                type="search"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="ID, kota, negara, sumber, kampanye…"
                className={`${inputClass} pl-9`}
                autoComplete="off"
            />
        </div>
    );
}

function ListFilters() {
    const { filters, options, apply } = useReportFilters();
    const select = (
        id: string,
        label: string,
        value: string | null,
        param: string,
        choices: { value: string; label: string }[],
        all: string,
    ) => (
        <div>
            <label htmlFor={id} className="sr-only">
                {label}
            </label>
            <select
                id={id}
                className={selectClass}
                value={value ?? ''}
                onChange={(event) => apply({ [param]: event.target.value || null })}
            >
                <option value="">{all}</option>
                {choices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                        {choice.label || '(kosong)'}
                    </option>
                ))}
            </select>
        </div>
    );

    return (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center [&_select]:w-full sm:[&_select]:w-auto">
            {select(
                'filter-type',
                'Jenis pengunjung',
                filters.visitorType,
                'visitor_type',
                VISITOR_TYPES,
                'Semua jenis',
            )}
            {select('filter-channel', 'Kanal', filters.channel, 'channel', options?.channels ?? [], 'Semua kanal')}
            {select('filter-device', 'Perangkat', filters.device, 'device', options?.devices ?? [], 'Semua perangkat')}
            {select(
                'filter-country',
                'Negara',
                filters.country,
                'country',
                (options?.countries ?? []).map((choice) => ({ value: choice.value, label: countryName(choice.value) })),
                'Semua negara',
            )}
            {select(
                'filter-converted',
                'Konversi',
                filters.converted,
                'converted',
                [
                    { value: 'yes', label: 'Berkonversi' },
                    { value: 'no', label: 'Belum berkonversi' },
                ],
                'Semua status konversi',
            )}
        </div>
    );
}

function Pagination({ paginator }: { paginator: Paginator<VisitorRow> }) {
    const { filters, apply } = useReportFilters();
    const go = (page: number) => apply({ page }, { keepPage: true });
    const pages = paginator.links.slice(1, -1);

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-sm">
            <p className="text-neutral-500">
                {paginator.total === 0
                    ? 'Tidak ada pengunjung'
                    : `Menampilkan ${formatNumber(paginator.from ?? 0)}–${formatNumber(paginator.to ?? 0)} dari ${formatNumber(paginator.total)} pengunjung`}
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
                                        ? 'bg-ink font-semibold text-white'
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
        [row.city, row.region].filter(Boolean).join(', ') || (row.country ? countryName(row.country) : '—');

    return (
        <>
            <DataTable<VisitorRow>
                rows={paginator.data}
                rowKey={(row) => row.id}
                caption="Daftar pengunjung"
                empty="Tidak ada pengunjung yang cocok dengan filter ini"
                onRowClick={(row) => router.visit(`/analytics/visitors/${row.id}`)}
                rowActionLabel={(row) => `Buka detail pengunjung ${shortId(row.id)}`}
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
                        render: (row) => (
                            <span className="flex items-center gap-2">
                                <Link
                                    href={`/analytics/visitors/${row.id}`}
                                    className="font-mono text-xs font-medium text-ink hover:underline"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    {shortId(row.id)}
                                </Link>
                                {row.isAnonymous && <Badge>Anonim</Badge>}
                            </span>
                        ),
                    },
                    {
                        key: 'firstSeenAt',
                        label: 'Pertama terlihat',
                        render: (row) => formatTimestamp(row.firstSeenAt),
                    },
                    { key: 'lastSeenAt', label: 'Terakhir terlihat', render: (row) => formatTimestamp(row.lastSeenAt) },
                    { key: 'sessions', label: 'Sesi', align: 'right', render: (row) => formatNumber(row.sessions) },
                    {
                        key: 'pageviews',
                        label: 'Tampilan',
                        align: 'right',
                        render: (row) => formatNumber(row.pageviews),
                    },
                    {
                        key: 'engagedMs',
                        label: 'Waktu aktif',
                        align: 'right',
                        render: (row) => formatDuration(row.engagedMs),
                    },
                    {
                        key: 'conversions',
                        label: 'Konversi',
                        align: 'right',
                        render: (row) =>
                            row.conversions > 0 ? (
                                <span className="font-semibold text-ink">{formatNumber(row.conversions)}</span>
                            ) : (
                                '0'
                            ),
                    },
                    { key: 'firstChannel', label: 'Kanal pertama', render: (row) => channelLabel(row.firstChannel) },
                    {
                        key: 'firstSource',
                        label: 'Sumber pertama',
                        render: (row) => (
                            <span className="block max-w-[12rem] truncate">
                                {row.firstSource || '(langsung)'}
                                {row.firstCampaign && <span className="text-neutral-500"> · {row.firstCampaign}</span>}
                            </span>
                        ),
                    },
                    {
                        key: 'device',
                        label: 'Perangkat',
                        render: (row) => (
                            <span>
                                {deviceLabel(row.device)}
                                <span className="text-neutral-500"> · {row.browser || '—'}</span>
                            </span>
                        ),
                    },
                    {
                        key: 'city',
                        label: 'Lokasi',
                        render: (row) => <span className="block max-w-[12rem] truncate">{location(row)}</span>,
                    },
                ]}
            />
            <Pagination paginator={paginator} />
        </>
    );
}

export default function Visitors({ visitors }: VisitorsProps) {
    return (
        <>
            <PageHeader
                title="Pengunjung"
                description="Setiap pengunjung beserta sesi, sumber pertama, dan konversinya."
            />
            <FilterBar />

            <Panel
                title="Daftar pengunjung"
                description="Pengunjung yang punya sesi pada periode ini. Klik baris untuk melihat perjalanannya."
                bodyClassName="flex flex-col gap-3 p-4 sm:p-5"
            >
                <div className="flex flex-col gap-2 2xl:flex-row 2xl:items-center 2xl:justify-between">
                    <SearchBox />
                    <ListFilters />
                </div>
                <DeferredBlock data="visitors" fallback={<SkeletonRows rows={10} />}>
                    {() => <VisitorTable paginator={visitors!} />}
                </DeferredBlock>
            </Panel>
        </>
    );
}

Visitors.layout = layout;
