import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, ShareCell, dimensionItems } from '@/components/analytics/Breakdown';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import { useReportFilters } from '@/components/analytics/filters';
import { DeferredBlock, PageHeader, Panel } from '@/components/analytics/ui';
import { eventLabel, formatDuration, formatNumber, formatPercent, goalLabel } from '@/lib/analytics-format';
import type { BehaviorProps, DimensionRow, FlowRow, InteractionRow, PageRow, SectionRow } from '@/types/analytics';

function PagesTable({ rows }: { rows: PageRow[] }) {
    const { apply } = useReportFilters();
    return (
        <DataTable<PageRow>
            rows={rows}
            rowKey={(row) => row.path}
            caption="Halaman"
            onRowClick={(row) => apply({ landing: row.path })}
            // Only pages that start sessions narrow the report; the rest would empty every panel.
            isRowClickable={(row) => row.entries > 0}
            rowActionLabel={(row) => `Filter sesi yang masuk lewat ${row.path}`}
            defaultSort={{ key: 'views', dir: 'desc' }}
            columns={[
                {
                    key: 'path',
                    label: 'Halaman',
                    // A full-width panel: let titles and paths use the room instead of stopping at 20rem.
                    maxWidth: 'max-w-48 @sm:max-w-64 @xl:max-w-80 @4xl:max-w-[28rem] @5xl:max-w-[36rem]',
                    render: (row) => (
                        <>
                            <span className="block truncate font-medium text-ink">{row.title || row.path}</span>
                            {row.title && <span className="block truncate text-xs text-neutral-500">{row.path}</span>}
                        </>
                    ),
                    title: (row) => (row.title ? `${row.title} — ${row.path}` : row.path),
                    sortValue: (row) => row.title || row.path,
                },
                {
                    key: 'views',
                    label: 'Tampilan',
                    align: 'right',
                    render: (r) => formatNumber(r.views),
                    sortValue: (r) => r.views,
                },
                {
                    key: 'uniqueVisitors',
                    label: 'Pengunjung',
                    align: 'right',
                    hideBelow: 'md',
                    render: (r) => formatNumber(r.uniqueVisitors),
                    sortValue: (r) => r.uniqueVisitors,
                },
                {
                    key: 'avgEngagedMs',
                    label: 'Waktu aktif rata-rata',
                    align: 'right',
                    hideBelow: 'sm',
                    render: (r) => formatDuration(r.avgEngagedMs),
                    sortValue: (r) => r.avgEngagedMs,
                },
                {
                    key: 'exitRate',
                    label: 'Tingkat keluar',
                    align: 'right',
                    hideBelow: 'sm',
                    render: (r) => formatPercent(r.exitRate),
                    sortValue: (r) => r.exitRate,
                },
                {
                    key: 'avgScroll',
                    label: 'Gulir rata-rata',
                    align: 'right',
                    hideBelow: 'lg',
                    render: (r) => `${Math.round(r.avgScroll)}%`,
                    sortValue: (r) => r.avgScroll,
                },
            ]}
        />
    );
}

