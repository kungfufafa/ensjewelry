import { Link, usePoll } from '@inertiajs/react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { MinuteBars } from '@/components/analytics/charts';
import DataTable from '@/components/analytics/DataTable';
import { Badge, EmptyState, PageHeader, Panel } from '@/components/analytics/ui';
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
        <span className="inline-flex items-center gap-2 text-xs text-neutral-600 tabular-nums">
            <span aria-hidden="true" className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-40 [animation-duration:2s] motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-brand" />
            </span>
            Diperbarui {formatTime(generatedAt, true)}
        </span>
    );
}

function EventFeed({ events }: { events: LiveEvent[] }) {
    if (events.length === 0) return <EmptyState>Belum ada aktivitas hari ini</EmptyState>;
    return (
        <div
            role="region"
            aria-label="Aktivitas terbaru, dapat digulir"
            tabIndex={0}
            className="max-h-[520px] overflow-y-auto overscroll-contain rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
            <ol className="flex flex-col divide-y divide-neutral-100" aria-live="off">
                {events.map((event) => (
                    // From md the visitor, device and location move to a right-hand column instead of a third line.
                    <li
                        key={event.id}
                        className={`grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 px-1 py-2.5 md:grid-cols-[4rem_minmax(0,1fr)_auto] ${event.goal ? 'bg-orange-50/50' : ''}`}
                    >
                        <time
                            dateTime={event.occurredAt}
                            className="row-span-2 pt-0.5 text-xs text-neutral-500 tabular-nums md:row-span-1"
                        >
                            {formatTime(event.occurredAt, true)}
                        </time>
                        <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-1.5 text-sm">
                                <span className="font-medium text-ink">{eventLabel(event.name)}</span>
                                {event.goal && <Badge tone="brand">Konversi · {goalLabel(event.goal)}</Badge>}
                            </p>
                            <p className="truncate text-xs text-neutral-600">
                                {event.label || (event.section ? `#${event.section}` : event.path)}
                            </p>
                        </div>
                        <p className="col-start-2 text-xs text-neutral-500 md:col-start-3 md:pt-0.5 md:text-right">
                            <Link
                                href={`/analytics/visitors/${event.visitorId}`}
                                className="font-mono hover:text-ink hover:underline"
                            >
                                {shortId(event.visitorId)}
                            </Link>
                            {event.visitorId.startsWith('a_') && ' anonim'}
                            {' · '}
                            {deviceLabel(event.device)} · {location(event)}
                        </p>
                    </li>
                ))}
            </ol>
        </div>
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

            <div className="grid gap-5 lg:grid-cols-3">
                <Panel title="Pengunjung aktif" description="5 menit terakhir">
                    <p className="text-5xl font-medium tracking-tight text-ink tabular-nums" aria-live="polite">
                        {formatNumber(realtime.activeVisitors)}
                    </p>
                    <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-ink/8 pt-4 text-sm">
                        {[
                            { label: 'Pengunjung hari ini', value: realtime.today.visitors },
                            { label: 'Sesi hari ini', value: realtime.today.sessions },
                            { label: 'Tampilan halaman hari ini', value: realtime.today.pageviews },
                            { label: 'Konversi hari ini', value: realtime.today.conversions },
                        ].map((item) => (
                            <div key={item.label}>
                                <dt className="text-xs text-neutral-500">{item.label}</dt>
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
            <div className="flex flex-col gap-5">
                <Panel title="Sesi aktif" description="Halaman terakhir yang dibuka tiap sesi aktif">
                    <DataTable<ActiveSession>
                        rows={realtime.activeSessions}
                        rowKey={(row) => row.id}
                        caption="Sesi aktif"
                        empty="Tidak ada pengunjung aktif saat ini"
                        columns={[
                            {
                                key: 'currentPath',
                                label: 'Halaman saat ini',
                                render: (row) => row.currentPath,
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
                                            <span className="text-neutral-500"> anonim</span>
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
                <Panel title="Aktivitas terbaru" description="50 kejadian terakhir hari ini">
                    <EventFeed events={realtime.events} />
                </Panel>
            </div>
        </>
    );
}

Realtime.layout = layout;
