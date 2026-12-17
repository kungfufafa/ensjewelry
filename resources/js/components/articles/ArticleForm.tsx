import { Link, router, useForm } from '@inertiajs/react';
import { type SyntheticEvent, useEffect, useId, useRef, useState } from 'react';

import { Field, FieldError, describe, useUnsavedChangesWarning } from '@/components/analytics/fields';
import { IconChevronLeft } from '@/components/analytics/icons';
import {
    Panel,
    buttonClass,
    dateInputClass,
    inputClass,
    primaryButtonClass,
    selectClass,
} from '@/components/analytics/ui';
import { slugify } from '@/lib/slug';
import type { ArticleDraft, ArticleEditProps, ArticleStatus, CategoryChoice } from '@/types/articles';

import { RichTextEditor } from './RichTextEditor';
import { SearchPreview } from './SearchPreview';

interface FormFields {
    title: string;
    slug: string;
    category_id: number;
    excerpt: string;
    body: string;
    cover: File | null;
    remove_cover: boolean;
    cover_alt: string;
    meta_title: string;
    meta_description: string;
    status: ArticleStatus;
    /** WIB wall-clock time as a datetime-local value, `YYYY-MM-DDTHH:mm`. */
    published_at: string;
}

type Field = keyof FormFields;

const LIMITS = { title: 150, slug: 80, excerpt: 300, cover_alt: 200, meta_title: 70, meta_description: 160 };
// Asia/Jakarta has no daylight saving, so WIB is always UTC+7.
const WIB_MS = 7 * 60 * 60 * 1000;

function toWib(iso: string | null): string {
    return iso ? new Date(Date.parse(iso) + WIB_MS).toISOString().slice(0, 16) : '';
}

