import { router, useForm } from '@inertiajs/react';
import { type ReactNode, type SyntheticEvent, useId, useState } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { Field, FieldError, describe } from '@/components/analytics/fields';
import { IconCalendar, IconExternal, IconPencil, IconPlus, IconSparkle, IconTrash } from '@/components/analytics/icons';
import { Modal, ModalBody, ModalFooter } from '@/components/analytics/Modal';
import {
    Badge,
    PageHeader,
    buttonClass,
    dangerButtonClass,
    dateInputClass,
    inputClass,
    primaryButtonClass,
    selectClass,
} from '@/components/analytics/ui';
import { formatDate, formatLongDate } from '@/lib/analytics-format';
import { findSeason } from '@/seasons';
import type { ArticleChoice, LookChoice, ScheduleStatus, SeasonsProps, ThemeRow } from '@/types/seasons';

const STATUS: Record<ScheduleStatus, { label: string; tone: 'green' | 'blue' | 'neutral' }> = {
    live: { label: 'Tayang', tone: 'green' },
    scheduled: { label: 'Terjadwal', tone: 'blue' },
    ended: { label: 'Selesai', tone: 'neutral' },
};

/** The same limits as ThemeForm in src/http/handlers/seasons.rs. */
const NAME_LIMIT = 32;
const BANNER_LIMIT = 70;
/** About what one line holds on a phone; past it the bar cuts the text short with an ellipsis. */
const BANNER_PHONE_FIT = 40;
const DAY = 86_400_000;

function dayNumber(date: string): number {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
}

function addDays(date: string, days: number): string {
    return new Date(dayNumber(date) + days * DAY).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
    return Math.round((dayNumber(to) - dayNumber(from)) / DAY);
}

function laterOf(a: string, b: string): string {
    return a > b ? a : b;
}

/**
 * A first window for a theme: the next free stretch, up to two weeks. It starts today, or the day after the
 * themes already running or booked back to back from today (Tahun Baru after Natal), and stops short of the
 * next one booked.
 */
function suggestedWindow(today: string, others: ThemeRow[]): { starts_on: string; ends_on: string } {
    const booked = others
        .flatMap((row) => (row.schedule && row.schedule.status !== 'ended' ? [row.schedule] : []))
        .sort((a, b) => a.startsOn.localeCompare(b.startsOn));

    let starts_on = today;
    for (const window of booked) {
        if (window.startsOn <= starts_on && window.endsOn >= starts_on) starts_on = addDays(window.endsOn, 1);
    }
    const next = booked.find((window) => window.startsOn > starts_on);
    const twoWeeks = addDays(starts_on, 13);

    return { starts_on, ends_on: next && next.startsOn <= twoWeeks ? addDays(next.startsOn, -1) : twoWeeks };
}

/** A look's own dark colour and emblem, from its stylesheet, so a card or a choice looks like what goes live. */
function LookSwatch({ look, className, children }: { look: string; className: string; children?: ReactNode }) {
    const Ornament = findSeason(look)?.season.Ornament;

    return (
        <span
            data-season={look}
            className={`flex ${className}`}
            style={{ background: 'var(--p-inv-bg)', color: 'var(--p-inv-ink)' }}
        >
            {children}
            <span
                aria-hidden="true"
                className="size-7 shrink-0 [&>svg]:size-full"
                style={{ color: 'var(--season-light)' }}
            >
                {Ornament ? <Ornament /> : <IconSparkle className="size-full" />}
            </span>
        </span>
    );
}

function LookPicker({
    id,
    looks,
    value,
    error,
    onChange,
}: {
    id: string;
    looks: LookChoice[];
    value: string;
    error?: string;
    onChange: (look: string) => void;
}) {
    return (
        <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-ink">Nuansa</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {looks.map((look, index) => (
                    <label key={look.key} className="relative cursor-pointer">
                        <input
                            id={index === 0 ? id : undefined}
                            type="radio"
                            name={id}
                            value={look.key}
                            checked={value === look.key}
                            onChange={() => onChange(look.key)}
                            className="peer sr-only"
                        />
                        <LookSwatch
                            look={look.key}
                            className="h-[72px] items-end justify-between gap-2 rounded-xl p-3 ring-1 ring-ink/10 transition-shadow duration-150 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink motion-reduce:transition-none"
                        >
                            <span className="text-sm font-medium">{look.label}</span>
                        </LookSwatch>
                    </label>
                ))}
            </div>
            <p className="text-xs text-neutral-500">
                Nuansa hanya mengganti warna dan memberi efek cahaya halus di bagian atas halaman utama. Kilau memakai
                warna situs sendiri, cocok untuk momen apa pun.
            </p>
            <FieldError id={`${id}-error`} message={error} />
        </fieldset>
    );
}

