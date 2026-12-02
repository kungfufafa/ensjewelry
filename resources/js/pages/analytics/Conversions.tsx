import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, dimensionItems } from '@/components/analytics/Breakdown';
import { Legend, type Series, TimeSeriesChart } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import Funnel from '@/components/analytics/Funnel';
import { Delta } from '@/components/analytics/KpiCard';
import { channelColor, goalColor } from '@/components/analytics/palette';
import {
    Badge,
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {goals.map((goal) => (
                <div
                    key={goal.key}
                    className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs"
                >
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-[13px] font-medium text-neutral-600">
                            <span
                                aria-hidden="true"
                                className="size-2 rounded-full"
                                style={{ background: goalColor(goal.key) }}
                            />
                            {goal.label}
                        </h3>
                        {goal.primary && <Badge tone="brand">Utama</Badge>}
                    </div>
                    <p className="text-2xl font-semibold tracking-tight text-ink">{formatNumber(goal.conversions)}</p>
                    <div className="flex flex-wrap items-center gap-2">
                        {(goal.delta !== null || goal.previousConversions === null) && <Delta delta={goal.delta} />}
                        {goal.previousConversions !== null && (
                            <span className="text-xs text-neutral-500">
                                sebelumnya {formatNumber(goal.previousConversions)}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-neutral-500">
                        {formatNumber(goal.convertedSessions)} sesi berkonversi · tingkat konversi{' '}
                        <span className="font-medium text-ink">{formatPercent(goal.conversionRate)}</span>
                    </p>
                </div>
            ))}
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
    const series: Series[] = goals.map((goal) => ({ key: goal.key, name: goal.label, color: goalColor(goal.key) }));
    const data = points.map((point) => ({
        date: point.date,
        ...Object.fromEntries(goals.map((goal) => [goal.key, point.goals[goal.key] ?? 0])),
    }));

    return (
        <div className="flex flex-col gap-3">
            <Legend series={series} />
            <p className="sr-only">Total {formatNumber(total)} konversi pada periode ini.</p>
            <TimeSeriesChart data={data} series={series} granularity={granularity} />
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
                    render: (row) => (
                        <span className="block max-w-[16rem] truncate font-medium text-ink">{row.value || '—'}</span>
                    ),
                    sortValue: (row) => row.value,
                },
                {
                    key: 'goal',
                    label: 'Sasaran',
                    render: (row) => (row.goal ? goalLabel(row.goal) : 'Semua sasaran'),
                    sortValue: (row) => row.goal,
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
                    render: (r) => formatNumber(r.sessions),
                    sortValue: (r) => r.sessions,
                },
            ]}
        />
    );
}

function conversionItems(rows: DimensionRow[], color?: (row: DimensionRow) => string) {
    const converting = rows.filter((row) => row.conversions > 0).sort((a, b) => b.conversions - a.conversions);
    const total = converting.reduce((sum, row) => sum + row.conversions, 0);
    return dimensionItems(converting, undefined, color).map((item, i) => ({
        ...item,
        value: converting[i].conversions,
        share: total > 0 ? converting[i].conversions / total : 0,
    }));
}

export default function Conversions({ filters, goals, conversionTrend, funnel, breakdowns }: ConversionsProps) {
    return (
        <>
            <PageHeader title="Konversi" description="Sasaran, corong menuju chat WhatsApp, dan asal konversi." />
            <FilterBar granularity />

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

            <div className="grid gap-5 xl:grid-cols-5">
                <Panel className="xl:col-span-3" title="Tren konversi">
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
                    description="Sesi yang mencapai tiap langkah secara berurutan."
                >
                    <DeferredBlock data="funnel">{() => <Funnel steps={funnel!} />}</DeferredBlock>
                </Panel>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
                <Panel title="Per kanal" description="Konversi per kanal. Klik untuk memfilter.">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <BarList
                                items={conversionItems(breakdowns!.byChannel, (row) => channelColor(row.value))}
                                param="channel"
                                valueLabel="konversi"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Per kampanye">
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
                <Panel title="Per halaman masuk">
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

            <div className="grid gap-5 lg:grid-cols-2">
                <Panel title="Halaman tempat konversi">
                    <DeferredBlock data="breakdowns">
                        {() => (
                            <ConversionTable rows={breakdowns!.byPage} caption="Konversi per halaman" label="Halaman" />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Label tombol" description="Tombol yang menghasilkan konversi.">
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
