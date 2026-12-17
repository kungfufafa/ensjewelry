import { Link, router } from '@inertiajs/react';
import { type ReactNode, useEffect, useId, useState } from 'react';

import { ActionMenu, type MenuAction } from '@/components/analytics/ActionMenu';
import { layout } from '@/components/analytics/AnalyticsLayout';
import { Modal, ModalBody, ModalFooter } from '@/components/analytics/Modal';
import {
    IconArrowDown,
    IconArrowUp,
    IconChevronLeft,
    IconChevronRight,
    IconClose,
    IconExternal,
    IconEye,
    IconNews,
    IconPencil,
    IconPlus,
    IconSearch,
    IconTag,
    IconTrash,
} from '@/components/analytics/icons';
import {
    Badge,
    PageHeader,
    Panel,
    buttonClass,
    dangerButtonClass,
    inputClass,
    primaryButtonClass,
    selectClass,
} from '@/components/analytics/ui';
import { formatRelative, formatTimestamp } from '@/lib/analytics-format';
import type { Paginator } from '@/types/analytics';
import type { ArticleFilters, ArticleRow, ArticleSort, ArticlesIndexProps, SortDirection } from '@/types/articles';

const TONES = { draft: 'neutral', scheduled: 'brand', published: 'green' } as const;

const NO_FILTERS: ArticleFilters = { search: null, status: null, category: null, sort: null, dir: null };

/** What the server sorts by when the list's address names nothing (src/http/handlers/articles.rs). */
const DEFAULT_SORT: { sort: ArticleSort; dir: SortDirection } = { sort: 'updated_at', dir: 'desc' };

const SEARCH_DELAY_MS = 350;

function query(filters: ArticleFilters): Record<string, string> {
    const query: Record<string, string> = {};
    if (filters.search) query.search = filters.search;
    if (filters.status) query.status = filters.status;
    if (filters.category) query.category = String(filters.category);
    if (filters.sort) query.sort = filters.sort;
    if (filters.dir) query.dir = filters.dir;
    return query;
}

function publishedText(article: ArticleRow): string {
    if (article.publication === 'draft' || !article.publishedAt) return `Disimpan ${formatRelative(article.updatedAt)}`;
    return `${article.publication === 'scheduled' ? 'Tayang' : 'Terbit'} ${formatTimestamp(article.publishedAt)}`;
}

