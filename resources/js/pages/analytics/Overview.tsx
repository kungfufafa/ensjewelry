import { Link } from '@inertiajs/react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, LoyaltySplit, SegmentedBar, dimensionItems } from '@/components/analytics/Breakdown';
import { TrendChart } from '@/components/analytics/charts';
import { DEFINITIONS } from '@/components/analytics/definitions';
import FilterBar from '@/components/analytics/FilterBar';
import { useReportQuery } from '@/components/analytics/filters';
import KpiCard from '@/components/analytics/KpiCard';
import { channelColor, deviceColor } from '@/components/analytics/palette';
import { DeferredBlock, EmptyState, PageHeader, Panel, Skeleton, SkeletonChart } from '@/components/analytics/ui';
import { formatDuration, formatNumber, formatPercent } from '@/lib/analytics-format';
import type { Kpis, OverviewProps, PageRow } from '@/types/analytics';

type KpiKey = Exclude<keyof Kpis, 'anonymousShare'>;

const KPI_CARDS: { key: KpiKey; label: string; format: (value: number) => string; invert?: boolean }[] = [
    { key: 'totalVisitors', label: 'Total pengunjung', format: formatNumber },
    { key: 'uniqueVisitors', label: 'Pengunjung unik', format: formatNumber },
    { key: 'returningVisitors', label: 'Pengunjung kembali', format: formatNumber },
    { key: 'sessions', label: 'Sesi', format: formatNumber },
    { key: 'pageviews', label: 'Tampilan halaman', format: formatNumber },
    { key: 'avgDurationMs', label: 'Rata-rata durasi', format: formatDuration },
    { key: 'bounceRate', label: 'Bounce rate', format: formatPercent, invert: true },
    { key: 'engagementRate', label: 'Engagement rate', format: formatPercent },
    { key: 'conversions', label: 'Konversi', format: formatNumber },
    { key: 'conversionRate', label: 'Tingkat konversi', format: formatPercent },
];

function KpiGrid({ kpis }: { kpis: Kpis }) {
    return (
        <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {KPI_CARDS.map((card) => (
                    <KpiCard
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
                <p className="text-xs text-neutral-500">
                    {formatPercent(kpis.anonymousShare)} sesi berasal dari pengunjung anonim (tanpa persetujuan cookie).
                    Pengunjung anonim dihitung per hari, sehingga pengunjung unik bisa sedikit lebih tinggi dari
                    kenyataan.
                </p>
            )}
        </div>
    );
}

function KpiSkeleton() {
    return (
        <div role="status" aria-label="Memuat metrik" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {KPI_CARDS.map((card) => (
                <div key={card.key} className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-7 w-20" />
                    <Skeleton className="h-8 w-full" />
                </div>
            ))}
        </div>
    );
}

function TopPages({ pages }: { pages: PageRow[] }) {
    if (pages.length === 0) return <EmptyState />;
    const max = Math.max(...pages.map((page) => page.views), 1);
    return (
        <ul className="flex flex-col gap-1">
            {pages.map((page) => (
                <li key={page.path} className="px-2 py-1.5">
                    <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                            <span className="block truncate text-sm text-ink">{page.title || page.path}</span>
                            {page.title && <span className="block truncate text-xs text-neutral-500">{page.path}</span>}
                        </span>
                        <span className="shrink-0 text-sm font-medium text-ink tabular-nums">
                            {formatNumber(page.views)}
                        </span>
                    </span>
                    <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full rounded-full bg-neutral-100">
                        <span
                            className="block h-1.5 rounded-full bg-[#257de0]"
                            style={{ width: `${(page.views / max) * 100}%` }}
                        />
                    </span>
                </li>
            ))}
        </ul>
    );
}

export default function Overview({ kpis, trend, channels, topPages, devices, newVsReturning }: OverviewProps) {
    const reportQuery = useReportQuery();
    return (
        <>
            <PageHeader title="Ringkasan" description="Gambaran kunjungan situs En's Collections." />
            <FilterBar granularity />

            <DeferredBlock data="kpis" fallback={<KpiSkeleton />}>
                {() => <KpiGrid kpis={kpis!} />}
            </DeferredBlock>

            <Panel title="Tren" description="Periode ini dibandingkan periode pembanding (garis putus-putus).">
                <DeferredBlock data="trend" fallback={<SkeletonChart />}>
                    {() => <TrendChart trend={trend!} />}
                </DeferredBlock>
            </Panel>

            <div className="grid gap-5 lg:grid-cols-2">
                <Panel
                    title="Kanal teratas"
                    description="Sesi per kanal. Klik untuk memfilter."
                    actions={
                        <Link
                            href={`/analytics/acquisition${reportQuery}`}
                            className="text-xs font-medium text-neutral-600 hover:text-ink"
                        >
                            Lihat akuisisi
                        </Link>
                    }
                >
                    <DeferredBlock data="channels">
                        {() => (
                            <BarList
                                items={dimensionItems(channels!, undefined, (row) => channelColor(row.value))}
                                param="channel"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel
                    title="Halaman teratas"
                    description="Tampilan halaman."
                    actions={
                        <Link
                            href={`/analytics/behavior${reportQuery}`}
                            className="text-xs font-medium text-neutral-600 hover:text-ink"
                        >
                            Lihat perilaku
                        </Link>
                    }
                >
                    <DeferredBlock data="topPages">{() => <TopPages pages={topPages!} />}</DeferredBlock>
                </Panel>
                <Panel title="Perangkat" description="Porsi sesi per jenis perangkat.">
                    <DeferredBlock data="devices">
                        {() => (
                            <div className="flex flex-col gap-4">
                                <SegmentedBar
                                    label="Sesi per perangkat"
                                    parts={devices!.map((row) => ({
                                        key: row.value,
                                        label: row.label || row.value || 'Tidak diketahui',
                                        value: row.sessions,
                                        share: row.share,
                                        color: deviceColor(row.value),
                                    }))}
                                />
                                <BarList
                                    items={dimensionItems(devices!, undefined, (row) => deviceColor(row.value))}
                                    param="device"
                                />
                            </div>
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel
                    title="Pengunjung baru vs kembali"
                    description="Porsi sesi."
                    actions={
                        <Link
                            href={`/analytics/audience${reportQuery}`}
                            className="text-xs font-medium text-neutral-600 hover:text-ink"
                        >
                            Lihat peta waktu kunjungan
                        </Link>
                    }
                >
                    <DeferredBlock data="newVsReturning">
                        {() => (
                            <div className="flex flex-col gap-4">
                                <LoyaltySplit data={newVsReturning!} />
                                <dl className="grid grid-cols-2 gap-3 text-sm">
                                    <div className="rounded-lg bg-neutral-50 p-3">
                                        <dt className="text-xs text-neutral-500">Pengunjung baru</dt>
                                        <dd className="mt-1 text-lg font-semibold text-ink">
                                            {formatNumber(newVsReturning!.new.visitors)}
                                        </dd>
                                    </div>
                                    <div className="rounded-lg bg-neutral-50 p-3">
                                        <dt className="text-xs text-neutral-500">Pengunjung kembali</dt>
                                        <dd className="mt-1 text-lg font-semibold text-ink">
                                            {formatNumber(newVsReturning!.returning.visitors)}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        )}
                    </DeferredBlock>
                </Panel>
            </div>
        </>
    );
}

Overview.layout = layout;
