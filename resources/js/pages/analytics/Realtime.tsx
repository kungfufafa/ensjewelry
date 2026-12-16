import { Link, usePoll } from '@inertiajs/react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { MinuteBars } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import { IconClick, IconEye, IconPage, IconStar } from '@/components/analytics/icons';
import { Badge, PageHeader, Panel } from '@/components/analytics/ui';
import {
    channelLabel,
    countryName,
    deviceLabel,
    eventLabel,
    formatNumber,
    formatRelative,
    formatTime,
    goalLabel,
    shortId,
    sourceLabel,
} from '@/lib/analytics-format';
import type { ActiveSession, LiveEvent, RealtimeProps } from '@/types/analytics';

function location(row: { city: string; country: string }): string {
    if (row.city) return row.city;
    return row.country ? countryName(row.country) : 'Tidak diketahui';
}

function LiveIndicator({ generatedAt }: { generatedAt: string }) {
    return (
        <span className="inline-flex items-center gap-2 text-xs text-ink-secondary tabular-nums">
            <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
            Diperbarui {formatTime(generatedAt, true)}
        </span>
    );
}

function EventFeed({ events }: { events: LiveEvent[] }) {
    return (
        <DataTable<LiveEvent>
            rows={events}
            rowKey={(row) => String(row.id)}
            caption="Aktivitas terbaru"
            empty="Belum ada aktivitas hari ini"
            maxHeight="max-h-[520px]"
            isRowHighlighted={(row) => Boolean(row.goal)}
            rowHref={(row) => `/analytics/visitors/${row.visitorId}`}
            rowActionLabel={(row) =>
                `Buka detail pengunjung ${shortId(row.visitorId)}${row.visitorId.startsWith('a_') ? ' (anonim)' : ''}`
            }
            columns={[
                {
                    key: 'occurredAt',
                    label: 'Waktu',
                    render: (row) => (
                        <time dateTime={row.occurredAt} className="font-mono text-xs text-ink-muted tabular-nums">
                            {formatTime(row.occurredAt, true)}
                        </time>
                    ),
                },
                {
                    key: 'name',
                    label: 'Kejadian',
                    render: (row) => {
                        const Icon = row.goal
                            ? IconStar
                            : row.kind === 'pageview'
                              ? IconPage
                              : row.kind === 'section'
                                ? IconEye
                                : IconClick;
                        return (
                            <span className="flex items-center gap-2">
                                <Icon className={`size-4 shrink-0 ${row.goal ? 'text-brand' : 'text-ink-muted'}`} />
                                <span className="font-medium text-ink">{eventLabel(row.name)}</span>
                                {row.goal && <Badge tone="brand">Konversi · {goalLabel(row.goal)}</Badge>}
                            </span>
                        );
                    },
                },
                {
                    key: 'detail',
                    label: 'Halaman / detail',
                    render: (row) => {
                        const detail = row.label || (row.section ? `#${row.section}` : row.path);
                        return (
                            <span
                                title={detail}
                                className={`block max-w-56 truncate text-xs text-ink-secondary @xl:max-w-80 ${
                                    detail.startsWith('/') ? 'font-mono' : ''
                                }`}
                            >
                                {detail}
                            </span>
                        );
                    },
                },
                {
                    key: 'visitor',
                    label: 'Pengunjung',
                    render: (row) => (
                        <>
                            <span className="font-mono text-xs font-medium text-ink group-hover:underline">
                                {shortId(row.visitorId)}
                            </span>
                            {row.visitorId.startsWith('a_') && <span className="text-xs text-ink-muted"> anonim</span>}
                        </>
                    ),
                },
                {
                    key: 'device',
                    label: 'Perangkat',
                    hideBelow: 'md',
                    render: (row) => <span className="text-ink-secondary">{deviceLabel(row.device)}</span>,
                },
                {
                    key: 'location',
                    label: 'Lokasi',
                    align: 'right',
                    hideBelow: 'lg',
                    render: (row) => <span className="text-ink-secondary">{location(row)}</span>,
                },
            ]}
        />
    );
}