function ThemeForm({
    row,
    looks,
    articles,
    onDone,
    onDelete,
}: {
    row?: ThemeRow;
    looks: LookChoice[];
    articles: ArticleChoice[];
    onDone: () => void;
    onDelete: () => void;
}) {
    const id = useId();
    const form = useForm({
        name: row?.name ?? '',
        look: row?.look ?? looks[0]?.key ?? 'kilau',
        banner_text: row?.bannerText ?? '',
        /** A post's id as the select holds it, or empty for none. */
        banner_article_id: row?.bannerArticleId ? String(row.bannerArticleId) : '',
    });
    const { data, errors, processing } = form;
    const hasBanner = data.banner_text.trim() !== '';
    // A post the banner links to stays selectable even after aging past the newest 50 posts, with clear status.
    const linked =
        row?.bannerArticleId && !articles.some((article) => article.id === row.bannerArticleId)
            ? [
                  {
                      id: row.bannerArticleId,
                      title: `${row.bannerArticleTitle ?? 'Berita yang tersimpan'}${
                          row.bannerArticleStatus === 'draft' ? ' (Draf — tampil sebagai WhatsApp)' : ''
                      }`,
                  },
              ]
            : [];

    form.transform((fields) => ({
        ...fields,
        banner_text: fields.banner_text.trim() || null,
        banner_article_id: hasBanner && fields.banner_article_id ? Number(fields.banner_article_id) : null,
    }));

    const submit = (event: SyntheticEvent) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page: { props: Record<string, unknown> }) => {
                if (page.props.status === 'Sesi berakhir. Coba lagi.') return;
                onDone();
            },
        };
        if (row) form.put(`/seasons/${row.id}`, options);
        else form.post('/seasons', options);
    };

    return (
        <form onSubmit={submit} className="flex min-h-0 flex-col" noValidate>
            <ModalBody>
                <div className="flex flex-col gap-5">
                    <Field
                        id={`${id}-name`}
                        label="Nama momen"
                        error={errors.name}
                        help="Untuk Anda mengenalinya di daftar ini. Tidak tampil di situs."
                        count={[data.name.length, NAME_LIMIT]}
                    >
                        <input
                            id={`${id}-name`}
                            type="text"
                            value={data.name}
                            maxLength={NAME_LIMIT}
                            placeholder="Hari Ibu"
                            onChange={(event) => form.setData('name', event.target.value)}
                            className={inputClass}
                            data-autofocus
                            required
                            {...describe(`${id}-name`, errors.name, true)}
                        />
                    </Field>
                    <LookPicker
                        id={`${id}-look`}
                        looks={looks}
                        value={data.look}
                        error={errors.look}
                        onChange={(look) => form.setData('look', look)}
                    />

                    <fieldset className="flex flex-col gap-4 border-t border-ink/[0.08] pt-5">
                        <legend className="float-left mb-1 w-full text-sm font-medium text-ink">
                            Banner <span className="font-normal text-neutral-500">(opsional)</span>
                        </legend>
                        <Field
                            id={`${id}-banner`}
                            label="Teks banner"
                            error={errors.banner_text}
                            help={
                                data.banner_text.length > BANNER_PHONE_FIT ? (
                                    <span className="text-amber-800">
                                        Lebih dari {BANNER_PHONE_FIT} huruf: di ponsel ujung teksnya terpotong. Taruh
                                        kata terpenting di depan, atau persingkat.
                                    </span>
                                ) : (
                                    'Satu baris di atas menu selama tema tayang. Kosongkan kalau tidak ada yang diumumkan, dan tulis hanya promo yang benar-benar berlaku.'
                                )
                            }
                            count={[data.banner_text.length, BANNER_LIMIT]}
                        >
                            <input
                                id={`${id}-banner`}
                                type="text"
                                value={data.banner_text}
                                maxLength={BANNER_LIMIT}
                                placeholder="Promo cincin nikah akhir tahun"
                                onChange={(event) => form.setData('banner_text', event.target.value)}
                                className={inputClass}
                                {...describe(`${id}-banner`, errors.banner_text, true)}
                            />
                        </Field>
                        <Field
                            id={`${id}-article`}
                            label="Tautkan ke berita"
                            error={errors.banner_article_id}
                            help="Paling baik untuk Google: banner menaut ke halaman promonya sendiri. Tulis dulu promonya di menu Berita, lalu pilih di sini."
                        >
                            <select
                                id={`${id}-article`}
                                value={hasBanner ? data.banner_article_id : ''}
                                disabled={!hasBanner}
                                onChange={(event) => form.setData('banner_article_id', event.target.value)}
                                className={`${selectClass} w-full`}
                                {...describe(`${id}-article`, errors.banner_article_id, true)}
                            >
                                <option value="">Tanpa berita (tautan ke WhatsApp)</option>
                                {[...linked, ...articles].map((article) => (
                                    <option key={article.id} value={article.id}>
                                        {article.title}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </fieldset>
                </div>
            </ModalBody>
            <ModalFooter>
                {row && (
                    <button
                        type="button"
                        onClick={onDelete}
                        className="mr-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                    >
                        <IconTrash className="size-4" />
                        Hapus tema
                    </button>
                )}
                <button type="button" className={buttonClass} onClick={onDone}>
                    Batal
                </button>
                <button type="submit" className={primaryButtonClass} disabled={processing}>
                    {processing ? 'Menyimpan…' : row ? 'Simpan' : 'Tambah tema'}
                </button>
            </ModalFooter>
        </form>
    );
}

function ScheduleForm({
    row,
    others,
    today,
    onDone,
}: {
    row: ThemeRow;
    others: ThemeRow[];
    today: string;
    onDone: () => void;
}) {
    const id = useId();
    const form = useForm(
        row.schedule && row.schedule.status !== 'ended'
            ? { starts_on: row.schedule.startsOn, ends_on: row.schedule.endsOn }
            : suggestedWindow(today, others),
    );
    const { data, errors, processing } = form;
    const hasDates = Boolean(data.starts_on && data.ends_on);
    const reversedDates = hasDates && data.ends_on < data.starts_on;
    const pastEnd = hasDates && !reversedDates && data.ends_on < today;
    const complete = hasDates && !reversedDates && !pastEnd;
    const days = complete ? daysBetween(data.starts_on, data.ends_on) + 1 : 0;
    const startsNow = complete && data.starts_on <= today && data.ends_on >= today;

    const submit = (event: SyntheticEvent) => {
        event.preventDefault();
        form.put(`/seasons/${row.id}/schedule`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page) => {
                if ((page.props as { status?: string }).status === 'Sesi berakhir. Coba lagi.') return;
                onDone();
            },
        });
    };

    return (
        <form onSubmit={submit} className="flex min-h-0 flex-col" noValidate>
            <ModalBody>
                <div className="flex flex-col gap-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`${id}-starts`} className="text-sm font-medium text-ink">
                                Mulai
                            </label>
                            <input
                                id={`${id}-starts`}
                                type="date"
                                value={data.starts_on}
                                onChange={(event) => form.setData('starts_on', event.target.value)}
                                data-autofocus
                                required
                                className={dateInputClass}
                                {...describe(`${id}-starts`, errors.starts_on)}
                            />
                            {data.starts_on !== today && (
                                <button
                                    type="button"
                                    onClick={() => form.setData('starts_on', today)}
                                    className="-ml-1.5 w-fit rounded-md px-1.5 py-0.5 text-xs font-medium text-ink-secondary underline decoration-ink/20 underline-offset-2 transition-colors duration-150 hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-ink"
                                >
                                    Mulai hari ini
                                </button>
                            )}
                            <FieldError id={`${id}-starts-error`} message={errors.starts_on} />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`${id}-ends`} className="text-sm font-medium text-ink">
                                Selesai
                            </label>
                            <input
                                id={`${id}-ends`}
                                type="date"
                                value={data.ends_on}
                                min={laterOf(today, data.starts_on || today)}
                                onChange={(event) => form.setData('ends_on', event.target.value)}
                                required
                                className={dateInputClass}
                                {...describe(`${id}-ends`, errors.ends_on)}
                            />
                            <FieldError id={`${id}-ends-error`} message={errors.ends_on} />
                        </div>
                    </div>

                    <p className="rounded-lg bg-canvas px-3 py-2.5 text-sm text-ink-secondary" aria-live="polite">
                        {complete ? (
                            <>
                                Tayang <span className="font-medium text-ink">{days} hari</span>, dari{' '}
                                {formatLongDate(data.starts_on)} sampai {formatLongDate(data.ends_on)}.{' '}
                                {startsNow
                                    ? 'Langsung tampil di halaman utama setelah disimpan.'
                                    : 'Halaman utama berganti sendiri pada tanggal mulai, pukul 00.00 WIB.'}
                            </>
                        ) : reversedDates ? (
                            'Tanggal selesai harus sama dengan atau setelah tanggal mulai.'
                        ) : pastEnd ? (
                            'Tanggal selesai sudah lewat. Pilih hari ini atau sesudahnya.'
                        ) : (
                            'Pilih tanggal mulai dan selesai.'
                        )}
                    </p>
                </div>
            </ModalBody>
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone}>
                    Batal
                </button>
                <button type="submit" className={primaryButtonClass} disabled={processing}>
                    {processing ? 'Menyimpan…' : startsNow ? 'Tayangkan' : 'Simpan jadwal'}
                </button>
            </ModalFooter>
        </form>
    );
}