export function ArticleForm({
    article,
    categories,
    site,
}: {
    article?: ArticleDraft;
    categories: CategoryChoice[];
    site: string;
}) {
    const id = useId();
    const fieldId = (field: Field) => `${id}-${field}`;
    const form = useForm<FormFields>({
        title: article?.title ?? '',
        slug: article?.slug ?? '',
        category_id: article?.categoryId ?? categories[0]?.value ?? 0,
        excerpt: article?.excerpt ?? '',
        body: article?.body ?? '',
        cover: null,
        remove_cover: false,
        cover_alt: article?.coverAlt ?? '',
        meta_title: article?.metaTitle ?? '',
        meta_description: article?.metaDescription ?? '',
        status: article?.status ?? 'draft',
        published_at: toWib(article?.publishedAt ?? null),
    });
    const { data, errors, processing } = form;
    // A field's error goes once the field is changed, so a long form doesn't keep showing mistakes already fixed.
    const change = <K extends Field>(field: K, value: FormFields[K]) => {
        form.setData((fields) => ({ ...fields, [field]: value }));
        if (errors[field]) form.clearErrors(field);
    };
    // A new article's address follows its title until the editor types one.
    const [slugEdited, setSlugEdited] = useState(Boolean(article));
    const slug = slugEdited ? data.slug : slugify(data.title, LIMITS.slug);
    const savedWib = toWib(article?.publishedAt ?? null);
    const [nowWib, setNowWib] = useState('');
    useEffect(() => {
        const syncNow = () => setNowWib(toWib(new Date().toISOString()));
        syncNow();
        const timer = window.setInterval(syncNow, 30_000);
        return () => window.clearInterval(timer);
    }, []);

    form.transform((fields) => {
        const { remove_cover, published_at, ...rest } = fields;
        return {
            ...rest,
            slug: slugEdited ? fields.slug : '',
            published_at:
                published_at === ''
                    ? null
                    : published_at === savedWib
                      ? (article?.publishedAt ?? `${published_at}:00+07:00`)
                      : `${published_at}:00+07:00`,
            ...(remove_cover ? { remove_cover: true } : {}),
        };
    });

    const scheduled =
        data.status === 'published' && data.published_at !== '' && nowWib !== '' && data.published_at > nowWib;
    const submitLabel =
        data.status === 'draft'
            ? 'Simpan draf'
            : scheduled
              ? 'Jadwalkan'
              : article?.publication === 'published'
                ? 'Simpan perubahan'
                : 'Terbitkan';

    const submit = (event?: SyntheticEvent) => {
        event?.preventDefault();
        const options = {
            preserveScroll: true,
            onError: (failed: Partial<Record<Field, string>>) => {
                const first = FIELD_ORDER.find((field) => failed[field]);
                if (first) document.getElementById(fieldId(first))?.focus();
            },
        };
        if (!article) return form.post('/articles', options);

        form.put(`/articles/${article.id}`, {
            ...options,
            // The form stays on screen after a save, so the editor keeps its cursor and undo history. What the
            // server decided comes back into it: the slug, the time it published at, and a cover that is now
            // stored and must not be sent again. An expired session (419 redirect) changes nothing.
            onSuccess: (page) => {
                const props = page.props as Partial<ArticleEditProps> & { status?: string };
                if (props.status === 'Sesi berakhir. Coba lagi.' || !props.article) return;
                const saved = props.article;
                form.setData((fields) => ({
                    ...fields,
                    slug: saved.slug,
                    published_at: toWib(saved.publishedAt),
                    cover: null,
                    remove_cover: false,
                }));
            },
        });
    };

    useUnsavedChangesWarning(form.isDirty && !processing);

    // On the window, not the form: a button that removes itself (Hapus foto) leaves focus on the page, and the
    // browser would then offer to save the page instead of the article.
    const latest = useRef({ submit, processing });
    useEffect(() => {
        latest.current = { submit, processing };
    });
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
            event.preventDefault();
            if (!latest.current.processing) latest.current.submit();
        };
        addEventListener('keydown', onKeyDown);
        return () => removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <form onSubmit={submit} className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]" noValidate>
            <div className="flex min-w-0 flex-col gap-4">
                <Panel>
                    <div className="flex flex-col gap-5">
                        <Field
                            id={fieldId('title')}
                            label="Judul"
                            error={errors.title}
                            count={[data.title.length, LIMITS.title]}
                        >
                            <input
                                id={fieldId('title')}
                                value={data.title}
                                onChange={(event) => change('title', event.target.value)}
                                maxLength={LIMITS.title}
                                required
                                autoComplete="off"
                                placeholder="Mis. Promo cincin nikah akhir tahun di CSB Mall"
                                className={`${inputClass} h-11 text-base font-medium`}
                                {...describe(fieldId('title'), errors.title)}
                            />
                        </Field>

                        <Field
                            id={fieldId('slug')}
                            label="Alamat halaman"
                            error={errors.slug}
                            help={
                                article?.publication === 'published'
                                    ? 'Mengubah alamat berita yang sudah tayang membuat tautan lama tidak berlaku lagi.'
                                    : 'Huruf kecil, angka, dan tanda hubung. Terisi otomatis dari judul.'
                            }
                        >
                            <div className="flex min-w-0 items-center rounded-lg border border-ink/12 bg-neutral-50 text-sm focus-within:border-ink/40 focus-within:ring-3 focus-within:ring-ink/8">
                                <span className="hidden shrink-0 truncate pl-3 text-neutral-500 sm:inline">
                                    {site.replace(/^https?:\/\//, '')}/berita/
                                </span>
                                <input
                                    id={fieldId('slug')}
                                    value={slug}
                                    onChange={(event) => {
                                        setSlugEdited(true);
                                        change('slug', event.target.value.toLowerCase());
                                    }}
                                    maxLength={LIMITS.slug}
                                    autoComplete="off"
                                    spellCheck={false}
                                    placeholder="terisi-dari-judul"
                                    className="h-9 min-w-0 flex-1 rounded-r-lg bg-white px-2 text-ink outline-none sm:rounded-l-none"
                                    {...describe(fieldId('slug'), errors.slug, true)}
                                />
                            </div>
                        </Field>

                        <Field
                            id={fieldId('excerpt')}
                            label="Ringkasan"
                            error={errors.excerpt}
                            count={[data.excerpt.length, LIMITS.excerpt]}
                            help="Satu atau dua kalimat yang tampil di daftar berita, beranda, dan saat dibagikan."
                        >
                            <textarea
                                id={fieldId('excerpt')}
                                value={data.excerpt}
                                onChange={(event) => change('excerpt', event.target.value)}
                                maxLength={LIMITS.excerpt}
                                rows={3}
                                required
                                className={`${inputClass} h-auto py-2 leading-relaxed`}
                                {...describe(fieldId('excerpt'), errors.excerpt, true)}
                            />
                        </Field>

                        <div className="flex flex-col gap-1.5">
                            <span id={`${fieldId('body')}-label`} className="text-sm font-medium text-ink">
                                Isi berita
                            </span>
                            <RichTextEditor
                                id={fieldId('body')}
                                value={data.body}
                                onChange={(html) => change('body', html)}
                                labelledBy={`${fieldId('body')}-label`}
                                describedBy={errors.body ? `${fieldId('body')}-error` : `${fieldId('body')}-help`}
                                invalid={Boolean(errors.body)}
                            />
                            <p id={`${fieldId('body')}-help`} className="text-xs text-neutral-500">
                                Pakai Subjudul (H2) untuk membagi bagian. Foto otomatis diperkecil dan dibersihkan dari
                                data lokasi.
                            </p>
                            <FieldError id={`${fieldId('body')}-error`} message={errors.body} />
                        </div>
                    </div>
                </Panel>

                <Panel
                    title="Tampilan di Google"
                    description="Kosongkan agar memakai judul dan ringkasan. Isi hanya bila ingin teks berbeda untuk mesin pencari."
                >
                    <div className="flex flex-col gap-5">
                        <SearchPreview
                            site={site}
                            path={`berita › ${slug || '…'}`}
                            title={data.meta_title || data.title || 'Judul berita'}
                            description={data.meta_description || data.excerpt || 'Ringkasan berita.'}
                        />
                        <Field
                            id={fieldId('meta_title')}
                            label="Judul SEO"
                            error={errors.meta_title}
                            count={[data.meta_title.length, LIMITS.meta_title]}
                        >
                            <input
                                id={fieldId('meta_title')}
                                value={data.meta_title}
                                onChange={(event) => change('meta_title', event.target.value)}
                                maxLength={LIMITS.meta_title}
                                placeholder={data.title}
                                className={inputClass}
                                {...describe(fieldId('meta_title'), errors.meta_title)}
                            />
                        </Field>
                        <Field
                            id={fieldId('meta_description')}
                            label="Deskripsi SEO"
                            error={errors.meta_description}
                            count={[data.meta_description.length, LIMITS.meta_description]}
                        >
                            <textarea
                                id={fieldId('meta_description')}
                                value={data.meta_description}
                                onChange={(event) => change('meta_description', event.target.value)}
                                maxLength={LIMITS.meta_description}
                                rows={2}
                                placeholder={data.excerpt}
                                className={`${inputClass} h-auto py-2 leading-relaxed`}
                                {...describe(fieldId('meta_description'), errors.meta_description)}
                            />
                        </Field>
                    </div>
                </Panel>
            </div>

            <div className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-18 xl:max-h-[calc(100vh-5rem)] xl:overflow-y-auto">
                <Panel title="Terbitkan">
                    <div className="flex flex-col gap-4">
                        <fieldset className="flex flex-col gap-2">
                            <legend className="mb-1.5 text-sm font-medium text-ink">Status</legend>
                            <StatusChoice
                                id={fieldId('status')}
                                name={fieldId('status')}
                                checked={data.status === 'draft'}
                                onChange={() => change('status', 'draft')}
                                title="Draf"
                                description="Disimpan, belum tampil di situs"
                            />
                            <StatusChoice
                                name={fieldId('status')}
                                checked={data.status === 'published'}
                                onChange={() => change('status', 'published')}
                                title="Terbit"
                                description="Tampil di situs, sitemap, dan RSS"
                            />
                            <FieldError id={`${fieldId('status')}-error`} message={errors.status} />
                        </fieldset>

                        {data.status === 'published' && (
                            <Field
                                id={fieldId('published_at')}
                                label="Waktu terbit (WIB)"
                                error={errors.published_at}
                                help={
                                    scheduled
                                        ? 'Berita tampil otomatis pada waktu ini.'
                                        : 'Kosongkan untuk terbit sekarang. Pilih waktu nanti untuk menjadwalkan.'
                                }
                            >
                                <input
                                    id={fieldId('published_at')}
                                    type="datetime-local"
                                    value={data.published_at}
                                    onChange={(event) => change('published_at', event.target.value)}
                                    className={dateInputClass}
                                    {...describe(fieldId('published_at'), errors.published_at, true)}
                                />
                            </Field>
                        )}

                        <Field id={fieldId('category_id')} label="Kategori" error={errors.category_id}>
                            <select
                                id={fieldId('category_id')}
                                value={data.category_id}
                                onChange={(event) => change('category_id', Number(event.target.value))}
                                className={`${selectClass} w-full`}
                                {...describe(fieldId('category_id'), errors.category_id)}
                            >
                                {categories.map((category) => (
                                    <option key={category.value} value={category.value}>
                                        {category.label}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <div className="flex flex-col gap-2 border-t border-neutral-100 pt-4">
                            <button type="submit" className={`${primaryButtonClass} w-full`} disabled={processing}>
                                {processing ? 'Menyimpan…' : submitLabel}
                            </button>
                            {article ? (
                                <a
                                    href={article.previewUrl}
                                    target="_blank"
                                    rel="noopener"
                                    className={`${buttonClass} w-full`}
                                >
                                    Pratinjau versi tersimpan
                                </a>
                            ) : (
                                <p className="text-xs text-neutral-500">Simpan dulu untuk melihat pratinjau.</p>
                            )}
                            <p className="text-xs text-neutral-500">
                                <kbd className="font-sans">Ctrl</kbd>/<kbd className="font-sans">⌘</kbd> +{' '}
                                <kbd className="font-sans">S</kbd> untuk menyimpan.
                            </p>
                        </div>
                    </div>
                </Panel>

                <CoverPanel
                    fieldId={fieldId}
                    currentUrl={data.remove_cover ? null : (article?.coverUrl ?? null)}
                    file={data.cover}
                    alt={data.cover_alt}
                    errors={{ cover: errors.cover, cover_alt: errors.cover_alt }}
                    onFile={(file) => {
                        form.setData((fields) => ({ ...fields, cover: file, remove_cover: false }));
                        if (errors.cover) form.clearErrors('cover');
                    }}
                    onRemove={() =>
                        form.setData((fields) => ({ ...fields, cover: null, remove_cover: Boolean(article?.coverUrl) }))
                    }
                    onAlt={(alt) => change('cover_alt', alt)}
                />

                {article && <DeleteArticle article={article} />}
            </div>
        </form>
    );
}

export function BackToArticles() {
    return (
        <Link
            href="/articles"
            className="-mb-2 inline-flex w-fit items-center gap-1 text-sm text-neutral-500 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
        >
            <IconChevronLeft />
            Semua berita
        </Link>
    );
}

// The order fields appear in, so a failed save focuses the first one with an error.
const FIELD_ORDER: Field[] = [
    'title',
    'slug',
    'excerpt',
    'body',
    'meta_title',
    'meta_description',
    'status',
    'published_at',
    'category_id',
    'cover',
    'cover_alt',
];

function StatusChoice({
    id,
    name,
    checked,
    onChange,
    title,
    description,
}: {
    id?: string;
    name: string;
    checked: boolean;
    onChange: () => void;
    title: string;
    description: string;
}) {
    return (
        <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-[background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] has-focus-visible:ring-3 has-focus-visible:ring-ink/8 ${
                checked ? 'border-ink/40 bg-neutral-50' : 'border-ink/12 hover:border-ink/20'
            }`}
        >
            <input
                id={id}
                type="radio"
                name={name}
                checked={checked}
                onChange={onChange}
                className="mt-0.5 accent-ink"
            />
            <span className="flex flex-col">
                <span className="text-sm font-medium text-ink">{title}</span>
                <span className="text-xs text-neutral-500">{description}</span>
            </span>
        </label>
    );
}

function CoverPanel({
    fieldId,
    currentUrl,
    file,
    alt,
    errors,
    onFile,
    onRemove,
    onAlt,
}: {
    fieldId: (field: Field) => string;
    currentUrl: string | null;
    file: File | null;
    alt: string;
    errors: { cover?: string; cover_alt?: string };
    onFile: (file: File) => void;
    onRemove: () => void;
    onAlt: (alt: string) => void;
}) {
    const [fileUrl, setFileUrl] = useState<string | null>(null);
    useEffect(() => {
        if (!file) return setFileUrl(null);
        const url = URL.createObjectURL(file);
        setFileUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    const preview = fileUrl ?? currentUrl;

    return (
        <Panel title="Foto sampul" description="Dipotong 16:9. Paling tajam dari foto minimal 1600 × 900 piksel.">
            <div className="flex flex-col gap-3">
                {preview ? (
                    <img
                        src={preview}
                        alt=""
                        className="aspect-video w-full rounded-lg border border-ink/8 bg-neutral-50 object-cover"
                    />
                ) : (
                    <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-ink/15 bg-neutral-50 px-4 text-center text-xs text-neutral-500">
                        Belum ada foto sampul. Berita tetap tampil dengan latar polos.
                    </div>
                )}
                <div className="flex flex-wrap gap-2">
                    <label
                        className={`${buttonClass} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-ink`}
                    >
                        {preview ? 'Ganti foto' : 'Pilih foto'}
                        <input
                            id={fieldId('cover')}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            onChange={(event) => {
                                const chosen = event.target.files?.[0];
                                event.target.value = '';
                                if (chosen) onFile(chosen);
                            }}
                            {...describe(fieldId('cover'), errors.cover)}
                        />
                    </label>
                    {preview && (
                        <button type="button" className={buttonClass} onClick={onRemove}>
                            Hapus foto
                        </button>
                    )}
                </div>
                <FieldError id={`${fieldId('cover')}-error`} message={errors.cover} />
                <Field
                    id={fieldId('cover_alt')}
                    label="Keterangan foto"
                    error={errors.cover_alt}
                    help="Jelaskan isi foto untuk pembaca layar dan Google."
                >
                    <input
                        id={fieldId('cover_alt')}
                        value={alt}
                        onChange={(event) => onAlt(event.target.value)}
                        maxLength={LIMITS.cover_alt}
                        className={inputClass}
                        {...describe(fieldId('cover_alt'), errors.cover_alt, true)}
                    />
                </Field>
            </div>
        </Panel>
    );
}

function DeleteArticle({ article }: { article: ArticleDraft }) {
    const [deleting, setDeleting] = useState(false);

    return (
        <Panel>
            <div className="flex flex-col gap-2">
                <p className="text-xs text-neutral-500">
                    Berita yang dihapus hilang dari situs beserta fotonya dan tidak bisa dikembalikan. Pilih Draf bila
                    hanya ingin menyembunyikannya.
                </p>
                <button
                    type="button"
                    disabled={deleting}
                    className={`${buttonClass} w-full border-red-200 text-red-700 hover:bg-red-50`}
                    onClick={() => {
                        if (!window.confirm(`Hapus berita "${article.title}"? Tindakan ini tidak dapat dibatalkan.`))
                            return;
                        router.delete(`/articles/${article.id}`, {
                            onStart: () => setDeleting(true),
                            onFinish: () => setDeleting(false),
                        });
                    }}
                >
                    {deleting ? 'Menghapus…' : 'Hapus berita'}
                </button>
            </div>
        </Panel>
    );
}
