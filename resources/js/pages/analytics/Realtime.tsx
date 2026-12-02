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
} from '@/lib/analytics-format';
import type { ActiveSession, LiveEvent, RealtimeProps } from '@/types/analytics';

function location(row: { city: string; country: string }): string {
    if (row.city) return row.city;
    return row.country ? countryName(row.country) : 'Tidak diketahui';
}

function LiveIndicator({ generatedAt }: { generatedAt: string }) {
    return (
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
            </span>
            Langsung · diperbarui {formatTime(generatedAt, true)}
        </span>
    );
}

function EventFeed({ events }: { events: LiveEvent[] }) {
    if (events.length === 0) return <EmptyState>Belum ada aktivitas hari ini.</EmptyState>;
    return (
        <ol className="flex max-h-[520px] flex-col divide-y divide-neutral-100 overflow-y-auto" aria-live="off">
            {events.map((event) => (
                <li key={event.id} className={`flex gap-3 px-1 py-2.5 ${event.goal ? 'bg-orange-50/60' : ''}`}>
                    <time
                        dateTime={event.occurredAt}
                        className="w-16 shrink-0 pt-0.5 text-xs text-neutral-500 tabular-nums"
                    >
                        {formatTime(event.occurredAt, true)}
                    </time>
                    <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm">
                            <span className="font-medium text-ink">{eventLabel(event.name)}</span>
                            {event.goal && <Badge tone="brand">Konversi · {goalLabel(event.goal)}</Badge>}
                        </p>
                        <p className="truncate text-xs text-neutral-600">
                            {event.label || (event.section ? `#${event.section}` : event.path)}
                        </p>
                        <p className="text-xs text-neutral-500">
                            <Link
                                href={`/analytics/visitors/${event.visitorId}`}
                                className="font-mono hover:text-ink hover:underline"
                            >
                                {shortId(event.visitorId)}
                            </Link>
                            {' · '}
                            {deviceLabel(event.device)} · {location(event)}
                        </p>
                    </div>
                </li>
            ))}
        </ol>
    );
}

export default function Realtime({ realtime }: RealtimeProps) {
    usePoll(10_000, { only: ['realtime'] }, { keepAlive: false, mode: 'rest' });

    const totalMinutes = realtime.minutes.reduce((sum, minute) => sum + minute.pageviews, 0);

    return (
        <>
            <PageHeader
                title="Real-time"
                description="Aktivitas pengunjung saat ini. Diperbarui otomatis setiap 10 detik."
                actions={<LiveIndicator generatedAt={realtime.generatedAt} />}
            />

            <div className="grid gap-5 lg:grid-cols-3">
                <Panel title="Pengunjung aktif" description="5 menit terakhir">
                    <p className="text-5xl font-semibold tracking-tight text-ink" aria-live="polite">
                        {formatNumber(realtime.activeVisitors)}
                    </p>
                    <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                        {[
                            { label: 'Pengunjung hari ini', value: realtime.today.visitors },
                            { label: 'Sesi hari ini', value: realtime.today.sessions },
                            { label: 'Tampilan halaman hari ini', value: realtime.today.pageviews },
                            { label: 'Konversi hari ini', value: realtime.today.conversions },
                        ].map((item) => (
                            <div key={item.label} className="rounded-lg bg-neutral-50 p-3">
                                <dt className="text-xs text-neutral-500">{item.label}</dt>
                                <dd className="mt-1 text-lg font-semibold text-ink tabular-nums">
                                    {formatNumber(item.value)}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Panel>
                <Panel
                    className="lg:col-span-2"
                    title="Tampilan halaman per menit"
                    description={`30 menit terakhir · total ${formatNumber(totalMinutes)}`}
                >
                    <p className="sr-only">{formatNumber(totalMinutes)} tampilan halaman dalam 30 menit terakhir.</p>
                    <MinuteBars minutes={realtime.minutes} />
                </Panel>
            </div>

            <div className="grid gap-5 2xl:grid-cols-5">
                <Panel
                    className="2xl:col-span-3"
                    title="Sesi aktif"
                    description="Halaman terakhir yang dibuka tiap sesi aktif."
                >
                    <DataTable<ActiveSession>
                        rows={realtime.activeSessions}
                        rowKey={(row) => row.id}
                        caption="Sesi aktif"
                        empty="Tidak ada pengunjung aktif saat ini."
                        columns={[
                            {
                                key: 'currentPath',
                                label: 'Halaman saat ini',
                                render: (row) => (
                                    <span className="block max-w-[14rem] truncate">{row.currentPath}</span>
                                ),
                            },
                            {
                                key: 'visitor',
                                label: 'Pengunjung',
                                render: (row) => (
                                    <Link
                                        href={`/analytics/visitors/${row.visitorId}`}
                                        className="font-mono text-xs hover:underline"
                                    >
                                        {shortId(row.visitorId)}
                                    </Link>
                                ),
                            },
                            {
                                key: 'device',
                                label: 'Perangkat',
                                render: (row) => `${deviceLabel(row.device)} · ${row.browser || '—'}`,
                            },
                            { key: 'location', label: 'Lokasi', render: (row) => location(row) },
                            {
                                key: 'source',
                                label: 'Sumber',
                                render: (row) =>
                                    row.source
                                        ? `${channelLabel(row.channel)} · ${row.source}`
                                        : channelLabel(row.channel),
                            },
                            {
                                key: 'pageviews',
                                label: 'Tampilan',
                                align: 'right',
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
                    className="2xl:col-span-2"
                    title="Aktivitas terbaru"
                    description="50 kejadian terakhir hari ini."
                >
                    <EventFeed events={realtime.events} />
                </Panel>
            </div>
        </>
    );
}

Realtime.layout = layout;
