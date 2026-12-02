import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import DataTable from '@/components/analytics/DataTable';
import { visitorsListUrl } from '@/components/analytics/filters';
import { IconChevronLeft } from '@/components/analytics/icons';
import JourneyTimeline from '@/components/analytics/JourneyTimeline';
import { Badge, DeferredBlock, PageHeader, Panel, SkeletonRows } from '@/components/analytics/ui';
import {
    channelLabel,
    countryName,
    deviceLabel,
    formatDecimal,
    formatDuration,
    formatNumber,
    formatRelative,
    formatTimestamp,
    shortId,
} from '@/lib/analytics-format';
import type { AnalyticsSession, VisitorShowProps } from '@/types/analytics';

function Fact({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-neutral-500">{label}</dt>
            <dd className="mt-0.5 text-sm font-medium break-words text-ink">{children}</dd>
        </div>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-ink">{value}</p>
        </div>
    );
}

export default function VisitorShow({ visitor, stats, sessions, journey }: VisitorShowProps) {
    const location = [visitor.city, visitor.region, visitor.country ? countryName(visitor.country) : '']
        .filter(Boolean)
        .join(', ');

    return (
        <>
            <Link
                href={visitorsListUrl()}
                className="inline-flex w-fit items-center gap-1 text-sm font-medium text-neutral-600 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
            >
                <IconChevronLeft />
                Semua pengunjung
            </Link>
            <PageHeader
                title={`Pengunjung ${shortId(visitor.id)}`}
                description={
                    <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs break-all">{visitor.id}</span>
                        {visitor.isAnonymous && <Badge>Anonim · hanya satu hari</Badge>}
                    </span>
                }
            />

            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <Stat label="Total sesi" value={formatNumber(visitor.sessionsCount)} />
                <Stat label="Tampilan halaman" value={formatNumber(visitor.pageviewsCount)} />
                <Stat label="Konversi" value={formatNumber(visitor.conversionsCount)} />
                <Stat label="Rata-rata durasi sesi" value={formatDuration(stats.avgSessionDurationMs)} />
                <Stat label="Frekuensi" value={`${formatDecimal(stats.frequency)} sesi/minggu`} />
                <Stat label="Minggu aktif" value={formatNumber(stats.activeWeeks)} />
            </div>

            <Panel title="Profil">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 xl:grid-cols-4">
                    <Fact label="Pertama terlihat">{formatTimestamp(visitor.firstSeenAt)}</Fact>
                    <Fact label="Terakhir terlihat">
                        {formatTimestamp(visitor.lastSeenAt)}
                        <span className="block text-xs font-normal text-neutral-500">
                            {formatRelative(visitor.lastSeenAt)}
                        </span>
                    </Fact>
                    <Fact label="Waktu aktif total">{formatDuration(visitor.engagedMs)}</Fact>
                    <Fact label="Lokasi">{location || 'Tidak diketahui'}</Fact>
                    <Fact label="Perangkat">
                        {deviceLabel(visitor.device)} · {visitor.browser || '—'} · {visitor.os || '—'}
                    </Fact>
                    <Fact label="Kanal pertama">{channelLabel(visitor.firstChannel)}</Fact>
                    <Fact label="Sumber / medium pertama">
                        {visitor.firstSource || '(langsung)'} / {visitor.firstMedium || '(none)'}
                    </Fact>
                    <Fact label="Kampanye pertama">{visitor.firstCampaign || '—'}</Fact>
                    <Fact label="Perujuk pertama">{visitor.firstReferrerHost || '—'}</Fact>
                    <Fact label="Halaman masuk pertama">{visitor.firstLandingPath || '—'}</Fact>
                </dl>
            </Panel>

            <div className="grid gap-5 xl:grid-cols-5">
                <Panel
                    className="xl:col-span-3"
                    title="Perjalanan"
                    description="Sesi per tanggal beserta urutan kejadiannya (50 sesi terakhir)."
                >
                    <DeferredBlock data="journey" fallback={<SkeletonRows rows={8} />}>
                        {() => <JourneyTimeline journey={journey!} />}
                    </DeferredBlock>
                </Panel>
                <Panel className="xl:col-span-2" title="Sesi" description="Terbaru lebih dulu.">
                    <DeferredBlock data="sessions" fallback={<SkeletonRows rows={8} />}>
                        {() => (
                            <DataTable<AnalyticsSession>
                                rows={sessions!}
                                rowKey={(row) => row.id}
                                caption="Sesi pengunjung"
                                empty="Belum ada sesi"
                                columns={[
                                    {
                                        key: 'startedAt',
                                        label: 'Mulai',
                                        render: (row) => (
                                            <span className="flex items-center gap-1.5">
                                                {formatTimestamp(row.startedAt)}
                                                {row.converted && <Badge tone="brand">Konversi</Badge>}
                                            </span>
                                        ),
                                    },
                                    {
                                        key: 'durationMs',
                                        label: 'Durasi',
                                        align: 'right',
                                        render: (row) => formatDuration(row.durationMs),
                                    },
                                    {
                                        key: 'pageviews',
                                        label: 'Halaman',
                                        align: 'right',
                                        render: (row) => formatNumber(row.pageviews),
                                    },
                                    {
                                        key: 'channel',
                                        label: 'Sumber',
                                        render: (row) => (
                                            <span className="block max-w-[11rem] truncate">
                                                {channelLabel(row.channel)}
                                                {row.source && (
                                                    <span className="text-neutral-500"> · {row.source}</span>
                                                )}
                                            </span>
                                        ),
                                    },
                                    {
                                        key: 'entryPath',
                                        label: 'Masuk',
                                        render: (row) => (
                                            <span className="block max-w-[10rem] truncate">{row.entryPath}</span>
                                        ),
                                    },
                                ]}
                            />
                        )}
                    </DeferredBlock>
                </Panel>
            </div>
        </>
    );
}

VisitorShow.layout = layout;
