import { Link } from '@inertiajs/react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, LoyaltySplit, SegmentedBar, dimensionItems } from '@/components/analytics/Breakdown';
import { TrendChart } from '@/components/analytics/charts';
import { DEFINITIONS } from '@/components/analytics/definitions';
import FilterBar, { GranularitySelect } from '@/components/analytics/FilterBar';
import { useReportQuery } from '@/components/analytics/filters';
import KpiCard, { KpiFigure } from '@/components/analytics/KpiCard';
import { deviceColor } from '@/components/analytics/palette';
import { DeferredBlock, PageHeader, Panel, Skeleton, SkeletonChart } from '@/components/analytics/ui';
import { formatDuration, formatNumber, formatPercent } from '@/lib/analytics-format';
import type { Kpis, OverviewProps, PageRow } from '@/types/analytics';

type KpiKey = Exclude<keyof Kpis, 'anonymousShare'>;

type KpiSpec = { key: KpiKey; label: string; format: (value: number) => string; invert?: boolean };

// The four the team reads first: who came, how often, and whether they reached out.
const LEAD: KpiSpec[] = [
    { key: 'uniqueVisitors', label: 'Pengunjung unik', format: formatNumber },
    { key: 'sessions', label: 'Sesi', format: formatNumber },
    { key: 'conversions', label: 'Konversi', format: formatNumber },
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
    'grid grid-cols-2 rounded-xl border border-ink/8 bg-white sm:grid-cols-3 xl:grid-cols-6 [&>*]:border-ink/8',
    'max-sm:[&>*:nth-child(odd)]:border-r max-sm:[&>*:nth-child(n+3)]:border-t',
    'sm:max-xl:[&>*:not(:nth-child(3n))]:border-r sm:max-xl:[&>*:nth-child(n+4)]:border-t',
    'xl:[&>*:not(:last-child)]:border-r',
].join(' ');

function KpiGrid({ kpis }: { kpis: Kpis }) {
    return (
        <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {LEAD.map((card) => (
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
                <p className="text-xs text-neutral-500">
                    {formatPercent(kpis.anonymousShare)} sesi dari pengunjung anonim (tanpa persetujuan cookie), jadi
                    pengunjung unik bisa sedikit lebih tinggi
                </p>
            )}
        </div>
    );
}

function KpiSkeleton() {
    return (
        <div role="status" aria-label="Memuat metrik" className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {LEAD.map((card) => (
                    <div
                        key={card.key}
                        className="flex flex-col gap-3 rounded-xl border border-ink/8 bg-white p-4 sm:p-5"
                    >
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-9 w-20" />
                        <Skeleton className="h-3 w-28" />
                    </div>
                ))}
            </div>
            {/* Same grid and cell padding as the real strip, so nothing below jumps when the figures arrive. */}
            <div className={FIGURES_GRID}>
                {SUPPORTING.map((card) => (
                    <div key={card.key} className="flex flex-col gap-1 px-4 py-3.5 sm:px-5">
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

function TopPages({ pages }: { pages: PageRow[] }) {
    const total = pages.reduce((sum, page) => sum + page.views, 0) || 1;
    return (
        <BarList
            items={pages.map((page) => ({
                key: page.path,
                label: page.title || page.path,
                meta: page.title ? (
                    <span className="max-w-[40%] shrink-0 truncate text-xs text-neutral-500">{page.path}</span>
                ) : undefined,
                text: page.title ? `${page.title} (${page.path})` : page.path,
                value: page.views,
                share: page.views / total,
            }))}
            valueLabel="tampilan"
        />
    );
}

const linkClass =
    'rounded text-xs font-medium text-neutral-600 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none';

export default function Overview({ kpis, trend, channels, topPages, devices, newVsReturning }: OverviewProps) {
    const reportQuery = useReportQuery();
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

            <Panel title="Tren" actions={<GranularitySelect />}>
                <DeferredBlock data="trend" fallback={<SkeletonChart />}>
                    {() => <TrendChart trend={trend!} />}
                </DeferredBlock>
            </Panel>

            <div className="grid gap-5 lg:grid-cols-2">
                <Panel
                    title="Kanal teratas"
                    description="Pilih kanal untuk memfilter laporan"
                    actions={
                        <Link href={`/analytics/acquisition${reportQuery}`} className={linkClass}>
                            Lihat akuisisi
                        </Link>
                    }
                >
                    <DeferredBlock data="channels">
                        {() => <BarList items={dimensionItems(channels!)} param="channel" />}
                    </DeferredBlock>
                </Panel>
                <Panel
                    title="Halaman teratas"
                    description="Menurut tampilan halaman"
                    actions={
                        <Link href={`/analytics/behavior${reportQuery}`} className={linkClass}>
                            Lihat perilaku
                        </Link>
                    }
                >
                    <DeferredBlock data="topPages">{() => <TopPages pages={topPages!} />}</DeferredBlock>
                </Panel>
                <Panel title="Perangkat" description="Porsi sesi per jenis perangkat">
                    <DeferredBlock data="devices">
                        {() => (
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
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel
                    title="Pengunjung baru vs kembali"
                    description="Porsi sesi"
                    actions={
                        <Link href={`/analytics/audience${reportQuery}`} className={linkClass}>
                            Lihat audiens
                        </Link>
                    }
                >
                    <DeferredBlock data="newVsReturning">{() => <LoyaltySplit data={newVsReturning!} />}</DeferredBlock>
                </Panel>
            </div>
        </>
    );
}

Overview.layout = layout;
