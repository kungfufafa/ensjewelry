import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, LoyaltySplit, ShareCell, dimensionItems } from '@/components/analytics/Breakdown';
import { type Series, TimeSeriesChart } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import FilterBar, { GranularitySelect } from '@/components/analytics/FilterBar';
import { useReportFilters } from '@/components/analytics/filters';
import Heatmap from '@/components/analytics/Heatmap';
import { loyaltyColor } from '@/components/analytics/palette';
import {
    ChartDataTable,
    DeferredBlock,
    EmptyState,
    PageHeader,
    Panel,
    SkeletonChart,
    SkeletonRows,
} from '@/components/analytics/ui';
import { countryName, formatBucketLong, formatNumber, ipRegion, languageName } from '@/lib/analytics-format';
import type { AudienceProps, CityRow, NewVsReturning, RegionRow } from '@/types/analytics';

let shortRegions: Intl.DisplayNames | null = null;

/** "en-US" → "Inggris (AS)", "id-ID" → "Indonesia": one set of parentheses, and none when the region repeats the language. */
function languageLabel(code: string): string {
    if (!code) return 'Tidak diketahui';
    const [base, region] = code.split(/[-_]/);
    const language = languageName(base);
    if (!region || region.length !== 2) return language;
    try {
        shortRegions ??= new Intl.DisplayNames(['id'], { type: 'region', style: 'short' });
        const place = shortRegions.of(region.toUpperCase()) ?? region.toUpperCase();
        return place === language ? language : `${language} (${place})`;
    } catch {
        return language;
    }
}

function LoyaltyTrend({
    data,
    granularity,
}: {
    data: NewVsReturning;
    granularity: AudienceProps['filters']['granularity'];
}) {
    // One busy bucket among empty ones is a spike on a flat line, not a trend; the split above already says it.
    const filled = data.trend.filter((point) => point.new + point.returning > 0).length;
    if (filled < 2) {
        return <p className="text-xs text-neutral-500">Tren tampil setelah ada sesi di lebih dari satu titik waktu</p>;
    }
    // Stacked bars: each bucket's sessions split into new and returning, coloured like the split above (its legend).
    const series: Series[] = [
        { key: 'new', name: 'Baru', color: loyaltyColor('new'), area: true },
        { key: 'returning', name: 'Kembali', color: loyaltyColor('returning'), area: true },
    ];
    return (
        <div className="flex flex-col gap-2">
            <TimeSeriesChart data={data.trend} series={series} granularity={granularity} height={200} stacked />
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
            onRowClick={(row) => apply({ country: row.country })}
            isRowClickable={(row) => Boolean(row.country)}
            rowActionLabel={(row) => `Filter negara ${countryName(row.country)}`}
            defaultSort={{ key: 'sessions', dir: 'desc' }}
            maxHeight="max-h-[420px]"
            columns={[
                {
                    key: 'name',
                    label: city ? 'Kota' : 'Wilayah',
                    title: (row) =>
                        [
                            ('city' in row ? row.city : row.region) || 'Tidak diketahui',
                            city ? row.region : '',
                            countryName(row.country),
                        ]
                            .filter(Boolean)
                            .join(', '),
                    render: (row) => (
                        <span className="block">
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
                    hideBelow: 'sm',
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

/**
 * Region and city only come from IP location (GeoIP database or proxy headers); the browser timezone fills
 * the country alone. Panels without a single named row are dropped instead of listing "Tidak diketahui".
 */
function PlaceSection({ regions, cities }: { regions: RegionRow[]; cities: CityRow[] }) {
    const placed = regions.filter((row) => ipRegion(row.region));
    const hasCities = cities.some((row) => row.city);

    if (placed.length === 0 && !hasCities) {
        return (
            <Panel title="Wilayah dan kota" className="flex-1">
                <EmptyState>Wilayah dan kota tampil setelah lokasi IP aktif</EmptyState>
            </Panel>
        );
    }

    return (
        <>
            {placed.length > 0 && (
                <Panel title="Wilayah" description="Dari lokasi IP">
                    <GeoTable rows={placed} />
                </Panel>
            )}
            {hasCities && (
                <Panel title="Kota" description={placed.length > 0 ? undefined : 'Dari lokasi IP'}>
                    <GeoTable rows={cities} city />
                </Panel>
            )}
        </>
    );
}

export default function Audience(props: AudienceProps) {
    const { filters, countries, regions, cities, devices, browsers, os, languages, heatmap, newVsReturning } = props;

    return (
        <>
            <PageHeader title="Audiens" description="Siapa pengunjungnya dan kapan mereka datang" />
            <FilterBar />

            {/* Negara loads on its own, so a failed region or city query never hides the country list. */}
            <div className="grid gap-5 lg:grid-cols-2">
                <Panel title="Negara" description="Pilih negara untuk memfilter laporan">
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
                <div className="flex min-w-0 flex-col gap-5">
                    <DeferredBlock
                        data={['regions', 'cities']}
                        fallback={
                            <Panel title="Wilayah" className="flex-1">
                                <SkeletonRows />
                            </Panel>
                        }
                    >
                        {() => <PlaceSection regions={regions!} cities={cities!} />}
                    </DeferredBlock>
                </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                <Panel title="Perangkat">
                    <DeferredBlock data="devices">
                        {() => <BarList items={dimensionItems(devices!)} param="device" />}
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
                                items={languages!.map((row) => ({
                                    key: row.value,
                                    label: languageLabel(row.value),
                                    meta: row.value ? (
                                        <span className="shrink-0 text-xs text-neutral-500">{row.value}</span>
                                    ) : undefined,
                                    text: languageLabel(row.value),
                                    value: row.sessions,
                                    share: row.share,
                                }))}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>

            <Panel title="Waktu kunjungan" description="Sesi per hari dan jam (waktu lokal laporan)">
                <DeferredBlock data="heatmap" fallback={<SkeletonChart height={220} />}>
                    {() => <Heatmap heatmap={heatmap!} />}
                </DeferredBlock>
            </Panel>

            <Panel title="Pengunjung baru vs kembali" actions={<GranularitySelect />}>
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
