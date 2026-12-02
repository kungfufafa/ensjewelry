import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, LoyaltySplit, ShareCell, dimensionItems } from '@/components/analytics/Breakdown';
import { Legend, type Series, TimeSeriesChart } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import { useReportFilters } from '@/components/analytics/filters';
import Heatmap from '@/components/analytics/Heatmap';
import { deviceColor, loyaltyColor } from '@/components/analytics/palette';
import { ChartDataTable, DeferredBlock, EmptyState, PageHeader, Panel, SkeletonChart } from '@/components/analytics/ui';
import { countryName, formatBucketLong, formatNumber, languageName } from '@/lib/analytics-format';
import type { AudienceProps, CityRow, NewVsReturning, RegionRow } from '@/types/analytics';

function LoyaltyTrend({
    data,
    granularity,
}: {
    data: NewVsReturning;
    granularity: AudienceProps['filters']['granularity'];
}) {
    const total = data.trend.reduce((sum, point) => sum + point.new + point.returning, 0);
    if (total === 0) return null;
    const series: Series[] = [
        { key: 'new', name: 'Baru', color: loyaltyColor('new') },
        { key: 'returning', name: 'Kembali', color: loyaltyColor('returning') },
    ];
    return (
        <div className="flex flex-col gap-2">
            <Legend series={series} />
            <TimeSeriesChart data={data.trend} series={series} granularity={granularity} height={200} />
            <ChartDataTable
                caption="Sesi pengunjung baru dan kembali"
                headers={['Waktu', 'Baru', 'Kembali']}
                rows={data.trend.map((point) => [
                    formatBucketLong(point.date, granularity),
                    formatNumber(point.new),
                    formatNumber(point.returning),
                ])}
            />
        </div>
    );
}

function GeoTable<T extends RegionRow | CityRow>({ rows, city }: { rows: T[]; city?: boolean }) {
    const { apply } = useReportFilters();
    return (
        <DataTable<T>
            rows={rows}
            rowKey={(row) => `${row.country}|${row.region}|${'city' in row ? row.city : ''}`}
            caption={city ? 'Kota' : 'Wilayah'}
            onRowClick={(row) => (row.country ? apply({ country: row.country }) : undefined)}
            rowActionLabel={(row) => `Filter negara ${countryName(row.country)}`}
            defaultSort={{ key: 'sessions', dir: 'desc' }}
            maxHeight="max-h-[420px]"
            columns={[
                {
                    key: 'name',
                    label: city ? 'Kota' : 'Wilayah',
                    render: (row) => (
                        <span className="block max-w-[14rem]">
                            <span className="block truncate font-medium text-ink">
                                {('city' in row ? row.city : row.region) || 'Tidak diketahui'}
                            </span>
                            <span className="block truncate text-xs text-neutral-500">
                                {city && row.region ? `${row.region}, ` : ''}
                                {countryName(row.country)}
                            </span>
                        </span>
                    ),
                    sortValue: (row) => ('city' in row ? row.city : row.region),
                },
                {
                    key: 'sessions',
                    label: 'Sesi',
                    align: 'right',
                    render: (r) => formatNumber(r.sessions),
                    sortValue: (r) => r.sessions,
                },
                {
                    key: 'visitors',
                    label: 'Pengunjung',
                    align: 'right',
                    render: (r) => formatNumber(r.visitors),
                    sortValue: (r) => r.visitors,
                },
                {
                    key: 'share',
                    label: 'Porsi',
                    align: 'right',
                    render: (r) => <ShareCell share={r.share} />,
                    sortValue: (r) => r.share,
                },
            ]}
        />
    );
}

export default function Audience(props: AudienceProps) {
    const { filters, countries, regions, cities, devices, browsers, os, languages, heatmap, newVsReturning } = props;

    return (
        <>
            <PageHeader title="Audiens" description="Lokasi, perangkat, bahasa, dan waktu kunjungan." />
            <FilterBar granularity />

            <div className="grid gap-5 xl:grid-cols-3">
                <Panel title="Negara" description="Sesi per negara. Klik untuk memfilter.">
                    <DeferredBlock data="countries">
                        {() => (
                            <BarList
                                items={dimensionItems(countries!, (row) => countryName(row.value))}
                                param="country"
                                limit={10}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Wilayah">
                    <DeferredBlock data="regions">{() => <GeoTable rows={regions!} />}</DeferredBlock>
                </Panel>
                <Panel title="Kota">
                    <DeferredBlock data="cities">{() => <GeoTable rows={cities!} city />}</DeferredBlock>
                </Panel>
            </div>

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                <Panel title="Perangkat">
                    <DeferredBlock data="devices">
                        {() => (
                            <BarList
                                items={dimensionItems(devices!, undefined, (row) => deviceColor(row.value))}
                                param="device"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Browser">
                    <DeferredBlock data="browsers">
                        {() => <BarList items={dimensionItems(browsers!)} param="browser" />}
                    </DeferredBlock>
                </Panel>
                <Panel title="Sistem operasi">
                    <DeferredBlock data="os">{() => <BarList items={dimensionItems(os!)} param="os" />}</DeferredBlock>
                </Panel>
                <Panel title="Bahasa">
                    <DeferredBlock data="languages">
                        {() => (
                            <BarList
                                items={dimensionItems(languages!, (row) =>
                                    row.value ? `${languageName(row.value)} (${row.value})` : 'Tidak diketahui',
                                ).map((item) => ({ ...item, filter: undefined }))}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>

            <Panel title="Waktu kunjungan" description="Sesi per hari dan jam (waktu lokal laporan).">
                <DeferredBlock data="heatmap" fallback={<SkeletonChart height={220} />}>
                    {() => <Heatmap heatmap={heatmap!} />}
                </DeferredBlock>
            </Panel>

            <Panel title="Pengunjung baru vs kembali" description="Porsi sesi dan trennya.">
                <DeferredBlock data="newVsReturning" fallback={<SkeletonChart height={200} />}>
                    {() =>
                        newVsReturning!.new.sessions + newVsReturning!.returning.sessions === 0 ? (
                            <EmptyState />
                        ) : (
                            <div className="flex flex-col gap-5">
                                <LoyaltySplit data={newVsReturning!} />
                                <LoyaltyTrend data={newVsReturning!} granularity={filters.granularity} />
                            </div>
                        )
                    }
                </DeferredBlock>
            </Panel>
        </>
    );
}

Audience.layout = layout;