export default function Articles({ articles, filters, tabs, categories }: ArticlesIndexProps) {
    const id = useId();
    const [search, setSearch] = useState(filters.search ?? '');
    const [loading, setLoading] = useState(false);
    const [deleting, setDeleting] = useState<ArticleRow | null>(null);

    useEffect(() => {
        setSearch(filters.search ?? '');
    }, [filters.search]);

    const visit = (next: ArticleFilters) =>
        router.get('/articles', query(next), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });

    // The list follows the search box as the editor types, once they pause.
    useEffect(() => {
        const term = search.trim();
        if (term === (filters.search ?? '')) return;
        const timer = window.setTimeout(() => visit({ ...filters, search: term || null }), SEARCH_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [search, filters]);

    const clear = (next: Partial<ArticleFilters>) => {
        if ('search' in next) setSearch('');
        visit({ ...filters, ...next });
    };

    const sorted = { sort: filters.sort ?? DEFAULT_SORT.sort, dir: filters.dir ?? DEFAULT_SORT.dir };
    const sortBy = (column: ArticleSort) => {
        const dir: SortDirection =
            sorted.sort === column ? (sorted.dir === 'asc' ? 'desc' : 'asc') : column === 'title' ? 'asc' : 'desc';
        const isDefault = column === DEFAULT_SORT.sort && dir === DEFAULT_SORT.dir;
        visit({ ...filters, sort: isDefault ? null : column, dir: isDefault ? null : dir });
    };

    const category = categories.find((choice) => choice.value === filters.category);
    const filtered = Boolean(filters.search || filters.status || filters.category);
    const rows = articles.data;

    return (
        <>
            <PageHeader
                title="Berita"
                description="Kabar toko, promo, acara, dan koleksi baru yang tampil di situs"
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link href="/articles/categories" className={buttonClass}>
                            <IconTag />
                            Kategori
                        </Link>
                        <Link href="/articles/create" className={primaryButtonClass}>
                            <IconPlus />
                            Tulis berita
                        </Link>
                    </div>
                }
            />

            <Panel bodyClassName="p-0">
                <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <nav
                            aria-label="Saring menurut status"
                            className="inline-flex flex-wrap gap-0.5 rounded-xl bg-well p-1 ring-1 ring-ink/[0.05] ring-inset"
                        >
                            {tabs.map((tab) => {
                                const current = tab.value === filters.status;
                                return (
                                    <button
                                        key={tab.value ?? 'all'}
                                        type="button"
                                        aria-current={current ? 'page' : undefined}
                                        onClick={() => visit({ ...filters, status: tab.value })}
                                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ink ${
                                            current
                                                ? 'bg-white font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-ink/[0.06]'
                                                : 'text-ink-secondary hover:text-ink'
                                        }`}
                                    >
                                        {tab.label}
                                        <span className="text-xs font-normal text-ink-muted tabular-nums">
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </nav>

                        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                            <label htmlFor={`${id}-category`} className="sr-only">
                                Saring menurut kategori
                            </label>
                            <select
                                id={`${id}-category`}
                                value={filters.category ?? ''}
                                onChange={(event) =>
                                    visit({
                                        ...filters,
                                        category: event.target.value ? Number(event.target.value) : null,
                                    })
                                }
                                className={`${selectClass} flex-1 sm:w-44 sm:flex-none`}
                            >
                                <option value="">Semua kategori</option>
                                {categories.map((choice) => (
                                    <option key={choice.value} value={choice.value}>
                                        {choice.label}
                                    </option>
                                ))}
                            </select>
                            <div role="search" className="relative w-full sm:w-64">
                                <label htmlFor={`${id}-search`} className="sr-only">
                                    Cari judul berita
                                </label>
                                <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-400" />
                                <input
                                    id={`${id}-search`}
                                    type="search"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') visit({ ...filters, search: search.trim() || null });
                                    }}
                                    maxLength={100}
                                    placeholder="Cari judul"
                                    className={`${inputClass} pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden`}
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => clear({ search: null })}
                                        className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                    >
                                        <IconClose className="size-3.5" />
                                        <span className="sr-only">Hapus pencarian</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {(category || filters.search) && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-neutral-500">Filter aktif:</span>
                            {category && (
                                <FilterChip
                                    onRemove={() => clear({ category: null })}
                                    label={`Kategori: ${category.label}`}
                                />
                            )}
                            {filters.search && (
                                <FilterChip
                                    onRemove={() => clear({ search: null })}
                                    label={`Judul: "${filters.search}"`}
                                />
                            )}
                            <button
                                type="button"
                                onClick={() => clear({ search: null, category: null })}
                                className="rounded px-1 font-medium text-neutral-600 underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                Hapus semua
                            </button>
                        </div>
                    )}
                </div>

                {rows.length === 0 ? (
                    <EmptyList
                        filtered={filtered}
                        beyondLastPage={articles.current_page > 1}
                        firstPageHref={articles.first_page_url}
                        onClear={() => {
                            setSearch('');
                            visit({ ...NO_FILTERS, sort: filters.sort, dir: filters.dir });
                        }}
                    />
                ) : (
                    <div
                        className={`overflow-x-auto transition-opacity duration-150 ${loading ? 'opacity-60' : ''}`}
                        aria-busy={loading}
                    >
                        <table className="w-full border-separate border-spacing-0 text-left text-sm">
                            <caption className="sr-only">Daftar berita</caption>
                            <thead>
                                <tr className="[&>th]:border-b [&>th]:border-ink/8 [&>th]:bg-canvas/90 [&>th]:py-2.5 [&>th]:text-xs [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-neutral-500">
                                    <th scope="col" className="hidden w-24 pr-0 pl-4 sm:table-cell sm:pl-5">
                                        <span className="sr-only">Sampul</span>
                                    </th>
                                    <SortableHeader
                                        label="Judul"
                                        column="title"
                                        sorted={sorted}
                                        onSort={sortBy}
                                        className="pr-3 pl-4 sm:pl-3"
                                    />
                                    <th scope="col" className="hidden px-3 lg:table-cell">
                                        Kategori
                                    </th>
                                    <th scope="col" className="px-3">
                                        Status
                                    </th>
                                    <SortableHeader
                                        label="Terbit"
                                        column="published_at"
                                        sorted={sorted}
                                        onSort={sortBy}
                                        className="hidden px-3 lg:table-cell"
                                    />
                                    <SortableHeader
                                        label="Diperbarui"
                                        column="updated_at"
                                        sorted={sorted}
                                        onSort={sortBy}
                                        className="hidden px-3 xl:table-cell"
                                    />
                                    <th scope="col" className="hidden px-3 xl:table-cell">
                                        Penulis
                                    </th>
                                    <th scope="col" className="w-14 pr-3 pl-1 sm:pr-4">
                                        <span className="sr-only">Aksi</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((article) => (
                                    <ArticleItem
                                        key={article.id}
                                        article={article}
                                        onDelete={() => setDeleting(article)}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {rows.length > 0 && <Footer paginator={articles} />}
            </Panel>

            <Modal
                open={deleting !== null}
                onClose={() => setDeleting(null)}
                title={deleting ? `Hapus berita "${deleting.title}"?` : ''}
                description="Berita dan foto sampulnya hilang dari situs dan tidak bisa dikembalikan. Bila hanya ingin menyembunyikannya, ubah statusnya menjadi Draf."
                tone="danger"
                icon={<IconTrash className="size-5" />}
                size="sm"
            >
                {deleting && <DeleteArticle article={deleting} onDone={() => setDeleting(null)} />}
            </Modal>
        </>
    );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
    return (
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-neutral-100 pr-1 pl-2.5 text-neutral-600">
            {label}
            <button
                type="button"
                onClick={onRemove}
                className="flex size-4 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-200 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
            >
                <IconClose className="size-3" />
                <span className="sr-only">Hapus filter {label}</span>
            </button>
        </span>
    );
}

function SortableHeader({
    label,
    column,
    sorted,
    onSort,
    className,
}: {
    label: string;
    column: ArticleSort;
    sorted: { sort: ArticleSort; dir: SortDirection };
    onSort: (column: ArticleSort) => void;
    className: string;
}) {
    const active = sorted.sort === column;
    return (
        <th
            scope="col"
            aria-sort={active ? (sorted.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
            className={className}
        >
            <button
                type="button"
                onClick={() => onSort(column)}
                className={`group/sort inline-flex items-center gap-1 rounded transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                    active ? 'text-ink' : ''
                }`}
            >
                {label}
                {active && sorted.dir === 'asc' ? (
                    <IconArrowUp className="size-3" />
                ) : (
                    <IconArrowDown
                        className={`size-3 ${active ? '' : 'opacity-0 transition-opacity group-hover/sort:opacity-50'}`}
                    />
                )}
            </button>
        </th>
    );
}

function ArticleItem({ article, onDelete }: { article: ArticleRow; onDelete: () => void }) {
    const edit = `/articles/${article.id}/edit`;
    const live = article.publication === 'published';
    const actions: MenuAction[] = [
        { label: 'Ubah', icon: IconPencil, href: edit },
        live
            ? { label: 'Lihat di situs', icon: IconExternal, href: article.url, external: true }
            : { label: 'Pratinjau', icon: IconEye, href: article.previewUrl, external: true },
        { label: 'Hapus', icon: IconTrash, tone: 'danger', onSelect: onDelete },
    ];

    return (
        <tr className="group relative [&:last-child>td]:border-b-0 [&>td]:border-b [&>td]:border-neutral-100 [&>td]:py-3 [&>td]:transition-colors [&>td]:duration-100 hover:[&>td]:bg-neutral-50/80">
            <td className="hidden pr-0 pl-4 sm:table-cell sm:pl-5">
                {article.thumbnail ? (
                    <img
                        src={article.thumbnail}
                        alt=""
                        loading="lazy"
                        width={80}
                        height={45}
                        className="aspect-video w-20 rounded-md bg-neutral-100 object-cover"
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="flex aspect-video w-20 items-center justify-center rounded-md bg-neutral-100 text-neutral-300"
                    >
                        <IconNews className="size-5" />
                    </span>
                )}
            </td>
            <td className="w-full max-w-0 pr-3 pl-4 sm:pl-3">
                <Link
                    href={edit}
                    className="line-clamp-2 font-medium text-ink after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ink"
                >
                    {article.title}
                </Link>
                <p className="mt-0.5 truncate text-xs text-neutral-500 lg:hidden">
                    {article.category} · {publishedText(article)}
                </p>
            </td>
            <td className="hidden px-3 whitespace-nowrap text-neutral-600 lg:table-cell">{article.category}</td>
            <td className="px-3 whitespace-nowrap">
                <Badge tone={TONES[article.publication]}>{article.publicationLabel}</Badge>
            </td>
            <td className="hidden px-3 text-xs whitespace-nowrap text-neutral-600 tabular-nums lg:table-cell">
                {article.publishedAt && article.publication !== 'draft' ? (
                    <span className={article.publication === 'scheduled' ? 'text-orange-800' : ''}>
                        {formatTimestamp(article.publishedAt)}
                    </span>
                ) : (
                    <span className="text-neutral-400">—</span>
                )}
            </td>
            <td
                className="hidden px-3 text-xs whitespace-nowrap text-neutral-500 xl:table-cell"
                title={formatTimestamp(article.updatedAt)}
            >
                {formatRelative(article.updatedAt)}
            </td>
            <td className="hidden max-w-40 truncate px-3 text-xs text-neutral-600 xl:table-cell">
                {article.author ?? <span className="text-neutral-400">—</span>}
            </td>
            <td className="relative z-10 pr-3 pl-1 text-right sm:pr-4">
                <ActionMenu label={`Aksi untuk ${article.title}`} actions={actions} />
            </td>
        </tr>
    );
}

function EmptyList({
    filtered,
    beyondLastPage,
    firstPageHref,
    onClear,
}: {
    filtered: boolean;
    beyondLastPage: boolean;
    firstPageHref: string;
    onClear: () => void;
}) {
    let content: { icon: ReactNode; title: string; text: string; action: ReactNode };
    if (beyondLastPage) {
        content = {
            icon: <IconNews className="size-5" />,
            title: 'Halaman ini kosong',
            text: 'Berita di halaman ini sudah tidak ada.',
            action: (
                <Link href={firstPageHref} className={buttonClass}>
                    Ke halaman pertama
                </Link>
            ),
        };
    } else if (filtered) {
        content = {
            icon: <IconSearch className="size-5" />,
            title: 'Tidak ada berita yang cocok',
            text: 'Coba kata atau kategori lain, atau hapus filternya.',
            action: (
                <button type="button" className={buttonClass} onClick={onClear}>
                    Hapus filter
                </button>
            ),
        };
    } else {
        content = {
            icon: <IconNews className="size-5" />,
            title: 'Belum ada berita',
            text: 'Tulis yang pertama: promo, acara di store, atau koleksi yang baru datang.',
            action: (
                <Link href="/articles/create" className={primaryButtonClass}>
                    <IconPlus />
                    Tulis berita
                </Link>
            ),
        };
    }

    return (
        <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                {content.icon}
            </span>
            <div>
                <p className="text-sm font-medium text-ink">{content.title}</p>
                <p className="mt-0.5 text-sm text-neutral-500">{content.text}</p>
            </div>
            {content.action}
        </div>
    );
}

function Footer({ paginator }: { paginator: Paginator<ArticleRow> }) {
    return (
        <nav
            aria-label="Halaman daftar berita"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-4 py-3 text-sm sm:px-5"
        >
            <p className="text-neutral-500 tabular-nums">
                {paginator.total > paginator.data.length
                    ? `Menampilkan ${paginator.from}–${paginator.to} dari ${paginator.total} berita`
                    : `${paginator.total} berita`}
            </p>
            {paginator.last_page > 1 && (
                <div className="flex items-center gap-2">
                    <PageLink href={paginator.prev_page_url} label="Sebelumnya">
                        <IconChevronLeft />
                    </PageLink>
                    <span className="text-xs text-neutral-500 tabular-nums">
                        Halaman {paginator.current_page} dari {paginator.last_page}
                    </span>
                    <PageLink href={paginator.next_page_url} label="Berikutnya">
                        <IconChevronRight />
                    </PageLink>
                </div>
            )}
        </nav>
    );
}

function PageLink({ href, label, children }: { href: string | null; label: string; children: ReactNode }) {
    if (!href) {
        return (
            <span aria-disabled="true" className={`${buttonClass} pointer-events-none size-9 px-0 opacity-40`}>
                {children}
                <span className="sr-only">{label}</span>
            </span>
        );
    }
    return (
        <Link href={href} preserveScroll className={`${buttonClass} size-9 px-0`}>
            {children}
            <span className="sr-only">{label}</span>
        </Link>
    );
}

function DeleteArticle({ article, onDone }: { article: ArticleRow; onDone: () => void }) {
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const destroy = () =>
        router.delete(`/articles/${article.id}`, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: (page) => {
                if ((page.props as { status?: string }).status === 'Sesi berakhir. Coba lagi.') return;
                onDone();
            },
            onError: () => setError('Berita ini tidak bisa dihapus. Muat ulang halaman lalu coba lagi.'),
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

Articles.layout = layout;
