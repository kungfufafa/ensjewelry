import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, dimensionItems } from '@/components/analytics/Breakdown';
import { Legend, type Series, TimeSeriesChart } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import FilterBar, { GranularitySelect } from '@/components/analytics/FilterBar';
import Funnel from '@/components/analytics/Funnel';
import { Delta } from '@/components/analytics/KpiCard';
import { goalColor } from '@/components/analytics/palette';
import {
    ChartDataTable,
    DeferredBlock,
    EmptyState,
    PageHeader,
    Panel,
    Skeleton,
    SkeletonChart,
} from '@/components/analytics/ui';
import { formatBucketLong, formatNumber, formatPercent, goalLabel } from '@/lib/analytics-format';
import type {
    ConversionPoint,
    ConversionRow,
    ConversionsProps,
    DimensionRow,
    GoalCard,
    Granularity,
} from '@/types/analytics';

function GoalCards({ goals }: { goals: GoalCard[] }) {
    if (goals.length === 0) return <EmptyState />;
    return (
        <div className="grid gap-3 sm:grid-cols-3">
            {goals.map((goal) => {
                // Same rule as the KPI cards: no prior conversions and some now is "baru", not an infinite delta.
                const fresh = goal.previousConversions === 0 && goal.conversions > 0;
                return (
                    <dl
                        key={goal.key}
                        className="flex flex-col gap-2 rounded-xl border border-ink/8 bg-white p-4 sm:p-5"
                    >
                        <dt className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm text-neutral-600">
                            <span className="flex min-w-0 items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="size-2 shrink-0 rounded-full"
                                    style={{ background: goalColor(goal.key) }}
                                />
                                {goal.label}
                            </span>
                            {goal.primary && <span className="text-xs text-neutral-500">Utama</span>}
                        </dt>
                        <dd className="text-[28px] leading-9 font-medium tracking-tight text-ink tabular-nums">
                            {formatNumber(goal.conversions)}
                        </dd>
                        <dd className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-neutral-500">
                            {fresh ? (
                                <span>baru</span>
                            ) : (
                                (goal.delta !== null || goal.previousConversions === null) && (
                                    <Delta delta={goal.delta} />
                                )
                            )}
                            {goal.previousConversions !== null && (
                                <span className="tabular-nums">
                                    {(fresh || goal.delta !== null) && <span aria-hidden="true">· </span>}
                                    sebelumnya {formatNumber(goal.previousConversions)}
                                </span>
                            )}
                        </dd>
                        <dd className="text-xs text-neutral-500">
                            <span className="tabular-nums">{formatNumber(goal.convertedSessions)}</span> sesi
                            berkonversi ·{' '}
                            <span className="whitespace-nowrap">
                                tingkat konversi{' '}
                                <span className="font-medium text-ink tabular-nums">
                                    {formatPercent(goal.conversionRate)}
                                </span>
                            </span>
                        </dd>
                    </dl>
                );
            })}
        </div>
    );
}

function ConversionTrend({
    points,
    goals,
    granularity,
}: {
    points: ConversionPoint[];
    goals: GoalCard[];
    granularity: Granularity;
}) {
    const total = points.reduce((sum, point) => sum + point.total, 0);
    if (total === 0) return <EmptyState>Belum ada konversi pada periode ini</EmptyState>;
    const series: Series[] = goals.map((goal) => ({
        key: goal.key,
        name: goal.label,
        color: goalColor(goal.key),
        area: true,
    }));
    const data = points.map((point) => ({
        date: point.date,
        ...Object.fromEntries(goals.map((goal) => [goal.key, point.goals[goal.key] ?? 0])),
    }));

    return (
        <div className="flex flex-col gap-3">
            {/* Legend in card order (primary goal first), not stack order. */}
            <Legend series={series} />
            <p className="sr-only">Total {formatNumber(total)} konversi pada periode ini.</p>
            <TimeSeriesChart data={data} series={series} granularity={granularity} stacked />
            <ChartDataTable
                caption="Konversi per sasaran"
                headers={['Waktu', ...goals.map((goal) => goal.label), 'Total']}
                rows={points.map((point) => [
                    formatBucketLong(point.date, granularity),
                    ...goals.map((goal) => formatNumber(point.goals[goal.key] ?? 0)),
                    formatNumber(point.total),
                ])}
            />
        </div>
    );
}

