import { Link } from '@inertiajs/react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { LoyaltySplit, SegmentedBar } from '@/components/analytics/Breakdown';
import { TrendChart } from '@/components/analytics/charts';
import { DEFINITIONS } from '@/components/analytics/definitions';
import FilterBar, { GranularitySelect } from '@/components/analytics/FilterBar';
import { useDrillDown, useReportQuery } from '@/components/analytics/filters';
import KpiCard, { KpiFigure } from '@/components/analytics/KpiCard';
import { BAR, channelColor, deviceColor } from '@/components/analytics/palette';
import { DeferredBlock, EmptyState, PageHeader, Panel, Skeleton, SkeletonChart } from '@/components/analytics/ui';
import { formatDuration, formatNumber, formatPercent } from '@/lib/analytics-format';
import type { DimensionRow, Kpis, NewVsReturning, OverviewProps, PageRow } from '@/types/analytics';

type KpiKey = Exclude<keyof Kpis, 'anonymousShare'>;

type KpiSpec = {
    key: KpiKey;
    label: string;
    format: (value: number) => string;
    invert?: boolean;
    accent?: boolean;
};

// The four the team reads first: who came, how often, and whether they reached out.
const LEAD: KpiSpec[] = [
    { key: 'uniqueVisitors', label: 'Pengunjung unik', format: formatNumber },
    { key: 'sessions', label: 'Sesi', format: formatNumber },
    { key: 'conversions', label: 'Konversi', format: formatNumber, accent: true },
    { key: 'conversionRate', label: 'Tingkat konversi', format: formatPercent },
];

const SUPPORTING: KpiSpec[] = [
    { key: 'totalVisitors', label: 'Pengunjung harian', format: formatNumber },
    { key: 'returningVisitors', label: 'Pengunjung kembali', format: formatNumber },
    { key: 'pageviews', label: 'Tampilan halaman', format: formatNumber },
    { key: 'avgDurationMs', label: 'Durasi rata-rata', format: formatDuration },
    { key: 'bounceRate', label: 'Rasio pentalan', format: formatPercent, invert: true },
    { key: 'engagementRate', label: 'Rasio interaksi', format: formatPercent },
];

// Hairlines between the figures follow the column count, so no rule ever doubles up or hangs at a row end.
const FIGURES_GRID = [
    'grid grid-cols-2 rounded-2xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:grid-cols-3 xl:grid-cols-6 [&>*]:border-ink/[0.08]',
    'max-sm:[&>*:nth-child(odd)]:border-r max-sm:[&>*:nth-child(n+3)]:border-t',
    'sm:max-xl:[&>*:not(:nth-child(3n))]:border-r sm:max-xl:[&>*:nth-child(n+4)]:border-t',
    'xl:[&>*:not(:last-child)]:border-r',
].join(' ');

function KpiGrid({ kpis }: { kpis: Kpis }) {
    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {LEAD.map((card) => (
                    <KpiCard
                        key={card.key}
                        label={card.label}
                        kpi={kpis[card.key]}
                        format={card.format}
                        invert={card.invert}
                        accent={card.accent}
                        definition={DEFINITIONS[card.key]}
                    />
                ))}
            </div>
            <div className={FIGURES_GRID}>
                {SUPPORTING.map((card) => (
                    <KpiFigure
                        key={card.key}
                        label={card.label}
                        kpi={kpis[card.key]}
                        format={card.format}
                        invert={card.invert}
                        definition={DEFINITIONS[card.key]}
                    />
                ))}
            </div>
            {kpis.anonymousShare > 0 && (
                <p className="text-xs text-ink-muted">
                    {formatPercent(kpis.anonymousShare)} sesi dari pengunjung anonim (tanpa persetujuan cookie), jadi
                    pengunjung unik bisa sedikit lebih tinggi
                </p>
            )}
        </div>
    );
}

