import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import DataTable from '@/components/analytics/DataTable';
import { visitorsListUrl } from '@/components/analytics/filters';
import { IconChevronLeft } from '@/components/analytics/icons';
import JourneyTimeline from '@/components/analytics/JourneyTimeline';
import { DeferredBlock, PageHeader, Panel, SkeletonRows } from '@/components/analytics/ui';
import {
    channelLabel,
    countryName,
    deviceLabel,
    formatDecimal,
    formatDuration,
    formatNumber,
    formatRelative,
    formatTimestamp,
    ipRegion,
    shortId,
    sourceLabel,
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

function Stat({
    label,
    value,
    hint,
    span,
}: {
    label: string;
    value: string;
    hint?: string;
    /** Column span on phones, where counts share one row of three and the two times share the next. */
    span: 'third' | 'half';
}) {
    return (
        <div className={`min-w-0 bg-white px-4 py-3 ${span === 'third' ? 'col-span-2' : 'col-span-3'} sm:col-span-1`}>
            <dt className="text-xs text-neutral-500">{label}</dt>
            <dd className="mt-0.5 text-lg font-medium text-ink tabular-nums">{value}</dd>
            {hint && <dd className="text-xs text-neutral-500">{hint}</dd>}
        </div>
    );
}

export default function VisitorShow({ visitor, stats, sessions, journey }: VisitorShowProps) {
    const region = ipRegion(visitor.region);
    const location = [visitor.city, region, visitor.country ? countryName(visitor.country) : '']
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
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono text-xs break-all">{visitor.id}</span>
                        {visitor.isAnonymous && <span>Pengunjung anonim, dihitung per hari</span>}
                    </span>
                }
            />

            <dl className="grid grid-cols-6 gap-px overflow-hidden rounded-xl border border-ink/8 bg-ink/8 sm:grid-cols-5">
                <Stat span="third" label="Sesi" value={formatNumber(visitor.sessionsCount)} />
                <Stat span="third" label="Tampilan" value={formatNumber(visitor.pageviewsCount)} />
                <Stat span="third" label="Konversi" value={formatNumber(visitor.conversionsCount)} />
                <Stat
                    span="half"
                    label="Waktu aktif total"
                    value={formatDuration(visitor.engagedMs)}
                    hint="Saat halaman terbuka dan dipakai"
                />
                <Stat
                    span="half"
                    label="Durasi rata-rata sesi"
                    value={formatDuration(stats.avgSessionDurationMs)}
                    hint="Dari awal sampai akhir sesi"
                />
            </dl>

            <Panel title="Profil">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 xl:grid-cols-4">
                    <Fact label="Pertama terlihat">{formatTimestamp(visitor.firstSeenAt)}</Fact>
                    <Fact label="Terakhir terlihat">
                        {formatTimestamp(visitor.lastSeenAt)}
                        <span className="block text-xs font-normal text-neutral-500">
                            {formatRelative(visitor.lastSeenAt)}
                        </span>
                    </Fact>
                    <Fact label="Minggu aktif">{formatNumber(stats.activeWeeks)}</Fact>
                    {stats.activeWeeks >= 2 && (
                        <Fact label="Frekuensi">{formatDecimal(stats.frequency)} sesi per minggu</Fact>
                    )}
                    <Fact label="Lokasi">{location || 'Tidak diketahui'}</Fact>
                    <Fact label="Perangkat">
                        {deviceLabel(visitor.device)} · {visitor.browser || '—'} · {visitor.os || '—'}
                    </Fact>
                    <Fact label="Kanal pertama">{channelLabel(visitor.firstChannel)}</Fact>
                    <Fact label="Sumber / medium pertama">
                        {sourceLabel(visitor.firstSource)} / {sourceLabel(visitor.firstMedium)}
                    </Fact>
                    <Fact label="Kampanye pertama">{visitor.firstCampaign || '—'}</Fact>
                    <Fact label="Perujuk pertama">{visitor.firstReferrerHost || '—'}</Fact>
                    <Fact label="Halaman masuk pertama">{visitor.firstLandingPath || '—'}</Fact>
                </dl>
            </Panel>

            <Panel title="Sesi" description="Terbaru lebih dulu">
                <DeferredBlock data="sessions" fallback={<SkeletonRows rows={4} />}>
                    {() => (
                        <DataTable<AnalyticsSession>
                            rows={sessions!}
                            rowKey={(row) => row.id}
                            caption="Sesi pengunjung"
                            empty="Belum ada sesi"
                            maxHeight="max-h-80"
                            columns={[
                                {
                                    key: 'startedAt',
                                    label: 'Mulai',
                                    render: (row) => (
                                        <span className="tabular-nums">{formatTimestamp(row.startedAt)}</span>
                                    ),
                                },
                                {
                                    key: 'durationMs',
                                    label: 'Durasi',
                                    align: 'right',
                                    hideBelow: 'sm',
                                    render: (row) => formatDuration(row.durationMs),
                                },
                                {
                                    key: 'pageviews',
                                    label: 'Tampilan',
                                    align: 'right',
                                    render: (row) => formatNumber(row.pageviews),
                                },
                                {
                                    key: 'conversions',
                                    label: 'Konversi',
                                    align: 'right',
                                    render: (row) =>
                                        row.conversions > 0 ? (
                                            <span className="font-medium text-ink">
                                                {formatNumber(row.conversions)}
                                            </span>
                                        ) : (
                                            '0'
                                        ),
                                },
                                {
                                    key: 'channel',
                                    label: 'Sumber',
                                    hideBelow: 'sm',
                                    render: (row) => {
                                        const source =
                                            row.channel === 'direct' || !row.source ? '' : sourceLabel(row.source);
                                        return (
                                            <span className="block max-w-56 truncate">
                                                {channelLabel(row.channel)}
                                                {source && <span className="text-neutral-500"> · {source}</span>}
                                            </span>
                                        );
                                    },
                                },
                                {
                                    key: 'entryPath',
                                    label: 'Halaman masuk',
                                    hideBelow: 'md',
                                    render: (row) => (
                                        <span className="block max-w-56 truncate" title={row.entryPath}>
                                            {row.entryPath}
                                        </span>
                                    ),
                                },
                            ]}
                        />
                    )}
                </DeferredBlock>
            </Panel>

            <Panel
                title="Perjalanan"
                description="Sesi terbaru di atas, kejadian dalam sesi berurutan dari awal (50 sesi terakhir)"
            >
                <DeferredBlock data="journey" fallback={<SkeletonRows rows={8} />}>
                    {() => <JourneyTimeline journey={journey!} />}
                </DeferredBlock>
            </Panel>
        </>
    );
}

VisitorShow.layout = layout;
