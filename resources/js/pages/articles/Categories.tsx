import { Link, router, useForm } from '@inertiajs/react';
import {
    type KeyboardEvent,
    type PointerEvent,
    type SyntheticEvent,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { ActionMenu } from '@/components/analytics/ActionMenu';
import { layout } from '@/components/analytics/AnalyticsLayout';
import { Modal, ModalBody, ModalFooter } from '@/components/analytics/Modal';
import {
    IconClose,
    IconExternal,
    IconGrip,
    IconNews,
    IconPencil,
    IconPlus,
    IconSearch,
    IconTag,
    IconTrash,
} from '@/components/analytics/icons';
import {
    PageHeader,
    Panel,
    buttonClass,
    dangerButtonClass,
    inputClass,
    primaryButtonClass,
} from '@/components/analytics/ui';
import { SearchPreview } from '@/components/articles/SearchPreview';
import { formatTimestamp } from '@/lib/analytics-format';
import { slugify } from '@/lib/slug';
import type { CategoriesProps, CategoryRow } from '@/types/articles';

const LIMITS = { name: 60, slug: 80, description: 160 };
const CATEGORY_PATH = '/berita/kategori/';

type Editing = { category?: CategoryRow } | null;

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} role="alert" className="text-xs text-red-700">
            {message}
        </p>
    );
}

function describedBy(...ids: (string | false | undefined)[]): string | undefined {
    return ids.filter(Boolean).join(' ') || undefined;
}

/** What the category page says when no description is set; src/models/news_category.rs writes the same. */
function automaticDescription(name: string): string {
    return `${name || 'Nama kategori'}: berita dari En's Collections di Cirebon dan Bandung.`;
}