export default function Realtime({ realtime }: RealtimeProps) {
    usePoll(10_000, { only: ['realtime'] }, { keepAlive: false, mode: 'rest' });

    const totalMinutes = realtime.minutes.reduce((sum, minute) => sum + minute.pageviews, 0);

    return (
        <>
            <PageHeader
                title="Saat ini"
                description="Aktivitas pengunjung di situs, dimuat ulang tiap 10 detik"
                actions={<LiveIndicator generatedAt={realtime.generatedAt} />}
            />

            <div className="grid gap-6 lg:grid-cols-3">
                <Panel title="Pengunjung aktif" description="5 menit terakhir">
                    <p className="text-5xl font-medium tracking-[-0.02em] text-ink tabular-nums" aria-live="polite">
                        {formatNumber(realtime.activeVisitors)}
                    </p>
                    <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                        {[
                            { label: 'Pengunjung hari ini', value: realtime.today.visitors },
                            { label: 'Sesi hari ini', value: realtime.today.sessions },
                            { label: 'Tampilan halaman hari ini', value: realtime.today.pageviews },
                            { label: 'Konversi hari ini', value: realtime.today.conversions },
                        ].map((item) => (
                            <div key={item.label} className="rounded-lg border border-ink/[0.08] bg-canvas p-3">
                                <dt className="text-xs text-ink-muted">{item.label}</dt>
                                <dd className="mt-1 text-lg font-medium text-ink tabular-nums">
                                    {formatNumber(item.value)}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Panel>
                <Panel
                    className="flex flex-col lg:col-span-2"
                    bodyClassName="flex flex-1 flex-col p-4 sm:p-5"
                    title="Tampilan halaman per menit"
                    description={`30 menit terakhir · total ${formatNumber(totalMinutes)}`}
                >
                    <p className="sr-only">{formatNumber(totalMinutes)} tampilan halaman dalam 30 menit terakhir.</p>
                    {/* The chart fills the card, which matches the height of the card beside it. */}
                    <div className="relative min-h-40 flex-1 [&>div]:absolute [&>div]:inset-0 [&>div]:h-auto">
                        <MinuteBars minutes={realtime.minutes} />
                    </div>
                </Panel>
            </div>

            {/* Both span the full width: the session table needs its columns, the feed uses a right-hand meta column. */}
            <div className="flex flex-col gap-6">
                <Panel
                    title="Sesi aktif"
                    count={realtime.activeSessions.length}
                    description="Halaman terakhir yang dibuka tiap sesi aktif"
                >
                    <DataTable<ActiveSession>
                        rows={realtime.activeSessions}
                        rowKey={(row) => row.id}
                        caption="Sesi aktif"
                        empty="Tidak ada pengunjung aktif saat ini"
                        columns={[
                            {
                                key: 'currentPath',
                                label: 'Halaman saat ini',
                                render: (row) => <span className="font-mono text-xs text-ink">{row.currentPath}</span>,
                            },
                            {
                                key: 'visitor',
                                label: 'Pengunjung',
                                render: (row) => (
                                    <Link
                                        href={`/analytics/visitors/${row.visitorId}`}
                                        className="text-xs hover:underline"
                                    >
                                        <span className="font-mono">{shortId(row.visitorId)}</span>
                                        {row.visitorId.startsWith('a_') && (
                                            <span className="text-ink-muted"> anonim</span>
                                        )}
                                    </Link>
                                ),
                            },
                            {
                                key: 'device',
                                label: 'Perangkat',
                                render: (row) => deviceLabel(row.device),
                            },
                            {
                                key: 'browser',
                                label: 'Browser',
                                hideBelow: 'lg',
                                render: (row) => row.browser || '—',
                            },
                            { key: 'location', label: 'Lokasi', render: (row) => location(row) },
                            {
                                key: 'source',
                                label: 'Sumber',
                                render: (row) => {
                                    const channel = channelLabel(row.channel);
                                    const source = row.source ? sourceLabel(row.source) : '';
                                    // "(direct)" would only repeat the channel ("Langsung · langsung").
                                    return source && source.toLowerCase() !== channel.toLowerCase()
                                        ? `${channel} · ${source}`
                                        : channel;
                                },
                            },
                            {
                                key: 'pageviews',
                                label: 'Tampilan',
                                align: 'right',
                                hideBelow: 'md',
                                render: (row) => formatNumber(row.pageviews),
                            },
                            {
                                key: 'lastActivityAt',
                                label: 'Aktivitas terakhir',
                                align: 'right',
                                render: (row) => formatRelative(row.lastActivityAt, Date.parse(realtime.generatedAt)),
                            },
                        ]}
                    />
                </Panel>
                <Panel
                    title="Aktivitas terbaru"
                    count={realtime.events.length}
                    description="50 kejadian terakhir hari ini"
                >
                    <EventFeed events={realtime.events} />
                </Panel>
            </div>
        </>
    );
}

Realtime.layout = layout;
