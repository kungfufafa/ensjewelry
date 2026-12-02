import { layout } from '@/components/analytics/AnalyticsLayout';
import { BarList, ShareCell, dimensionItems } from '@/components/analytics/Breakdown';
import DataTable from '@/components/analytics/DataTable';
import FilterBar from '@/components/analytics/FilterBar';
import { useReportFilters } from '@/components/analytics/filters';
import { Badge, DeferredBlock, PageHeader, Panel } from '@/components/analytics/ui';
import { eventLabel, formatDuration, formatNumber, formatPercent, goalLabel } from '@/lib/analytics-format';
import type { BehaviorProps, FlowRow, InteractionRow, PageRow, SectionRow } from '@/types/analytics';

function PagesTable({ rows }: { rows: PageRow[] }) {
    const { apply } = useReportFilters();
    return (
        <DataTable<PageRow>
            rows={rows}
            rowKey={(row) => row.path}
            caption="Halaman"
            onRowClick={(row) => apply({ landing: row.path })}
            rowActionLabel={(row) => `Filter sesi yang masuk lewat ${row.path}`}
            defaultSort={{ key: 'views', dir: 'desc' }}
            columns={[
                {
                    key: 'path',
                    label: 'Halaman',
                    render: (row) => (
                        <span className="block max-w-[22rem]">
                            <span className="block truncate font-medium text-ink">{row.title || row.path}</span>
                            {row.title && <span className="block truncate text-xs text-neutral-500">{row.path}</span>}
                        </span>
                    ),
                    sortValue: (row) => row.path,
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
                    label: 'Pengunjung unik',
                    align: 'right',
                    render: (r) => formatNumber(r.uniqueVisitors),
                    sortValue: (r) => r.uniqueVisitors,
                },
                {
                    key: 'avgEngagedMs',
                    label: 'Waktu aktif rata-rata',
                    align: 'right',
                    render: (r) => formatDuration(r.avgEngagedMs),
                    sortValue: (r) => r.avgEngagedMs,
                },
                {
                    key: 'entries',
                    label: 'Masuk',
                    align: 'right',
                    render: (r) => formatNumber(r.entries),
                    sortValue: (r) => r.entries,
                },
                {
                    key: 'exits',
                    label: 'Keluar',
                    align: 'right',
                    render: (r) => formatNumber(r.exits),
                    sortValue: (r) => r.exits,
                },
                {
                    key: 'exitRate',
                    label: 'Tingkat keluar',
                    align: 'right',
                    render: (r) => formatPercent(r.exitRate),
                    sortValue: (r) => r.exitRate,
                },
                {
                    key: 'avgScroll',
                    label: 'Gulir rata-rata',
                    align: 'right',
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
                    render: (row) => (
                        <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-ink">{eventLabel(row.name)}</span>
                            {row.goal && <Badge tone="brand">Konversi</Badge>}
                        </span>
                    ),
                    sortValue: (row) => row.name,
                },
                {
                    key: 'label',
                    label: 'Label',
                    render: (row) => <span className="block max-w-[18rem] truncate">{row.label || '—'}</span>,
                    sortValue: (row) => row.label,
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
                    sortValue: (r) => r.section,
                },
                {
                    key: 'views',
                    label: 'Dilihat',
                    align: 'right',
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
                    label: 'Dari semua sesi',
                    align: 'right',
                    render: (r) => <ShareCell share={r.share} />,
                    sortValue: (r) => r.share,
                },
            ]}
        />
    );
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
                    render: (row) => <span className="block max-w-[16rem] truncate">{row.fromPath}</span>,
                    sortValue: (r) => r.fromPath,
                },
                {
                    key: 'toPath',
                    label: 'Ke',
                    render: (row) => <span className="block max-w-[16rem] truncate">{row.toPath}</span>,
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
            <PageHeader
                title="Perilaku"
                description="Halaman yang dibuka, bagian yang dilihat, dan tombol yang diklik."
            />
            <FilterBar />

            <Panel title="Halaman" description="Klik baris untuk memfilter sesi yang masuk lewat halaman itu.">
                <DeferredBlock data="pages">{() => <PagesTable rows={pages!} />}</DeferredBlock>
            </Panel>

            <div className="grid gap-5 lg:grid-cols-2">
                <Panel title="Halaman masuk" description="Sesi per halaman pertama.">
                    <DeferredBlock data="entryPages">
                        {() => (
                            <BarList
                                items={dimensionItems(entryPages!, (row) => row.value || '(tidak diketahui)')}
                                param="landing"
                            />
                        )}
                    </DeferredBlock>
                </Panel>
                <Panel title="Halaman keluar" description="Sesi per halaman terakhir.">
                    <DeferredBlock data="exitPages">
                        {() => (
                            <BarList
                                items={dimensionItems(exitPages!, (row) => row.value || '(tidak diketahui)').map(
                                    (item) => ({ ...item, filter: undefined }),
                                )}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>

            <div className="grid gap-5 xl:grid-cols-5">
                <Panel
                    className="xl:col-span-3"
                    title="Interaksi"
                    description="Klik per nama dan label. Baris konversi bisa diklik untuk memfilter."
                >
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
                description="Perpindahan dari satu halaman ke halaman berikutnya dalam sesi (50 teratas)."
            >
                <DeferredBlock data="flows">{() => <FlowsTable rows={flows!} />}</DeferredBlock>
            </Panel>
        </>
    );
}

Behavior.layout = layout;