function CategoryForm({ category, site, onDone }: { category?: CategoryRow; site: string; onDone: () => void }) {
    const id = useId();
    const nameRef = useRef<HTMLInputElement>(null);
    // A new category's slug follows its name until typed over; an existing one keeps its address.
    const [slugEdited, setSlugEdited] = useState(Boolean(category));
    const form = useForm({
        name: category?.name ?? '',
        slug: category?.slug ?? '',
        description: category?.description ?? '',
    });
    const { data, errors, processing } = form;
    const slug = slugEdited ? data.slug : slugify(data.name, LIMITS.slug);
    const effectiveSlug = slug || slugify(data.name, LIMITS.slug);
    const moved = Boolean(category && effectiveSlug && effectiveSlug !== category.slug);
    form.transform((values) => ({ ...values, slug: slugEdited ? values.slug : '' }));

    const submit = (event: SyntheticEvent, another = false) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page: { props: Record<string, unknown> }) => {
                if (page.props.status === 'Sesi berakhir. Coba lagi.') return;
                if (!another) return onDone();
                form.reset();
                setSlugEdited(false);
                nameRef.current?.focus();
            },
        };
        if (category) form.put(`/articles/categories/${category.id}`, options);
        else form.post('/articles/categories', options);
    };

    return (
        <form onSubmit={(event) => submit(event)} className="flex min-h-0 flex-col" noValidate>
            <ModalBody>
                <div className="flex flex-col gap-5">
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-name`} className="text-sm font-medium text-ink">
                            Nama <span className="text-red-600">*</span>
                        </label>
                        <input
                            ref={nameRef}
                            id={`${id}-name`}
                            value={data.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                            data-autofocus
                            required
                            maxLength={LIMITS.name}
                            autoComplete="off"
                            placeholder="Mis. Tips perawatan"
                            className={inputClass}
                            aria-invalid={!!errors.name}
                            aria-describedby={describedBy(errors.name && `${id}-name-error`)}
                        />
                        <FieldError id={`${id}-name-error`} message={errors.name} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-slug`} className="text-sm font-medium text-ink">
                            Slug
                        </label>
                        <div
                            className={`flex h-9 min-w-0 overflow-hidden rounded-lg border bg-white transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-ink/40 focus-within:ring-3 focus-within:ring-ink/8 ${
                                errors.slug ? 'border-red-500' : 'border-ink/12 hover:border-ink/20'
                            }`}
                        >
                            <span
                                aria-hidden="true"
                                className="flex shrink-0 items-center border-r border-ink/8 bg-neutral-50 px-3 text-sm text-neutral-500"
                            >
                                {CATEGORY_PATH}
                            </span>
                            <input
                                id={`${id}-slug`}
                                value={slug}
                                onChange={(event) => {
                                    setSlugEdited(true);
                                    form.setData('slug', event.target.value.toLowerCase());
                                }}
                                maxLength={LIMITS.slug}
                                autoComplete="off"
                                spellCheck={false}
                                className="min-w-0 flex-1 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-neutral-400"
                                placeholder="terisi-dari-nama"
                                aria-invalid={!!errors.slug}
                                aria-describedby={describedBy(`${id}-slug-help`, errors.slug && `${id}-slug-error`)}
                            />
                        </div>
                        <p
                            id={`${id}-slug-help`}
                            className={`text-xs ${moved ? 'text-amber-800' : 'text-neutral-500'}`}
                        >
                            {moved && category
                                ? `Alamat lama ${CATEGORY_PATH}${category.slug} otomatis dialihkan ke alamat baru, jadi link yang sudah tersebar tetap jalan.`
                                : slugEdited
                                  ? 'Huruf kecil, angka, dan tanda hubung.'
                                  : 'Terisi otomatis dari nama. Ubah bila perlu.'}
                        </p>
                        <FieldError id={`${id}-slug-error`} message={errors.slug} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between gap-3">
                            <label htmlFor={`${id}-description`} className="text-sm font-medium text-ink">
                                Deskripsi
                            </label>
                            <span className="text-xs text-neutral-500 tabular-nums" aria-hidden="true">
                                {data.description.length}/{LIMITS.description}
                            </span>
                        </div>
                        <textarea
                            id={`${id}-description`}
                            value={data.description}
                            onChange={(event) => form.setData('description', event.target.value)}
                            maxLength={LIMITS.description}
                            rows={3}
                            placeholder={automaticDescription(data.name)}
                            className={`${inputClass} h-auto resize-none py-2 leading-relaxed`}
                            aria-invalid={!!errors.description}
                            aria-describedby={describedBy(
                                `${id}-description-help`,
                                errors.description && `${id}-description-error`,
                            )}
                        />
                        <p id={`${id}-description-help`} className="text-xs text-neutral-500">
                            Tampil di bawah judul halaman kategori dan di hasil pencarian Google. Kosongkan untuk
                            memakai teks otomatis.
                        </p>
                        <FieldError id={`${id}-description-error`} message={errors.description} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <p className="text-xs font-medium text-neutral-500">Tampilan di Google</p>
                        <SearchPreview
                            site={site}
                            path={`berita › kategori › ${slug || '…'}`}
                            title={`${data.name || 'Nama kategori'} · Berita`}
                            description={data.description || automaticDescription(data.name)}
                        />
                    </div>
                </div>
            </ModalBody>
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone}>
                    Batal
                </button>
                {!category && (
                    <button
                        type="button"
                        className={buttonClass}
                        disabled={processing}
                        onClick={(event) => submit(event, true)}
                    >
                        Simpan &amp; buat lagi
                    </button>
                )}
                <button type="submit" className={primaryButtonClass} disabled={processing}>
                    {processing ? 'Menyimpan…' : category ? 'Simpan perubahan' : 'Simpan'}
                </button>
            </ModalFooter>
        </form>
    );
}

function DeleteCategory({ category, only, onDone }: { category: CategoryRow; only: boolean; onDone: () => void }) {
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (category.articleCount > 0 || only) {
        return (
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone} data-autofocus>
                    Tutup
                </button>
                {category.articleCount > 0 && (
                    <Link href={`/articles?category=${category.id}`} className={primaryButtonClass}>
                        Lihat beritanya
                    </Link>
                )}
            </ModalFooter>
        );
    }

    const destroy = () =>
        router.delete(`/articles/categories/${category.id}`, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: (page) => {
                if ((page.props as { status?: string }).status === 'Sesi berakhir. Coba lagi.') return;
                onDone();
            },
            onError: (errors) => setError(errors.category ?? 'Kategori ini tidak bisa dihapus.'),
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
                <button type="button" className={dangerButtonClass} disabled={processing} onClick={destroy}>
                    {processing ? 'Menghapus…' : 'Hapus'}
                </button>
            </ModalFooter>
        </>
    );
}

function deleteCopy(category: CategoryRow, only: boolean): { title: string; description: string } {
    if (category.articleCount > 0) {
        return {
            title: 'Kategori ini belum bisa dihapus',
            description: `Masih ada ${category.articleCount} berita di "${category.name}". Pindahkan beritanya ke kategori lain dulu, lalu hapus kategorinya.`,
        };
    }
    if (only) {
        return {
            title: 'Kategori ini belum bisa dihapus',
            description: 'Setiap berita butuh kategori, jadi minimal harus ada satu. Buat kategori lain dulu.',
        };
    }
    return {
        title: `Hapus kategori "${category.name}"?`,
        description: `Halaman ${category.path} tidak bisa dibuka lagi. Tindakan ini tidak dapat dibatalkan.`,
    };
}

