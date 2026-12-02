import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, dimensionItems, metricColumns } from '@/components/analytics/Breakdown';
import { Legend, type Series, TimeSeriesChart } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import { useReportFilters } from '@/components/analytics/filters';
import { channelColor, channelRank } from '@/components/analytics/palette';
import { ChartDataTable, DeferredBlock, EmptyState, PageHeader, Panel, SkeletonChart } from '@/components/analytics/ui';
import { formatBucketLong, formatNumber } from '@/lib/analytics-format';
import type { AcquisitionProps, CampaignRow, ChannelTrend, DimensionRow, SourceRow } from '@/types/analytics';

function ChannelTrendChart({ trend }: { trend: ChannelTrend }) {
    const channels = [...trend.channels].sort((a, b) => channelRank(a.value) - channelRank(b.value));
    const total = trend.points.reduce(
        (sum, point) => sum + Object.values(point.channels).reduce((a, b) => a + b, 0),
        0,
    );
    if (channels.length === 0 || total === 0) return <EmptyState />;

    const series: Series[] = channels.map((channel) => ({
        key: channel.value,
        name: channel.label,
        color: channelColor(channel.value),
        area: true,
    }));
    const data = trend.points.map((point) => ({
        date: point.date,
        ...Object.fromEntries(channels.map((channel) => [channel.value, point.channels[channel.value] ?? 0])),
    }));

    return (
        <div className="flex flex-col gap-3">
            <Legend series={series} />
            <p className="sr-only">Sesi per kanal dari waktu ke waktu, total {formatNumber(total)} sesi.</p>
            <TimeSeriesChart data={data} series={series} granularity={trend.granularity} stacked />
            <ChartDataTable
                caption="Sesi per kanal"
                headers={['Waktu', ...channels.map((channel) => channel.label)]}
                rows={trend.points.map((point) => [
                    formatBucketLong(point.date, trend.granularity),
                    ...channels.map((channel) => formatNumber(point.channels[channel.value] ?? 0)),
                ])}
            />
        </div>
    );
}

function ChannelTable({ rows }: { rows: DimensionRow[] }) {
    const { apply } = useReportFilters();
    return (
        <DataTable<DimensionRow>
            rows={rows}
            rowKey={(row) => row.value}
            caption="Kanal"
            onRowClick={(row) => apply({ channel: row.value })}
            rowActionLabel={(row) => `Filter kanal ${row.label}`}
            defaultSort={{ key: 'sessions', dir: 'desc' }}
            columns={[
                {
                    key: 'label',
                    label: 'Kanal',
                    render: (row) => (
                        <span className="inline-flex items-center gap-2 font-medium text-ink">
                            <span
                                aria-hidden="true"
                                className="size-2 rounded-full"
                                style={{ background: channelColor(row.value) }}
                            />
                            {row.label || row.value}
                        </span>
                    ),
                    sortValue: (row) => row.label,
                },
                ...metricColumns<DimensionRow>(),
            ]}
        />
    );
}

function SourceTable({ rows }: { rows: SourceRow[] }) {
    const { apply } = useReportFilters();
    return (
        <DataTable<SourceRow>
            rows={rows}
            rowKey={(row) => `${row.source}/${row.medium}`}
            caption="Sumber dan medium"
            onRowClick={(row) => apply({ source: row.source || null, medium: row.medium || null })}
            rowActionLabel={(row) => `Filter ${row.source || '(langsung)'} / ${row.medium || '(none)'}`}
            defaultSort={{ key: 'sessions', dir: 'desc' }}
            columns={[
                {
                    key: 'source',
                    label: 'Sumber / medium',
                    render: (row) => (
                        <span className="font-medium text-ink">
                            {row.source || '(langsung)'}{' '}
                            <span className="font-normal text-neutral-500">/ {row.medium || '(none)'}</span>
                        </span>
                    ),
                    sortValue: (row) => `${row.source}/${row.medium}`,
                },
                ...metricColumns<SourceRow>(),
            ]}
        />
    );
}

function CampaignTable({ rows }: { rows: CampaignRow[] }) {
    const { apply } = useReportFilters();
    const dash = (value: string) => value || <span className="text-neutral-400">—</span>;
    return (
        <DataTable<CampaignRow>
            rows={rows}
            rowKey={(row) => [row.campaign, row.source, row.medium, row.term, row.content].join('|')}
            caption="Kampanye UTM"
            onRowClick={(row) => apply({ campaign: row.campaign || null })}
            rowActionLabel={(row) => `Filter kampanye ${row.campaign}`}
            defaultSort={{ key: 'sessions', dir: 'desc' }}
            empty="Belum ada kunjungan dari kampanye UTM pada periode ini"
            columns={[
                {
                    key: 'campaign',
                    label: 'Kampanye',
                    render: (row) => <span className="font-medium text-ink">{row.campaign || '(tanpa nama)'}</span>,
                    sortValue: (row) => row.campaign,
                },
                { key: 'source', label: 'Sumber', render: (row) => dash(row.source), sortValue: (row) => row.source },
                { key: 'medium', label: 'Medium', render: (row) => dash(row.medium), sortValue: (row) => row.medium },
                { key: 'term', label: 'Term', render: (row) => dash(row.term), sortValue: (row) => row.term },
                {
                    key: 'content',
                    label: 'Content',
                    render: (row) => dash(row.content),
                    sortValue: (row) => row.content,
                },
                ...metricColumns<CampaignRow>(),
            ]}
        />
    );
}

export default function Acquisition({ channels, channelTrend, sources, referrers, campaigns }: AcquisitionProps) {
    return (
        <>
            <PageHeader
                title="Akuisisi"
                description="Dari mana pengunjung datang: kanal, sumber, kampanye, dan perujuk."
            />
            <FilterBar granularity />

            <Panel title="Tren kanal" description="Sesi per kanal, bertumpuk.">
                <DeferredBlock data="channelTrend" fallback={<SkeletonChart />}>
                    {() => <ChannelTrendChart trend={channelTrend!} />}
                </DeferredBlock>
            </Panel>

            <Panel title="Kanal" description="Klik baris untuk memfilter semua laporan.">
                <DeferredBlock data="channels">{() => <ChannelTable rows={channels!} />}</DeferredBlock>
            </Panel>

            <div className="grid gap-5 2xl:grid-cols-3">
                <Panel className="2xl:col-span-2" title="Sumber / medium">
                    <DeferredBlock data="sources">{() => <SourceTable rows={sources!} />}</DeferredBlock>
                </Panel>
                <Panel title="Situs perujuk" description="Sesi per host perujuk.">
                    <DeferredBlock data="referrers">
                        {() => (
                            <BarList
                                items={dimensionItems(referrers!).map((item) => ({ ...item, filter: undefined }))}
                                limit={12}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>

            <Panel title="Kampanye UTM">
                <DeferredBlock data="campaigns">{() => <CampaignTable rows={campaigns!} />}</DeferredBlock>
            </Panel>
        </>
    );
}

Acquisition.layout = layout;
