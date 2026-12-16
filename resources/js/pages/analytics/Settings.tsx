import { Link } from '@inertiajs/react';
import { type ReactNode, useEffect, useState } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { channelColor } from '@/components/analytics/palette';
import { Badge, PageHeader, Panel } from '@/components/analytics/ui';
import { eventLabel, formatNumber, goalLabel } from '@/lib/analytics-format';
import type { SettingsProps } from '@/types/analytics';

const IGNORE_KEY = 'ens_analytics_ignore';

const GEO_SOURCES: Record<SettingsProps['tracking']['geoSource'], { label: string; note: ReactNode }> = {
    maxmind: {
        label: 'Basis data GeoIP (MaxMind)',
        note: 'Negara, wilayah, dan kota dari alamat IP',
    },
    proxy: {
        label: 'Header lokasi dari proxy tepercaya',
        note: 'Wilayah dan kota hanya ada bila CDN atau proxy mengirimkannya',
    },
    timezone: {
        label: 'Perkiraan dari zona waktu browser',
        note: (
            <>
                Hanya negara. Isi <Code>ANALYTICS_GEOIP_DATABASE</Code> di server untuk wilayah dan kota.
            </>
        ),
    },
};

const linkClass =
    'rounded text-xs font-medium text-neutral-600 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none';

/**
 * The server describes funnel rules with raw keys ("Klik cta_click, whatsapp_click", "Konversi goal whatsapp").
 * Show them with the dashboard's labels; anything unrecognised stays as sent.
 */
function orList(items: string[]): string {
    if (items.length <= 1) return items.join('');
    return `${items.slice(0, -1).join(', ')} atau ${items[items.length - 1]}`;
}

function ruleText(rule: string): string {
    const clicked = /^Klik (.+)$/.exec(rule);
    if (clicked) {
        const names = clicked[1].split(',').map((name) => eventLabel(name.trim()));
        return orList(names.map((name, i) => (i === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1))));
    }
    const goal = /^Konversi goal (.+)$/.exec(rule);
    if (goal) return `Konversi ${goalLabel(goal[1].trim())}`;
    const sections = /^Melihat bagian (.+)$/.exec(rule);
    if (sections) {
        const names = sections[1].split(',').map((name) => `#${name.trim().replace(/^#/, '')}`);
        return `Melihat bagian ${orList(names)}`;
    }
    return rule;
}

function Code({ children }: { children: ReactNode }) {
    return <code className="rounded bg-neutral-100 px-1 py-px font-mono text-[0.92em] text-ink">{children}</code>;
}