/** The last step before a theme's schedule, or the theme itself, goes. */
function Confirm({ url, label, onDone }: { url: string; label: string; onDone: () => void }) {
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const confirm = () =>
        router.delete(url, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => {
                setError(null);
                setProcessing(true);
            },
            onFinish: () => setProcessing(false),
            onSuccess: (page) => {
                if ((page.props as { status?: string }).status === 'Sesi berakhir. Coba lagi.') return;
                onDone();
            },
            onError: () => setError('Perubahan gagal disimpan. Muat ulang halaman lalu coba lagi.'),
        });

    return (
        <>
            {error && (
                <ModalBody>
                    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                        {error}
                    </p>
                </ModalBody>
            )}
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone} data-autofocus>
                    Batal
                </button>
                <button type="button" className={dangerButtonClass} disabled={processing} onClick={confirm}>
                    {processing ? 'Menghapus…' : label}
                </button>
            </ModalFooter>
        </>
    );
}

/** What the home page shows today, and what comes next, in one line above the themes. */
function NowShowing({ themes, today, onStop }: { themes: ThemeRow[]; today: string; onStop: (row: ThemeRow) => void }) {
    const live = themes.find((row) => row.schedule?.status === 'live');
    const next = themes
        .filter((row) => row.schedule?.status === 'scheduled')
        .sort((a, b) => a.schedule!.startsOn.localeCompare(b.schedule!.startsOn))[0];

    if (live?.schedule) {
        const left = daysBetween(today, live.schedule.endsOn);
        return (
            <div
                role="region"
                aria-label="Di situs sekarang"
                className="flex flex-col gap-3 rounded-2xl border border-emerald-600/20 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
                <div className="flex items-start gap-3">
                    <span className="relative mt-1.5 flex size-2.5 shrink-0">
                        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60 motion-reduce:hidden" />
                        <span className="relative size-2.5 rounded-full bg-emerald-600" />
                    </span>
                    <div>
                        <p className="text-sm font-medium text-ink">Tema {live.name} sedang tayang di halaman utama</p>
                        <p className="mt-0.5 text-sm text-ink-secondary">
                            Sampai {formatLongDate(live.schedule.endsOn)}
                            {left === 0 ? ', hari terakhir' : `, ${left} hari lagi`}
                            {next?.schedule && `. Berikutnya ${next.name} mulai ${formatDate(next.schedule.startsOn)}`}.
                        </p>
                    </div>
                </div>
                <div className="flex shrink-0 gap-2 max-sm:pl-5.5">
                    <a href="/" target="_blank" rel="noopener" className={buttonClass}>
                        <IconExternal className="size-4 text-ink-muted" />
                        Lihat situs
                    </a>
                    <button type="button" className={buttonClass} onClick={() => onStop(live)}>
                        Hentikan
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            role="region"
            aria-label="Di situs sekarang"
            className="flex items-start gap-3 rounded-2xl border border-ink/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5"
        >
            <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-ink/20" />
            <div>
                <p className="text-sm font-medium text-ink">Halaman utama memakai tampilan biasa</p>
                <p className="mt-0.5 text-sm text-ink-secondary">
                    {next?.schedule
                        ? `Berikutnya tema ${next.name}, mulai ${formatLongDate(next.schedule.startsOn)}.`
                        : 'Belum ada tema yang dijadwalkan. Pilih tema di bawah, lalu atur tanggal tayangnya.'}
                </p>
            </div>
        </div>
    );
}

function ThemeCard({
    row,
    onSchedule,
    onEdit,
    onStop,
}: {
    row: ThemeRow;
    onSchedule: () => void;
    onEdit: () => void;
    onStop: () => void;
}) {
    const schedule = row.schedule;
    const headingId = `theme-${row.id}`;

    return (
        <article
            aria-labelledby={headingId}
            className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
            <LookSwatch look={row.look} className="min-h-24 items-end justify-between gap-4 p-5">
                <span id={headingId} role="heading" aria-level={2} className="min-w-0 truncate text-lg font-medium">
                    {row.name}
                </span>
            </LookSwatch>

            <div className="flex flex-1 flex-col gap-4 p-5">
                <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
                    <dt className="text-ink-muted">Nuansa</dt>
                    <dd className="text-ink">{row.lookLabel}</dd>
                    <dt className="text-ink-muted">Banner</dt>
                    <dd className="min-w-0 text-ink">
                        {row.bannerText ? (
                            <span className="block truncate">{row.bannerText}</span>
                        ) : (
                            <span className="text-ink-muted">Tanpa banner</span>
                        )}
                        {row.bannerText && (
                            <span className="mt-0.5 block text-xs text-ink-muted">
                                {row.bannerArticleTitle ? (
                                    row.bannerArticleStatus === 'draft' ? (
                                        <span className="text-amber-800">
                                            Tautan ke berita Draf (“{row.bannerArticleTitle}”), pengunjung masih melihat
                                            WhatsApp
                                        </span>
                                    ) : row.bannerArticleStatus === 'scheduled' ? (
                                        `Tautan: ${row.bannerArticleTitle} (menunggu waktu terbit)`
                                    ) : (
                                        `Tautan: ${row.bannerArticleTitle}`
                                    )
                                ) : (
                                    'Tautan: Chat WhatsApp'
                                )}
                            </span>
                        )}
                    </dd>
                    <dt className="text-ink-muted">Jadwal</dt>
                    <dd className="flex flex-wrap items-center gap-2 text-ink tabular-nums">
                        {schedule ? (
                            <>
                                {formatDate(schedule.startsOn)} – {formatDate(schedule.endsOn)}
                                <Badge tone={STATUS[schedule.status].tone}>{STATUS[schedule.status].label}</Badge>
                            </>
                        ) : (
                            <span className="text-ink-muted">Belum dijadwalkan</span>
                        )}
                    </dd>
                </dl>

                <div className="mt-auto flex flex-wrap items-center gap-2">
                    <button type="button" className={primaryButtonClass} onClick={onSchedule}>
                        <IconCalendar className="size-4" />
                        {schedule && schedule.status !== 'ended' ? 'Ubah jadwal' : 'Jadwalkan'}
                    </button>
                    <a href={`/?tema=${row.id}`} target="_blank" rel="noopener" className={buttonClass}>
                        <IconExternal className="size-4 text-ink-muted" />
                        Pratinjau
                        <span className="sr-only">tema {row.name} di tab baru</span>
                    </a>
                    <button type="button" className={buttonClass} onClick={onEdit} aria-label={`Ubah tema ${row.name}`}>
                        <IconPencil className="size-4 text-ink-muted" />
                        Ubah
                    </button>
                    {schedule && schedule.status !== 'ended' && (
                        <button
                            type="button"
                            onClick={onStop}
                            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                        >
                            {schedule.status === 'live' ? 'Hentikan' : 'Batalkan jadwal'}
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
}

type Dialog =
    | { kind: 'add' }
    | { kind: 'edit'; row: ThemeRow }
    | { kind: 'schedule'; row: ThemeRow }
    | { kind: 'stop'; row: ThemeRow }
    | { kind: 'delete'; row: ThemeRow };

export default function Seasons({ themes, looks, articles, today }: SeasonsProps) {
    const [dialog, setDialog] = useState<Dialog | null>(null);
    const close = () => setDialog(null);
    const row = dialog && dialog.kind !== 'add' ? dialog.row : undefined;
    const live = row?.schedule?.status === 'live';
    const addButton = (
        <button type="button" className={primaryButtonClass} onClick={() => setDialog({ kind: 'add' })}>
            <IconPlus className="size-4" />
            Tambah tema
        </button>
    );

    return (
        <>
            <PageHeader
                title="Tema musiman"
                description="Nuansa warna dan efek halus di halaman utama untuk hari raya dan momen lain. Atur tanggalnya sekali, situs berganti sendiri."
                actions={addButton}
            />

            <NowShowing themes={themes} today={today} onStop={(row) => setDialog({ kind: 'stop', row })} />

            {themes.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2">
                    {themes.map((row) => (
                        <ThemeCard
                            key={row.id}
                            row={row}
                            onSchedule={() => setDialog({ kind: 'schedule', row })}
                            onEdit={() => setDialog({ kind: 'edit', row })}
                            onStop={() => setDialog({ kind: 'stop', row })}
                        />
                    ))}
                </div>
            ) : (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/15 bg-white px-6 py-14 text-center">
                    <p className="text-sm font-medium text-ink">Belum ada tema</p>
                    <p className="max-w-sm text-sm text-ink-secondary">
                        Tambah tema untuk hari raya atau momen toko, lalu jadwalkan kapan tampil di halaman utama.
                    </p>
                    {addButton}
                </div>
            )}

            <p className="text-xs leading-relaxed text-ink-muted">
                Tema mengganti warna dan menambah efek cahaya halus; isi halaman tetap sama. Banner satu baris di atas
                menu boleh ditambahkan lewat Ubah. Satu waktu hanya satu tema, dan pratinjau hanya terlihat oleh
                pengelola yang sedang masuk.
            </p>

            <Modal
                open={dialog?.kind === 'add' || dialog?.kind === 'edit'}
                onClose={close}
                title={row ? `Ubah tema ${row.name}` : 'Tambah tema'}
                description={
                    row
                        ? undefined
                        : 'Untuk momen apa pun: beri nama dan pilih nuansanya. Jadwalnya diatur setelah ini.'
                }
                icon={<IconSparkle className="size-5" />}
            >
                {(dialog?.kind === 'add' || dialog?.kind === 'edit') && (
                    <ThemeForm
                        key={row?.id ?? 'new'}
                        row={row}
                        looks={looks}
                        articles={articles}
                        onDone={close}
                        onDelete={() => row && setDialog({ kind: 'delete', row })}
                    />
                )}
            </Modal>

            <Modal
                open={dialog?.kind === 'schedule'}
                onClose={close}
                title={
                    row?.schedule && row.schedule.status !== 'ended'
                        ? `Ubah jadwal ${row.name}`
                        : `Jadwalkan tema ${row?.name ?? ''}`
                }
                description="Tema tayang di halaman utama dari awal tanggal mulai sampai akhir tanggal selesai, waktu Jakarta."
                icon={<IconCalendar className="size-5" />}
            >
                {dialog?.kind === 'schedule' && (
                    <ScheduleForm
                        row={dialog.row}
                        others={themes.filter((other) => other.id !== dialog.row.id)}
                        today={today}
                        onDone={close}
                    />
                )}
            </Modal>

            <Modal
                open={dialog?.kind === 'stop'}
                onClose={close}
                title={live ? `Hentikan tema ${row?.name}?` : `Batalkan jadwal ${row?.name ?? ''}?`}
                description={
                    live
                        ? 'Halaman utama langsung kembali ke tampilan biasa. Temanya tetap ada dan bisa dijadwalkan lagi.'
                        : row?.schedule
                          ? `Tema ${row.name} tidak akan tayang ${formatDate(row.schedule.startsOn)} – ${formatDate(row.schedule.endsOn)}. Temanya tetap ada.`
                          : undefined
                }
                tone="danger"
                icon={<IconCalendar className="size-5" />}
                size="sm"
            >
                {dialog?.kind === 'stop' && (
                    <Confirm
                        url={`/seasons/${dialog.row.id}/schedule`}
                        label={live ? 'Hentikan' : 'Batalkan jadwal'}
                        onDone={close}
                    />
                )}
            </Modal>

            <Modal
                open={dialog?.kind === 'delete'}
                onClose={close}
                title={`Hapus tema ${row?.name ?? ''}?`}
                description={
                    live
                        ? 'Tema ini sedang tayang; halaman utama langsung kembali ke tampilan biasa. Nuansanya tetap bisa dipakai lagi untuk tema baru.'
                        : 'Tema dan jadwalnya hilang dari daftar. Nuansanya tetap bisa dipakai lagi untuk tema baru.'
                }
                tone="danger"
                icon={<IconTrash className="size-5" />}
                size="sm"
            >
                {dialog?.kind === 'delete' && (
                    <Confirm url={`/seasons/${dialog.row.id}`} label="Hapus tema" onDone={close} />
                )}
            </Modal>
        </>
    );
}

Seasons.layout = layout;