function KpiSkeleton() {
    return (
        <div role="status" aria-label="Memuat metrik" className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {LEAD.map((card) => (
                    <div
                        key={card.key}
                        className="flex flex-col gap-3 rounded-2xl border border-ink/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5"
                    >
                        <div className="flex items-center justify-between">
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-5 w-12" />
                        </div>
                        <Skeleton className="h-8 w-24" />
                        <Skeleton className="h-3 w-28" />
                    </div>
                ))}
            </div>
            {/* Same grid and cell padding as the real strip, so nothing below jumps when the figures arrive. */}
            <div className={FIGURES_GRID}>
                {SUPPORTING.map((card) => (
                    <div key={card.key} className="flex flex-col gap-1 px-4 py-4 sm:px-5">
                        <span className="flex h-5 items-center">
                            <Skeleton className="h-3 w-20" />
                        </span>
                        <span className="flex h-7 items-center">
                            <Skeleton className="h-5 w-14" />
                        </span>
                        <span className="flex h-4 items-center">
                            <Skeleton className="h-3 w-24" />
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function TopChannelList({ channels }: { channels: DimensionRow[] }) {
    const drill = useDrillDown('channel');
    if (channels.length === 0) return <EmptyState />;
    const shown = channels.slice(0, 6);
    const max = Math.max(...shown.map((row) => row.share), 0.0001);

    return (
        <div className="-mx-3">
            <ul className="flex flex-col gap-1">
                {shown.map((row) => {
                    const label = row.label || row.value || 'Tidak diketahui';
                    const clickable = Boolean(row.value);
                    const inner = (
                        <>
                            <span className="flex items-baseline justify-between gap-3">
                                <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
                                    <span
                                        aria-hidden="true"
                                        className="size-2 shrink-0 rounded-full"
                                        style={{ background: channelColor(row.value) }}
                                    />
                                    <span className="truncate">{label}</span>
                                </span>
                                <span className="shrink-0 text-sm tabular-nums">
                                    <span className="font-medium text-ink">{formatNumber(row.sessions)}</span>
                                    <span className="ml-2 inline-block w-12 text-right text-xs text-ink-muted">
                                        {formatPercent(row.share)}
                                    </span>
                                </span>
                            </span>
                            <span aria-hidden="true" className="mt-2 block h-1 w-full rounded-full bg-well">
                                <span
                                    className="block h-1 rounded-full"
                                    style={{
                                        width: `${Math.max((row.share / max) * 100, 2)}%`,
                                        background: channelColor(row.value),
                                    }}
                                />
                            </span>
                        </>
                    );

                    return (
                        <li key={row.value}>
                            {clickable ? (
                                <button
                                    type="button"
                                    onClick={() => drill(row.value)}
                                    title={`Filter: ${label}`}
                                    className="block w-full rounded-lg px-3 py-2 text-left transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:bg-canvas focus-visible:outline-2 focus-visible:outline-ink"
                                >
                                    {inner}
                                </button>
                            ) : (
                                <div className="px-3 py-2">{inner}</div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function TopPageList({ pages }: { pages: PageRow[] }) {
    if (pages.length === 0) return <EmptyState />;
    const shown = pages.slice(0, 6);
    const total = pages.reduce((sum, page) => sum + page.views, 0) || 1;
    const max = Math.max(...shown.map((page) => page.views), 1);

    return (
        <ul className="flex flex-col gap-3">
            {shown.map((page) => {
                const share = page.views / total;
                return (
                    <li key={page.path} className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between gap-3">
                            <div className="flex min-w-0 items-baseline gap-2">
                                <span className="truncate text-sm text-ink">{page.title || page.path}</span>
                                {page.title && (
                                    <span className="hidden max-w-44 shrink-0 truncate text-xs text-ink-muted sm:inline">
                                        {page.path}
                                    </span>
                                )}
                            </div>
                            <span className="shrink-0 text-sm tabular-nums">
                                <span className="font-medium text-ink">{formatNumber(page.views)}</span>
                                <span className="ml-2 inline-block w-12 text-right text-xs text-ink-muted">
                                    {formatPercent(share)}
                                </span>
                            </span>
                        </div>
                        <span aria-hidden="true" className="block h-1 w-full rounded-full bg-well">
                            <span
                                className="block h-1 rounded-full"
                                style={{
                                    width: `${Math.max((page.views / max) * 100, 2)}%`,
                                    background: BAR,
                                }}
                            />
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

function DeviceSummary({ devices }: { devices: DimensionRow[] }) {
    if (devices.length === 0) return <EmptyState />;
    return (
        <div>
            <SegmentedBar
                label="Sesi per perangkat"
                parts={devices.map((row) => ({
                    key: row.value,
                    label: row.label || row.value || 'Tidak diketahui',
                    value: row.sessions,
                    share: row.share,
                    color: deviceColor(row.value),
                }))}
            />
            <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-ink/[0.06] pt-3">
                {devices.slice(0, 3).map((row) => (
                    <div key={row.value} className="min-w-0">
                        <dt className="truncate text-xs text-ink-secondary">{row.label || row.value || 'Lainnya'}</dt>
                        <dd className="mt-1 text-base font-medium text-ink tabular-nums">
                            {formatNumber(row.sessions)}
                        </dd>
                        <dd className="text-xs text-ink-muted tabular-nums">{formatPercent(row.share)}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function LoyaltySummary({ data }: { data: NewVsReturning }) {
    if (data.new.sessions + data.returning.sessions === 0) return <EmptyState />;
    const items = [
        { key: 'new', label: 'Pengunjung baru', stats: data.new },
        { key: 'returning', label: 'Pengunjung kembali', stats: data.returning },
    ];
    return (
        <div>
            <LoyaltySplit data={data} />
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-ink/[0.06] pt-3">
                {items.map((item) => (
                    <div key={item.key} className="min-w-0">
                        <dt className="text-xs text-ink-secondary">{item.label}</dt>
                        <dd className="mt-1 text-base font-medium text-ink tabular-nums">
                            {formatNumber(item.stats.sessions)}
                        </dd>
                        <dd className="text-xs text-ink-muted tabular-nums">
                            {formatNumber(item.stats.visitors)} pengunjung · {formatPercent(item.stats.share)}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

const linkClass =
    'rounded text-xs font-medium text-ink-secondary transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none';

export default function Overview({ kpis, trend, channels, topPages, devices, newVsReturning }: OverviewProps) {
    const reportQuery = useReportQuery();

    const channelsPanel = (
        <Panel
            count={channels?.length}
            title="Kanal teratas"
            description="Pilih kanal untuk memfilter laporan"
            actions={
                <Link href={`/analytics/acquisition${reportQuery}`} className={linkClass}>
                    Lihat akuisisi
                </Link>
            }
        >
            <DeferredBlock data="channels">{() => <TopChannelList channels={channels!} />}</DeferredBlock>
        </Panel>
    );

    const pagesPanel = (
        <Panel
            count={topPages?.length}
            title="Halaman teratas"
            description="Menurut tampilan halaman"
            actions={
                <Link href={`/analytics/behavior${reportQuery}`} className={linkClass}>
                    Lihat perilaku
                </Link>
            }
        >
            <DeferredBlock data="topPages">{() => <TopPageList pages={topPages!} />}</DeferredBlock>
        </Panel>
    );

    const devicesPanel = (
        <Panel count={devices?.length} title="Perangkat" description="Porsi sesi per jenis perangkat">
            <DeferredBlock data="devices">{() => <DeviceSummary devices={devices!} />}</DeferredBlock>
        </Panel>
    );

    const loyaltyPanel = (
        <Panel
            title="Pengunjung baru vs kembali"
            description="Porsi sesi"
            actions={
                <Link href={`/analytics/audience${reportQuery}`} className={linkClass}>
                    Lihat audiens
                </Link>
            }
        >
            <DeferredBlock data="newVsReturning">{() => <LoyaltySummary data={newVsReturning!} />}</DeferredBlock>
        </Panel>
    );

    return (
        <>
            <PageHeader
                title="Ringkasan"
                description="Kunjungan ke situs dan konversi: chat WhatsApp, telepon, petunjuk arah, dan Instagram"
            />
            <FilterBar />

            <DeferredBlock data="kpis" fallback={<KpiSkeleton />}>
                {() => <KpiGrid kpis={kpis!} />}
            </DeferredBlock>

            {/* The trend beside where visits came from and on what; then what they read and whether they came back. */}
            <div className="grid items-start gap-6 xl:grid-cols-12">
                <Panel className="xl:col-span-8" title="Tren" actions={<GranularitySelect />}>
                    <DeferredBlock data="trend" fallback={<SkeletonChart height={300} />}>
                        {() => <TrendChart trend={trend!} height={300} />}
                    </DeferredBlock>
                </Panel>
                <div className="grid items-start gap-6 lg:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
                    {channelsPanel}
                    {devicesPanel}
                </div>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">{pagesPanel}</div>
                <div className="lg:col-span-5">{loyaltyPanel}</div>
            </div>
        </>
    );
}

Overview.layout = layout;