function InteractionsTable({ rows }: { rows: InteractionRow[] }) {
    const { apply } = useReportFilters();
    return (
        <DataTable<InteractionRow>
            rows={rows}
            rowKey={(row) => `${row.name}|${row.label}`}
            caption="Interaksi"
            onRowClick={(row) => apply({ goal: row.goal })}
            isRowClickable={(row) => Boolean(row.goal)}
            rowActionLabel={(row) => `Filter sesi dengan konversi ${goalLabel(row.goal)}`}
            defaultSort={{ key: 'clicks', dir: 'desc' }}
            empty="Belum ada klik tercatat pada periode ini"
            columns={[
                {
                    key: 'name',
                    label: 'Interaksi',
                    maxWidth: 'max-w-40 @sm:max-w-72 @xl:max-w-96',
                    render: (row) => (
                        <>
                            {/* Names wrap to two lines on phones instead of hiding the numbers; the conversion
                                marker leads the second line so truncation never eats it. */}
                            <span className="line-clamp-2 block font-medium whitespace-normal text-ink">
                                {eventLabel(row.name)}
                            </span>
                            <span className="block truncate text-xs text-neutral-500">
                                {row.goal ? `konversi · ${row.label || goalLabel(row.goal)}` : row.label || '—'}
                            </span>
                        </>
                    ),
                    title: (row) =>
                        [eventLabel(row.name), row.label, row.goal ? `konversi ${goalLabel(row.goal)}` : '']
                            .filter(Boolean)
                            .join(' — '),
                    sortValue: (row) => eventLabel(row.name),
                },
                {
                    key: 'clicks',
                    label: 'Klik',
                    align: 'right',
                    render: (r) => formatNumber(r.clicks),
                    sortValue: (r) => r.clicks,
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

function SectionsTable({ rows }: { rows: SectionRow[] }) {
    return (
        <DataTable<SectionRow>
            rows={rows}
            rowKey={(row) => row.section}
            caption="Bagian halaman yang dilihat"
            defaultSort={{ key: 'sessions', dir: 'desc' }}
            columns={[
                {
                    key: 'section',
                    label: 'Bagian',
                    render: (row) => <span className="font-medium text-ink">#{row.section}</span>,
                    title: (row) => `#${row.section}`,
                    sortValue: (r) => r.section,
                },
                {
                    key: 'views',
                    label: 'Tampilan',
                    align: 'right',
                    hideBelow: 'sm',
                    render: (r) => formatNumber(r.views),
                    sortValue: (r) => r.views,
                },
                {
                    key: 'sessions',
                    label: 'Sesi',
                    align: 'right',
                    render: (r) => formatNumber(r.sessions),
                    sortValue: (r) => r.sessions,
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

/** Entry/exit lists name pages the same way as the Halaman table: title first, path beside it. */
function pageItems(rows: DimensionRow[], pages: PageRow[], drill: boolean) {
    const titles = new Map(pages.map((page) => [page.path, page.title]));
    return dimensionItems(rows).map((item, i) => {
        const path = rows[i].value;
        const title = path ? titles.get(path) : undefined;
        if (!path) return { ...item, label: 'Tidak diketahui', text: 'Tidak diketahui', filter: undefined };
        return {
            ...item,
            // The path rides beside the title as its own non-shrinking part, so a long title truncates first.
            label: title || path,
            meta: title ? (
                <span className="max-w-[40%] shrink-0 truncate text-xs text-neutral-500">{path}</span>
            ) : undefined,
            text: title ? `${title} (${path})` : path,
            filter: drill ? path : undefined,
        };
    });
}

function FlowsTable({ rows }: { rows: FlowRow[] }) {
    return (
        <DataTable<FlowRow>
            rows={rows}
            rowKey={(row) => `${row.fromPath}→${row.toPath}`}
            caption="Alur navigasi"
            defaultSort={{ key: 'transitions', dir: 'desc' }}
            empty="Belum ada perpindahan antarhalaman pada periode ini"
            columns={[
                {
                    key: 'fromPath',
                    label: 'Dari',
                    render: (row) => row.fromPath,
                    sortValue: (r) => r.fromPath,
                },
                {
                    key: 'toPath',
                    label: 'Ke',
                    render: (row) => (
                        <span className="block max-w-40 truncate @sm:max-w-64" title={row.toPath}>
                            {row.toPath}
                        </span>
                    ),
                    sortValue: (r) => r.toPath,
                },
                {
                    key: 'transitions',
                    label: 'Perpindahan',
                    align: 'right',
                    render: (r) => formatNumber(r.transitions),
                    sortValue: (r) => r.transitions,
                },
            ]}
        />
    );
}

export default function Behavior({ pages, entryPages, exitPages, interactions, sections, flows }: BehaviorProps) {
    return (
        <>
            <PageHeader title="Perilaku" description="Apa yang dibuka, dilihat, dan diklik pengunjung" />
            <FilterBar />

            <Panel title="Halaman" description="Pilih baris untuk memfilter laporan">
                <DeferredBlock data="pages">{() => <PagesTable rows={pages!} />}</DeferredBlock>
            </Panel>

            <div className="grid gap-5 md:grid-cols-2">
                <Panel title="Halaman masuk" description="Pilih halaman untuk memfilter laporan">
                    <DeferredBlock data={['entryPages', 'pages']}>
                        {() => <BarList items={pageItems(entryPages!, pages!, true)} param="landing" />}
                    </DeferredBlock>
                </Panel>
                <Panel title="Halaman keluar" description="Halaman terakhir tiap sesi">
                    <DeferredBlock data={['exitPages', 'pages']}>
                        {() => <BarList items={pageItems(exitPages!, pages!, false)} />}
                    </DeferredBlock>
                </Panel>
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-5">
                <Panel className="xl:col-span-3" title="Interaksi" description="Pilih baris untuk memfilter laporan">
                    <DeferredBlock data="interactions">
                        {() => <InteractionsTable rows={interactions!} />}
                    </DeferredBlock>
                </Panel>
                <Panel className="xl:col-span-2" title="Bagian yang dilihat">
                    <DeferredBlock data="sections">{() => <SectionsTable rows={sections!} />}</DeferredBlock>
                </Panel>
            </div>

            <Panel
                title="Alur navigasi"
                description="Perpindahan dari satu halaman ke halaman berikutnya dalam sesi (50 teratas)"
            >
                <DeferredBlock data="flows">{() => <FlowsTable rows={flows!} />}</DeferredBlock>
            </Panel>
        </>
    );
}

Behavior.layout = layout;
