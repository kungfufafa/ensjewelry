import { useEffect, useState } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { channelColor } from '@/components/analytics/palette';
import { Badge, PageHeader, Panel } from '@/components/analytics/ui';
import { eventLabel, formatNumber, goalLabel } from '@/lib/analytics-format';
import type { SettingsProps } from '@/types/analytics';

const IGNORE_KEY = 'ens_analytics_ignore';

const GEO_SOURCES: Record<SettingsProps['tracking']['geoSource'], string> = {
    maxmind: 'Basis data GeoIP (MaxMind)',
    proxy: 'Header lokasi dari proxy tepercaya',
    timezone: 'Perkiraan dari zona waktu browser',
};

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
        <div className="flex items-start justify-between gap-4">
            <div>
                <p id="ignore-label" className="text-sm font-medium text-ink">
                    Jangan lacak browser ini
                </p>
                <p id="ignore-help" className="mt-1 text-sm text-neutral-500">
                    Kunjungan Anda ke situs publik dari browser ini tidak akan dicatat, supaya data tidak tercampur
                    dengan lalu lintas internal. Pengaturan disimpan di browser ini saja.
                </p>
                {ignored !== null && (
                    <p className="mt-2 text-xs font-medium text-neutral-600" aria-live="polite">
                        {ignored ? 'Browser ini sedang tidak dilacak' : 'Browser ini dilacak seperti pengunjung biasa'}
                    </p>
                )}
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={!!ignored}
                aria-labelledby="ignore-label"
                aria-describedby="ignore-help"
                disabled={ignored === null}
                onClick={toggle}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50 ${
                    ignored ? 'bg-ink' : 'bg-neutral-300'
                }`}
            >
                <span
                    className={`inline-block size-5 rounded-full bg-white ring-1 ring-ink/8 transition duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${ignored ? 'translate-x-5.5' : 'translate-x-0.5'}`}
                />
            </button>
        </div>
    );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:gap-6">
            <dt className="text-sm text-neutral-500 sm:w-56 sm:shrink-0">{label}</dt>
            <dd className="min-w-0 text-sm font-medium break-words text-ink">{children}</dd>
        </div>
    );
}

export default function Settings({ tracking, goals, funnel, channels }: SettingsProps) {
    return (
        <>
            <PageHeader
                title="Pengaturan"
                description="Status pelacakan dan konfigurasi analitik (diatur lewat variabel lingkungan server)"
            />

            <Panel title="Browser ini">
                <IgnoreToggle />
            </Panel>

            <Panel title="Status pelacakan">
                <dl className="divide-y divide-neutral-100">
                    <Row label="Mode tanpa cookie">
                        {tracking.cookieless ? (
                            <span className="flex flex-wrap items-center gap-2">
                                <Badge tone="green">Aktif</Badge>
                                <span className="font-normal text-neutral-600">
                                    Pengunjung yang belum atau tidak menyetujui cookie dihitung secara anonim per hari
                                </span>
                            </span>
                        ) : (
                            <span className="flex flex-wrap items-center gap-2">
                                <Badge>Nonaktif</Badge>
                                <span className="font-normal text-neutral-600">
                                    Hanya pengunjung yang menyetujui cookie yang dicatat
                                </span>
                            </span>
                        )}
                    </Row>
                    <Row label="Zona waktu laporan">{tracking.timezone}</Row>
                    <Row label="Batas waktu sesi">
                        {formatNumber(tracking.sessionTimeoutMinutes)} menit tanpa aktivitas
                    </Row>
                    <Row label="Masa simpan data mentah">
                        {formatNumber(tracking.retentionDays)} hari (ringkasan harian disimpan)
                    </Row>
                    <Row label="Sumber lokasi">{GEO_SOURCES[tracking.geoSource]}</Row>
                    <Row label="Domain situs sendiri">
                        {tracking.ownHosts.length === 0 ? (
                            '—'
                        ) : (
                            <span className="flex flex-wrap gap-1.5">
                                {tracking.ownHosts.map((host) => (
                                    <code
                                        key={host}
                                        className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-normal"
                                    >
                                        {host}
                                    </code>
                                ))}
                            </span>
                        )}
                    </Row>
                </dl>
            </Panel>

            <div className="grid items-start gap-5 lg:grid-cols-2">
                <Panel title="Sasaran">
                    <ul className="flex flex-col divide-y divide-neutral-100">
                        {goals.map((goal) => (
                            <li key={goal.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                                <span className="flex items-center gap-2 text-sm font-medium text-ink">
                                    {goal.label}
                                    {goal.primary && (
                                        <span className="text-xs font-normal text-neutral-500">Utama</span>
                                    )}
                                </span>
                                <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-700">
                                    {goal.event}
                                </code>
                            </li>
                        ))}
                    </ul>
                </Panel>
                <Panel title="Langkah corong">
                    <ol className="flex flex-col divide-y divide-neutral-100">
                        {funnel.map((step, index) => (
                            <li key={step.key} className="flex gap-3 py-2.5">
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-medium text-neutral-700">
                                    {index + 1}
                                </span>
                                <span>
                                    <span className="block text-sm font-medium text-ink">{step.label}</span>
                                    <span className="block text-xs text-neutral-500">{ruleText(step.rule)}</span>
                                </span>
                            </li>
                        ))}
                    </ol>
                </Panel>
            </div>

            <Panel title="Kanal" description="Urutan aturan pengelompokan sumber kunjungan">
                <ul className="flex flex-wrap gap-2">
                    {channels.map((channel) => (
                        <li
                            key={channel.key}
                            className="flex items-center gap-2 rounded-md border border-ink/8 px-2.5 py-1 text-sm text-ink"
                        >
                            <span
                                aria-hidden="true"
                                className="size-2 rounded-full"
                                style={{ background: channelColor(channel.key) }}
                            />
                            {channel.label}
                        </li>
                    ))}
                </ul>
            </Panel>
        </>
    );
}

Settings.layout = layout;