function IgnoreToggle() {
    const [ignored, setIgnored] = useState<boolean | null>(null);

    useEffect(() => {
        try {
            setIgnored(window.localStorage.getItem(IGNORE_KEY) === '1');
        } catch {
            setIgnored(false);
        }
    }, []);

    const toggle = () => {
        const next = !ignored;
        try {
            if (next) window.localStorage.setItem(IGNORE_KEY, '1');
            else window.localStorage.removeItem(IGNORE_KEY);
            setIgnored(next);
        } catch {
            setIgnored(false);
        }
    };

    return (
        <div className="flex items-start justify-between gap-6">
            <div className="max-w-2xl">
                <p id="ignore-label" className="text-sm font-medium text-ink">
                    Jangan lacak browser ini
                </p>
                <p id="ignore-help" className="mt-1 text-sm text-pretty text-neutral-500">
                    Kunjungan Anda ke situs dari browser ini tidak dicatat, supaya lalu lintas internal tidak tercampur
                    dengan data pengunjung. Hanya berlaku di browser ini, jadi nyalakan juga di perangkat lain yang Anda
                    pakai.
                </p>
                <p className="mt-2 min-h-4 text-xs text-neutral-600" aria-live="polite">
                    {ignored === null
                        ? null
                        : ignored
                          ? 'Browser ini sedang tidak dilacak'
                          : 'Browser ini dilacak seperti pengunjung biasa'}
                </p>
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={!!ignored}
                aria-labelledby="ignore-label"
                aria-describedby="ignore-help"
                disabled={ignored === null}
                onClick={toggle}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50 ${
                    ignored ? 'bg-ink' : 'bg-neutral-300'
                }`}
            >
                <span
                    className={`inline-block size-5 rounded-full bg-white ring-1 ring-ink/8 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${ignored ? 'translate-x-5.5' : 'translate-x-0.5'}`}
                />
            </button>
        </div>
    );
}

function Row({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
    return (
        <div className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
            <dt className="text-sm text-neutral-600">{label}</dt>
            <dd className="min-w-0">
                <div className="text-sm font-medium break-words text-ink">{children}</div>
                {note && <p className="mt-0.5 text-xs text-pretty text-neutral-500">{note}</p>}
            </dd>
        </div>
    );
}

export default function Settings({ tracking, goals, funnel, channels }: SettingsProps) {
    const geo = GEO_SOURCES[tracking.geoSource];

    return (
        <>
            <PageHeader
                title="Pengaturan"
                description="Apa yang dicatat analitik, dan bagaimana kunjungan dikelompokkan"
            />

            <Panel title="Browser ini">
                <IgnoreToggle />
            </Panel>

            <Panel
                title="Pelacakan"
                description="Diatur di server lewat variabel lingkungan, jadi tidak bisa diubah dari dasbor"
            >
                <dl className="divide-y divide-neutral-100">
                    <Row
                        label="Mode tanpa cookie"
                        note={
                            tracking.cookieless
                                ? 'Pengunjung yang belum atau tidak menyetujui cookie tetap dihitung, secara anonim per hari'
                                : 'Hanya pengunjung yang menyetujui cookie yang dicatat'
                        }
                    >
                        {tracking.cookieless ? <Badge tone="green">Aktif</Badge> : <Badge>Nonaktif</Badge>}
                    </Row>
                    <Row label="Zona waktu laporan" note="Batas hari dan jam di semua laporan">
                        {tracking.timezone}
                    </Row>
                    <Row
                        label="Batas waktu sesi"
                        note="Jeda tanpa aktivitas sebelum kunjungan berikutnya dihitung sebagai sesi baru"
                    >
                        {formatNumber(tracking.sessionTimeoutMinutes)} menit
                    </Row>
                    <Row
                        label="Masa simpan data mentah"
                        note="Sesi dan peristiwa yang lebih lama dihapus, ringkasan harian tetap disimpan"
                    >
                        {formatNumber(tracking.retentionDays)} hari
                    </Row>
                    <Row label="Sumber lokasi" note={geo.note}>
                        {geo.label}
                    </Row>
                    <Row
                        label="Domain situs sendiri"
                        note="Hanya kunjungan dari domain ini yang dicatat, dan perujuk dari domain ini tidak dihitung sebagai referral"
                    >
                        {tracking.ownHosts.length === 0 ? (
                            <span className="text-neutral-400">—</span>
                        ) : (
                            <span className="flex flex-wrap gap-1.5 font-normal">
                                {tracking.ownHosts.map((host) => (
                                    <Code key={host}>{host}</Code>
                                ))}
                            </span>
                        )}
                    </Row>
                </dl>
            </Panel>

            <div className="grid gap-6 lg:grid-cols-2">
                <Panel
                    title="Sasaran"
                    description="Klik yang dihitung sebagai konversi"
                    actions={
                        <Link href="/analytics/conversions" className={linkClass}>
                            Lihat konversi
                        </Link>
                    }
                >
                    <ul className="divide-y divide-neutral-100">
                        {goals.map((goal) => (
                            <li key={goal.key} className="py-3 first:pt-0 last:pb-0">
                                <p className="flex items-center gap-2 text-sm font-medium text-ink">
                                    {goal.label}
                                    {goal.primary && <Badge tone="brand">Utama</Badge>}
                                </p>
                                <p className="mt-0.5 text-xs text-neutral-500">
                                    Peristiwa <Code>{goal.event}</Code>
                                </p>
                            </li>
                        ))}
                    </ul>
                </Panel>

                <Panel
                    title="Langkah corong"
                    description="Sesi dihitung di sebuah langkah hanya bila sudah melewati langkah sebelumnya"
                >
                    <ol className="divide-y divide-neutral-100">
                        {funnel.map((step, index) => (
                            <li key={step.key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                                <span
                                    aria-hidden="true"
                                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-medium text-neutral-600 tabular-nums"
                                >
                                    {index + 1}
                                </span>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-ink">{step.label}</p>
                                    <p className="mt-0.5 text-xs text-neutral-500">{ruleText(step.rule)}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </Panel>
            </div>

            <Panel
                title="Kanal"
                description="Setiap kunjungan masuk ke satu kanal. ID klik iklan dan tag UTM diperiksa lebih dulu, baru situs perujuknya."
                actions={
                    <Link href="/analytics/acquisition" className={linkClass}>
                        Lihat akuisisi
                    </Link>
                }
                bodyClassName="mt-4 overflow-x-auto"
            >
                <table className="w-full border-separate border-spacing-0 text-left text-sm">
                    <caption className="sr-only">Kanal dan aturan pengelompokannya</caption>
                    <thead>
                        <tr className="[&>th]:border-y [&>th]:border-ink/8 [&>th]:bg-neutral-50 [&>th]:py-2.5 [&>th]:text-xs [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-neutral-500">
                            <th scope="col" className="pr-3 pl-4 sm:pl-5">
                                Kanal
                            </th>
                            <th scope="col" className="hidden pr-4 pl-3 sm:table-cell sm:pr-5">
                                Dikenali dari
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {channels.map((channel) => (
                            <tr
                                key={channel.key}
                                className="align-top [&>td]:border-b [&>td]:border-neutral-100 [&>td]:py-3 [&:last-child>td]:border-b-0"
                            >
                                <td className="pr-4 pl-4 sm:pr-3 sm:pl-5 sm:whitespace-nowrap">
                                    <span className="flex items-center gap-2 font-medium text-ink">
                                        <span
                                            aria-hidden="true"
                                            className="size-2 shrink-0 rounded-full"
                                            style={{ background: channelColor(channel.key) }}
                                        />
                                        {channel.label}
                                    </span>
                                    <p className="mt-0.5 pl-4 text-xs text-pretty text-neutral-500 sm:hidden">
                                        {channel.rule}
                                    </p>
                                </td>
                                <td className="hidden pr-4 pl-3 text-pretty text-neutral-600 sm:table-cell sm:pr-5">
                                    {channel.rule}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>
        </>
    );
}

Settings.layout = layout;