function ConversionTable({ rows, caption, label }: { rows: ConversionRow[]; caption: string; label: string }) {
    return (
        <DataTable<ConversionRow>
            rows={rows}
            rowKey={(row) => `${row.value}|${row.goal}`}
            caption={caption}
            defaultSort={{ key: 'conversions', dir: 'desc' }}
            empty="Belum ada konversi pada periode ini"
            maxHeight="max-h-[420px]"
            columns={[
                {
                    key: 'value',
                    label,
                    maxWidth: 'max-w-40 @sm:max-w-56 @xl:max-w-80',
                    // The goal rides along as a second line; by-page rows carry none, so nothing shows there.
                    render: (row) => (
                        <>
                            <span className="line-clamp-2 block font-medium whitespace-normal text-ink">
                                {row.value || '—'}
                            </span>
                            {row.goal && (
                                <span className="block truncate text-xs text-neutral-500">{goalLabel(row.goal)}</span>
                            )}
                        </>
                    ),
                    title: (row) => [row.value || '—', row.goal ? goalLabel(row.goal) : ''].filter(Boolean).join(' — '),
                    sortValue: (row) => row.value,
                },
                {
                    key: 'conversions',
                    label: 'Konversi',
                    align: 'right',
                    render: (r) => formatNumber(r.conversions),
                    sortValue: (r) => r.conversions,
                },
                {
                    key: 'sessions',
                    label: 'Sesi',
                    align: 'right',
                    hideBelow: 'sm',
                    render: (r) => formatNumber(r.sessions),
                    sortValue: (r) => r.sessions,
                },
            ]}
        />
    );
}

function conversionItems(rows: DimensionRow[]) {
    const converting = rows.filter((row) => row.conversions > 0).sort((a, b) => b.conversions - a.conversions);
    const total = converting.reduce((sum, row) => sum + row.conversions, 0);
    return dimensionItems(converting).map((item, i) => ({
        ...item,
        value: converting[i].conversions,
        share: total > 0 ? converting[i].conversions / total : 0,
    }));
}

export default function Conversions({ filters, goals, conversionTrend, funnel, breakdowns }: ConversionsProps) {
    return (
        <>
            <PageHeader title="Konversi" description="Sasaran, corong menuju chat WhatsApp, dan asal konversi" />
            <FilterBar />

            <DeferredBlock
                data="goals"
                fallback={
                    <div className="grid gap-3 sm:grid-cols-3">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-36 w-full" />
                        ))}
                    </div>
                }
            >
                {() => <GoalCards goals={goals!} />}
            </DeferredBlock>

            <div className="grid items-start gap-5 xl:grid-cols-5">
                <Panel className="xl:col-span-3" title="Tren konversi" actions={<GranularitySelect />}>
                    <DeferredBlock data={['goals', 'conversionTrend']} fallback={<SkeletonChart />}>
                        {() => (
                            <ConversionTrend
                                points={conversionTrend!}
                                goals={goals!}
                                granularity={filters.granularity}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel
                    className="xl:col-span-2"
                    title="Corong"
                    description="Sesi yang mencapai tiap langkah secara berurutan"
                >
                    <DeferredBlock data="funnel">{() => <Funnel steps={funnel!} />}</DeferredBlock>
                </Panel>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-3">
                <Panel title="Per kanal" description="Pilih kanal untuk memfilter laporan">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <BarList
                                items={conversionItems(breakdowns!.byChannel)}
                                param="channel"
                                valueLabel="konversi"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Per kampanye" description="Pilih kampanye untuk memfilter laporan">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <BarList
                                items={conversionItems(breakdowns!.byCampaign)}
                                param="campaign"
                                valueLabel="konversi"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Per halaman masuk" description="Pilih halaman untuk memfilter laporan">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <BarList
                                items={conversionItems(breakdowns!.byLanding)}
                                param="landing"
                                valueLabel="konversi"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-2">
                <Panel title="Halaman tempat konversi">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <ConversionTable rows={breakdowns!.byPage} caption="Konversi per halaman" label="Halaman" />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Label tombol">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <ConversionTable
                                rows={breakdowns!.byLabel}
                                caption="Konversi per label tombol"
                                label="Label"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>
        </>
    );
}

Conversions.layout = layout;