/** Animates rows from where they were to where they are now, so a reordered row slides instead of jumping. */
function useSlidingRows(rows: Map<number, HTMLTableRowElement>) {
    const tops = useRef(new Map<number, number>());
    useLayoutEffect(() => {
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const next = new Map<number, number>();
        rows.forEach((row, id) => {
            const top = row.offsetTop;
            const before = tops.current.get(id);
            if (!still && before !== undefined && before !== top) {
                row.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], {
                    duration: 180,
                    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                });
            }
            next.set(id, top);
        });
        tops.current = next;
    });
}

export default function Categories({ categories, site }: CategoriesProps) {
    const hintId = useId();
    const [query, setQuery] = useState('');
    const [editing, setEditing] = useState<Editing>(null);
    const [deleting, setDeleting] = useState<CategoryRow | null>(null);
    // The order on screen while a move is dragged or saving; the server's order otherwise.
    const [order, setOrder] = useState<number[] | null>(null);
    const [draggingId, setDraggingId] = useState<number | null>(null);
    const [announcement, setAnnouncement] = useState('');
    const rowRefs = useRef(new Map<number, HTMLTableRowElement>());
    const handleRefs = useRef(new Map<number, HTMLButtonElement>());
    const drag = useRef<{ id: number; from: number; ids: number[] } | null>(null);
    const focusAfterMove = useRef<number | null>(null);
    const saving = useRef(0);

    const byId = new Map(categories.map((category) => [category.id, category]));
    const rows = (order ?? categories.map((category) => category.id))
        .map((id) => byId.get(id))
        .filter((category): category is CategoryRow => category !== undefined);
    const term = query.trim().toLowerCase();
    const visible = term
        ? rows.filter((category) => category.name.toLowerCase().includes(term) || category.slug.includes(term))
        : rows;
    const reorderable = !term;
    const only = categories.length === 1;

    useSlidingRows(rowRefs.current);
    useLayoutEffect(() => {
        if (focusAfterMove.current === null) return;
        handleRefs.current.get(focusAfterMove.current)?.focus();
        focusAfterMove.current = null;
    });

    const save = (id: number, ids: number[]) => {
        const index = ids.indexOf(id);
        const name = byId.get(id)?.name ?? 'Kategori';
        setOrder(ids);
        const request = ++saving.current;
        router.put(
            `/articles/categories/${id}/position`,
            { position: index + 1 },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    if (request === saving.current) {
                        setAnnouncement(`${name} dipindah ke urutan ${index + 1} dari ${ids.length}.`);
                    }
                },
                onError: () => {
                    if (request === saving.current) {
                        setOrder(null);
                        setAnnouncement(`Gagal memindahkan urutan ${name}.`);
                    }
                },
                // A quicker second move replaces this one; only the last puts the server's order back on screen.
                onFinish: () => {
                    if (request === saving.current) setOrder(null);
                },
            },
        );
    };

    const startDrag = (event: PointerEvent<HTMLButtonElement>, id: number) => {
        if (!reorderable || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const ids = rows.map((category) => category.id);
        drag.current = { id, from: ids.indexOf(id), ids };
        setOrder(ids);
        setDraggingId(id);
    };

    const moveDrag = (event: PointerEvent<HTMLButtonElement>) => {
        const current = drag.current;
        const table = rowRefs.current.get(current?.id ?? -1)?.closest('table');
        if (!current || !table) return;
        // Rows are measured from the table: offsetTop ignores the slide animation, so the drop point never jitters.
        const y = event.clientY - table.getBoundingClientRect().top;
        const others = current.ids.filter((id) => id !== current.id);
        const index = others.filter((id) => {
            const other = rowRefs.current.get(id);
            return other ? y > other.offsetTop + other.offsetHeight / 2 : false;
        }).length;
        const ids = [...others.slice(0, index), current.id, ...others.slice(index)];
        if (ids.join() !== current.ids.join()) {
            current.ids = ids;
            setOrder(ids);
        }
    };

    const endDrag = (cancelled: boolean) => {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        setDraggingId(null);
        if (cancelled || current.ids.indexOf(current.id) === current.from) {
            setOrder(null);
            return;
        }
        save(current.id, current.ids);
    };

    const moveWithKeys = (event: KeyboardEvent<HTMLButtonElement>, id: number) => {
        if (!reorderable) return;
        const ids = rows.map((category) => category.id);
        const from = ids.indexOf(id);
        const to = { ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: ids.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        if (to < 0 || to >= ids.length || to === from) return;
        const next = ids.filter((other) => other !== id);
        next.splice(to, 0, id);
        focusAfterMove.current = id;
        save(id, next);
    };

    const removing = deleting ? deleteCopy(deleting, only) : null;

    return (
        <>
            <PageHeader
                breadcrumbs={[{ label: 'Berita', href: '/articles' }, { label: 'Kategori' }]}
                title="Kategori berita"
                description="Setiap kategori punya halaman sendiri di situs, lengkap dengan judul dan deskripsi untuk Google"
                actions={
                    <button type="button" className={primaryButtonClass} onClick={() => setEditing({})}>
                        <IconPlus />
                        Kategori baru
                    </button>
                }
            />

            <Panel bodyClassName="p-0">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 sm:px-5">
                    <p className="text-sm text-neutral-500" aria-live="polite">
                        {term ? `${visible.length} dari ${rows.length} kategori` : `${rows.length} kategori`}
                    </p>
                    <div role="search" className="relative w-full sm:w-64">
                        <label htmlFor={`${hintId}-search`} className="sr-only">
                            Cari kategori
                        </label>
                        <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-400" />
                        <input
                            id={`${hintId}-search`}
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Cari nama atau slug"
                            className={`${inputClass} pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden`}
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery('')}
                                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                <IconClose className="size-3.5" />
                                <span className="sr-only">Hapus pencarian</span>
                            </button>
                        )}
                    </div>
                </div>

                {visible.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
                        <span className="flex size-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                            <IconSearch className="size-5" />
                        </span>
                        <div>
                            <p className="text-sm font-medium text-ink">Tidak ada kategori yang cocok</p>
                            <p className="mt-0.5 text-sm text-neutral-500">Coba kata lain, atau hapus pencarian.</p>
                        </div>
                        <button type="button" className={buttonClass} onClick={() => setQuery('')}>
                            Hapus pencarian
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-0 text-left text-sm">
                            <caption className="sr-only">Kategori berita, dalam urutan tampil di situs</caption>
                            <thead>
                                <tr className="[&>th]:border-b [&>th]:border-ink/8 [&>th]:bg-canvas/90 [&>th]:py-2.5 [&>th]:text-xs [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-neutral-500">
                                    <th scope="col" className="w-12 pr-1 pl-3 sm:pl-4">
                                        <span className="sr-only">Urutan</span>
                                    </th>
                                    <th scope="col" className="px-3">
                                        Nama
                                    </th>
                                    <th scope="col" className="hidden px-3 md:table-cell">
                                        Slug
                                    </th>
                                    <th scope="col" className="px-3 text-right">
                                        Berita
                                    </th>
                                    <th scope="col" className="hidden px-3 lg:table-cell">
                                        Diperbarui
                                    </th>
                                    <th scope="col" className="w-14 pr-3 pl-1 sm:pr-4">
                                        <span className="sr-only">Aksi</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((category, index) => {
                                    const dragging = category.id === draggingId;
                                    return (
                                        <tr
                                            key={category.id}
                                            ref={(row) => {
                                                if (row) rowRefs.current.set(category.id, row);
                                                else rowRefs.current.delete(category.id);
                                            }}
                                            className={`group [&>td]:border-b [&>td]:border-neutral-100 [&>td]:py-3 [&>td]:transition-colors [&>td]:duration-100 [&:last-child>td]:border-b-0 ${
                                                dragging ? '[&>td]:bg-neutral-100/80' : 'hover:[&>td]:bg-neutral-50/80'
                                            }`}
                                        >
                                            <td className="pr-1 pl-3 sm:pl-4">
                                                <button
                                                    ref={(handle) => {
                                                        if (handle) handleRefs.current.set(category.id, handle);
                                                        else handleRefs.current.delete(category.id);
                                                    }}
                                                    type="button"
                                                    disabled={!reorderable}
                                                    onPointerDown={(event) => startDrag(event, category.id)}
                                                    onPointerMove={moveDrag}
                                                    onPointerUp={() => endDrag(false)}
                                                    onPointerCancel={() => endDrag(true)}
                                                    onKeyDown={(event) => moveWithKeys(event, category.id)}
                                                    aria-describedby={hintId}
                                                    className={`flex size-8 touch-none items-center justify-center rounded-lg text-neutral-400 transition-colors duration-150 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-30 ${
                                                        dragging
                                                            ? 'cursor-grabbing bg-neutral-100 text-ink'
                                                            : 'cursor-grab'
                                                    }`}
                                                >
                                                    <IconGrip />
                                                    <span className="sr-only">
                                                        Urutan {category.name}: {index + 1} dari {visible.length}
                                                    </span>
                                                </button>
                                            </td>
                                            <td className="w-full max-w-0 px-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditing({ category })}
                                                    className="block max-w-full truncate rounded text-left font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                                >
                                                    {category.name}
                                                    <span className="sr-only"> (ubah)</span>
                                                </button>
                                                <p className="mt-0.5 truncate text-xs text-neutral-500">
                                                    {category.pageDescription}
                                                </p>
                                            </td>
                                            <td className="hidden px-3 whitespace-nowrap md:table-cell">
                                                <a
                                                    href={category.path}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 rounded text-neutral-600 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                                >
                                                    {category.slug}
                                                    <IconExternal className="size-3.5 text-neutral-400" />
                                                    <span className="sr-only">(buka halaman di tab baru)</span>
                                                </a>
                                            </td>
                                            <td className="px-3 text-right whitespace-nowrap">
                                                {category.articleCount > 0 ? (
                                                    <Link
                                                        href={`/articles?category=${category.id}`}
                                                        className="inline-flex min-w-7 justify-center rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600 tabular-nums transition-colors duration-150 hover:bg-neutral-200 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                                    >
                                                        {category.articleCount}
                                                        <span className="sr-only"> berita di {category.name}</span>
                                                    </Link>
                                                ) : (
                                                    <span className="inline-flex min-w-7 justify-center text-xs text-neutral-500 tabular-nums">
                                                        0
                                                    </span>
                                                )}
                                            </td>
                                            <td className="hidden px-3 text-xs whitespace-nowrap text-neutral-500 lg:table-cell">
                                                {formatTimestamp(category.updatedAt)}
                                            </td>
                                            <td className="pr-3 pl-1 text-right sm:pr-4">
                                                <ActionMenu
                                                    label={`Aksi untuk ${category.name}`}
                                                    actions={[
                                                        {
                                                            label: 'Ubah',
                                                            icon: IconPencil,
                                                            onSelect: () => setEditing({ category }),
                                                        },
                                                        {
                                                            label: 'Lihat di situs',
                                                            icon: IconExternal,
                                                            href: category.path,
                                                            external: true,
                                                        },
                                                        ...(category.articleCount > 0
                                                            ? [
                                                                  {
                                                                      label: 'Lihat beritanya',
                                                                      icon: IconNews,
                                                                      href: `/articles?category=${category.id}`,
                                                                  },
                                                              ]
                                                            : []),
                                                        {
                                                            label: 'Hapus',
                                                            icon: IconTrash,
                                                            tone: 'danger' as const,
                                                            onSelect: () => setDeleting(category),
                                                        },
                                                    ]}
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <p id={hintId} className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-500 sm:px-5">
                    {reorderable
                        ? 'Seret ⠿ untuk mengubah urutan, atau pilih lalu tekan panah atas/bawah. Urutan ini dipakai di tombol saring halaman Berita dan pilihan kategori saat menulis berita.'
                        : 'Kosongkan pencarian untuk mengubah urutan.'}
                </p>
                <p role="status" className="sr-only">
                    {announcement}
                </p>
            </Panel>

            <Modal
                open={editing !== null}
                onClose={() => setEditing(null)}
                title={editing?.category ? 'Ubah kategori' : 'Kategori baru'}
                description={
                    editing?.category
                        ? `${editing.category.articleCount} berita di kategori ini.`
                        : 'Kategori langsung punya halamannya sendiri; halaman itu masuk sitemap setelah ada berita yang terbit.'
                }
                icon={<IconTag className="size-5" />}
            >
                {editing && <CategoryForm category={editing.category} site={site} onDone={() => setEditing(null)} />}
            </Modal>

            <Modal
                open={deleting !== null}
                onClose={() => setDeleting(null)}
                title={removing?.title ?? ''}
                description={removing?.description}
                tone="danger"
                icon={<IconTrash className="size-5" />}
                size="sm"
            >
                {deleting && <DeleteCategory category={deleting} only={only} onDone={() => setDeleting(null)} />}
            </Modal>
        </>
    );
}

Categories.layout = layout;
