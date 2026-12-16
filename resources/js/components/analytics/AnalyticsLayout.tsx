import { Form, Link, router, usePage } from '@inertiajs/react';
import { type ComponentType, type ReactNode, type SVGProps, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { supportsPopover } from '@/lib/popover';
import type { PermissionName } from '@/types/analytics';

import { useReportQuery } from './filters';
import {
    IconAcquisition,
    IconArrowUpRight,
    IconAudience,
    IconBehavior,
    IconChevronDown,
    IconChevronRight,
    IconChevronsLeft,
    IconChevronsRight,
    IconClose,
    IconConversions,
    IconHome,
    IconLogout,
    IconMenu,
    IconNews,
    IconRealtime,
    IconSettings,
    IconSparkle,
    IconTag,
    IconUsers,
    IconVisitors,
} from './icons';

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

interface NavItem {
    href: string;
    label: string;
    icon: IconComponent;
    permission?: PermissionName;
    exact?: boolean;
    /** Report pages share the global filters, so their links carry the current period and segment. */
    report?: boolean;
}

const PRIMARY_ITEMS: NavItem[] = [
    {
        href: '/analytics',
        label: 'Ringkasan',
        icon: IconHome,
        exact: true,
        report: true,
        permission: 'analytics.view',
    },
    {
        href: '/analytics/realtime',
        label: 'Saat ini',
        icon: IconRealtime,
        permission: 'analytics.view',
    },
];

// Five reports side by side, none a part of another, so they list as equals.
const REPORT_ITEMS: NavItem[] = [
    {
        href: '/analytics/visitors',
        label: 'Pengunjung',
        icon: IconVisitors,
        report: true,
        permission: 'analytics.view',
    },
    {
        href: '/analytics/acquisition',
        label: 'Akuisisi',
        icon: IconAcquisition,
        report: true,
        permission: 'analytics.view',
    },
    {
        href: '/analytics/behavior',
        label: 'Perilaku',
        icon: IconBehavior,
        report: true,
        permission: 'analytics.view',
    },
    {
        href: '/analytics/audience',
        label: 'Audiens',
        icon: IconAudience,
        report: true,
        permission: 'analytics.view',
    },
    {
        href: '/analytics/conversions',
        label: 'Konversi',
        icon: IconConversions,
        report: true,
        permission: 'analytics.view',
    },
];

const MANAGE_ITEMS: NavItem[] = [
    {
        href: '/articles',
        label: 'Berita',
        icon: IconNews,
        permission: 'news.manage',
    },
    {
        href: '/articles/categories',
        label: 'Kategori berita',
        icon: IconTag,
        permission: 'news.manage',
    },
    {
        href: '/seasons',
        label: 'Tema musiman',
        icon: IconSparkle,
        permission: 'seasons.manage',
    },
    {
        href: '/users',
        label: 'Pengguna',
        icon: IconUsers,
        permission: 'users.manage',
    },
    {
        href: '/analytics/settings',
        label: 'Pengaturan',
        icon: IconSettings,
        permission: 'analytics.view',
    },
];

const ALL_NAV: NavItem[] = [...PRIMARY_ITEMS, ...REPORT_ITEMS, ...MANAGE_ITEMS];

const SIDEBAR_STORAGE_KEY = 'ens_sidebar_collapsed';

function matches(item: NavItem, path: string): boolean {
    return item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
}

/** The most specific link that leads to the page, so /articles/categories lights up its own item, not Berita. */
function activeHref(items: NavItem[], path: string): string | undefined {
    return items
        .filter((item) => matches(item, path))
        .reduce<NavItem | undefined>(
            (best, item) => (!best || item.href.length > best.href.length ? item : best),
            undefined,
        )?.href;
}

type RailTooltipHandler = (label: string | null, element?: HTMLElement) => void;

function Brand({
    home,
    collapsed = false,
    onTooltip,
}: {
    home: string;
    collapsed?: boolean;
    onTooltip?: RailTooltipHandler;
}) {
    return (
        <Link
            href={home}
            aria-label={collapsed ? "En's Collections" : undefined}
            onMouseEnter={collapsed ? (e) => onTooltip?.("En's Collections", e.currentTarget) : undefined}
            onMouseLeave={collapsed ? () => onTooltip?.(null) : undefined}
            onFocus={collapsed ? (e) => onTooltip?.("En's Collections", e.currentTarget) : undefined}
            onBlur={collapsed ? () => onTooltip?.(null) : undefined}
            className={`flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-ink ${
                collapsed ? 'size-9 justify-center' : 'min-w-0'
            }`}
        >
            <img src="/ens/logo-ring.webp" alt="" width={26} height={34} className="h-8 w-auto shrink-0" />
            {!collapsed && (
                <span className="truncate text-base font-medium leading-none text-ink">En&apos;s Collections</span>
            )}
        </Link>
    );
}

function NavLink({
    item,
    active,
    collapsed,
    reportQuery,
    onTooltip,
}: {
    item: NavItem;
    active: boolean;
    collapsed: boolean;
    reportQuery: string;
    onTooltip?: RailTooltipHandler;
}) {
    const Icon = item.icon;
    return (
        <Link
            href={item.report ? item.href + reportQuery : item.href}
            aria-current={active ? 'page' : undefined}
            aria-label={collapsed ? item.label : undefined}
            onMouseEnter={collapsed ? (e) => onTooltip?.(item.label, e.currentTarget) : undefined}
            onMouseLeave={collapsed ? () => onTooltip?.(null) : undefined}
            onFocus={collapsed ? (e) => onTooltip?.(item.label, e.currentTarget) : undefined}
            onBlur={collapsed ? () => onTooltip?.(null) : undefined}
            className={`group relative flex items-center rounded-lg text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink ${
                collapsed ? 'mx-auto size-9 justify-center' : 'h-9 gap-2 px-3'
            } ${
                active
                    ? 'bg-well font-medium text-ink ring-1 ring-ink/[0.08] ring-inset'
                    : 'text-ink-secondary hover:bg-canvas hover:text-ink'
            }`}
        >
            <Icon
                className={`size-4 shrink-0 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    active ? 'text-ink' : 'text-ink-muted group-hover:text-ink'
                }`}
            />
            {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
            {active && (
                <span
                    aria-hidden="true"
                    className={
                        collapsed
                            ? 'absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand'
                            : 'size-1.5 shrink-0 rounded-full bg-brand'
                    }
                />
            )}
        </Link>
    );
}

function SectionHeading({ label, open, onToggle }: { label: string; open: boolean; onToggle: () => void }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="mb-2 flex w-full items-center justify-between rounded-lg px-3 py-1 text-xs font-medium text-ink-muted transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
        >
            <span>{label}</span>
            <IconChevronDown
                className={`size-3.5 text-ink-muted transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    open ? '' : '-rotate-90'
                }`}
            />
        </button>
    );
}

function Navigation({
    path,
    permissions,
    collapsed = false,
    onTooltip,
}: {
    path: string;
    permissions: PermissionName[];
    collapsed?: boolean;
    onTooltip?: RailTooltipHandler;
}) {
    const reportQuery = useReportQuery();
    const [reportsOpen, setReportsOpen] = useState(true);
    const [manageOpen, setManageOpen] = useState(true);

    const has = (permission?: PermissionName) => !permission || permissions.includes(permission);
    const primary = PRIMARY_ITEMS.filter((item) => has(item.permission));
    const canViewAnalytics = has('analytics.view');
    const manage = MANAGE_ITEMS.filter((item) => has(item.permission));

    const visibleItems = [...primary, ...(canViewAnalytics ? REPORT_ITEMS : []), ...manage];
    const current = activeHref(visibleItems, path);

    if (visibleItems.length === 0) {
        const accountActive = path === '/account';
        return (
            <nav aria-label="Navigasi dasbor" className="flex flex-col gap-1">
                <NavLink
                    item={{ href: '/account', label: 'Akun', icon: IconUsers }}
                    active={accountActive}
                    collapsed={collapsed}
                    reportQuery=""
                    onTooltip={onTooltip}
                />
            </nav>
        );
    }

    return (
        <nav aria-label="Navigasi dasbor" className="flex flex-col">
            {primary.length > 0 && (
                <div className="flex flex-col gap-1">
                    {primary.map((item) => (
                        <NavLink
                            key={item.href}
                            item={item}
                            active={item.href === current}
                            collapsed={collapsed}
                            reportQuery={reportQuery}
                            onTooltip={onTooltip}
                        />
                    ))}
                </div>
            )}

            {canViewAnalytics && (
                <div className={collapsed ? 'flex flex-col gap-1' : 'mt-6 flex flex-col'}>
                    {collapsed && primary.length > 0 && (
                        <span aria-hidden="true" className="mx-auto my-2 block h-px w-6 bg-ink/[0.10]" />
                    )}
                    {!collapsed && (
                        <SectionHeading
                            label="Laporan"
                            open={reportsOpen}
                            onToggle={() => setReportsOpen((prev) => !prev)}
                        />
                    )}
                    {(collapsed || reportsOpen) && (
                        <div className="flex flex-col gap-1">
                            {REPORT_ITEMS.map((item) => (
                                <NavLink
                                    key={item.href}
                                    item={item}
                                    active={item.href === current}
                                    collapsed={collapsed}
                                    reportQuery={reportQuery}
                                    onTooltip={onTooltip}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}

            {manage.length > 0 && (
                <div className={collapsed ? 'flex flex-col gap-1' : 'mt-6 flex flex-col'}>
                    {collapsed && (primary.length > 0 || canViewAnalytics) && (
                        <span aria-hidden="true" className="mx-auto my-2 block h-px w-6 bg-ink/[0.10]" />
                    )}
                    {!collapsed && (
                        <SectionHeading
                            label="Kelola"
                            open={manageOpen}
                            onToggle={() => setManageOpen((prev) => !prev)}
                        />
                    )}
                    {(collapsed || manageOpen) && (
                        <div className="flex flex-col gap-1">
                            {manage.map((item) => (
                                <NavLink
                                    key={item.href}
                                    item={item}
                                    active={item.href === current}
                                    collapsed={collapsed}
                                    reportQuery={reportQuery}
                                    onTooltip={onTooltip}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </nav>
    );
}

function UserMenu({
    path,
    collapsed = false,
    onTooltip,
}: {
    path: string;
    collapsed?: boolean;
    onTooltip?: RailTooltipHandler;
}) {
    const { auth } = usePage().props;
    if (!auth?.user) return null;
    const active = path === '/account';
    const initials = auth.user.name
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
    const accountLabel = `${auth.user.name} · Akun`;

    return (
        <div
            className={`flex shrink-0 border-t border-ink/[0.08] ${
                collapsed ? 'flex-col items-center gap-2 px-2 py-3' : 'items-center gap-1 px-3 py-3'
            }`}
        >
            <Link
                href="/account"
                aria-current={active ? 'page' : undefined}
                aria-label={collapsed ? accountLabel : undefined}
                title={collapsed ? undefined : 'Akun'}
                onMouseEnter={collapsed ? (e) => onTooltip?.(accountLabel, e.currentTarget) : undefined}
                onMouseLeave={collapsed ? () => onTooltip?.(null) : undefined}
                onFocus={collapsed ? (e) => onTooltip?.(accountLabel, e.currentTarget) : undefined}
                onBlur={collapsed ? () => onTooltip?.(null) : undefined}
                className={`flex min-w-0 items-center rounded-lg transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ink ${
                    collapsed ? 'size-9 justify-center' : 'flex-1 gap-2 px-1.5 py-1.5'
                } ${active ? 'bg-well ring-1 ring-ink/[0.08] ring-inset' : 'hover:bg-canvas'}`}
            >
                <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-well text-xs font-medium text-ink ring-1 ring-ink/10"
                >
                    {initials}
                </span>
                {!collapsed && (
                    <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-sm font-medium text-ink">
                            <span className="sr-only">Akun: </span>
                            {auth.user.name}
                        </span>
                        <span className="block truncate text-xs text-ink-muted">{auth.user.email}</span>
                    </span>
                )}
            </Link>
            <Form action="/logout" method="post">
                {({ processing }) => (
                    <button
                        type="submit"
                        disabled={processing}
                        aria-label="Keluar"
                        title={collapsed ? undefined : 'Keluar'}
                        onMouseEnter={collapsed ? (e) => onTooltip?.('Keluar', e.currentTarget) : undefined}
                        onMouseLeave={collapsed ? () => onTooltip?.(null) : undefined}
                        onFocus={collapsed ? (e) => onTooltip?.('Keluar', e.currentTarget) : undefined}
                        onBlur={collapsed ? () => onTooltip?.(null) : undefined}
                        className="flex size-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-50"
                    >
                        <IconLogout className="size-4" />
                        <span className="sr-only">Keluar</span>
                    </button>
                )}
            </Form>
        </div>
    );
}

interface Crumb {
    label: string;
    href?: string;
}

function resolveBreadcrumbs(path: string, reportQuery: string): Crumb[] {
    if (path === '/analytics') {
        return [{ label: 'Analitik', href: `/analytics${reportQuery}` }, { label: 'Ringkasan' }];
    }
    if (path === '/analytics/realtime') {
        return [{ label: 'Analitik', href: `/analytics${reportQuery}` }, { label: 'Saat ini' }];
    }
    if (path === '/analytics/settings') {
        return [{ label: 'Kelola' }, { label: 'Pengaturan' }];
    }
    if (path.startsWith('/analytics/visitors/')) {
        return [
            { label: 'Laporan' },
            { label: 'Pengunjung', href: `/analytics/visitors${reportQuery}` },
            { label: 'Detail pengunjung' },
        ];
    }
    const report = REPORT_ITEMS.find((item) => matches(item, path));
    if (report) {
        return [{ label: 'Laporan' }, { label: report.label }];
    }
    if (path === '/articles/create') {
        return [{ label: 'Kelola' }, { label: 'Berita', href: '/articles' }, { label: 'Tulis berita' }];
    }
    if (/^\/articles\/[^/]+\/edit$/.test(path)) {
        return [{ label: 'Kelola' }, { label: 'Berita', href: '/articles' }, { label: 'Ubah berita' }];
    }
    const current = activeHref(ALL_NAV, path);
    const manageItem = ALL_NAV.find((item) => item.href === current);
    if (manageItem) {
        return [{ label: 'Kelola' }, { label: manageItem.label }];
    }
    if (path === '/account') {
        return [{ label: 'Akun' }];
    }
    return [{ label: 'Dasbor' }];
}

function TopBar({
    home,
    path,
    collapsed,
    onExpand,
    drawerOpen,
    openButton,
    onOpenDrawer,
    inert,
}: {
    home: string;
    path: string;
    collapsed: boolean;
    onExpand: () => void;
    drawerOpen: boolean;
    openButton: React.RefObject<HTMLButtonElement | null>;
    onOpenDrawer: () => void;
    inert: boolean;
}) {
    const reportQuery = useReportQuery();
    const crumbs = resolveBreadcrumbs(path, reportQuery);

    return (
        <header
            inert={inert}
            className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-ink/[0.08] bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8"
        >
            <div className="lg:hidden">
                <Brand home={home} />
            </div>

            <div className="hidden min-w-0 items-center gap-3 lg:flex">
                {collapsed && (
                    <>
                        <button
                            type="button"
                            onClick={onExpand}
                            aria-label="Perluas sidebar"
                            title="Perluas sidebar"
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-ink/[0.08] bg-canvas text-ink-muted transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:border-ink/15 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                        >
                            <IconChevronsRight className="size-4" />
                        </button>
                        <span aria-hidden="true" className="h-4 w-px bg-ink/10" />
                    </>
                )}

                <nav aria-label="Lokasi halaman" className="min-w-0">
                    <ol className="flex items-center gap-2 text-xs">
                        {crumbs.map((crumb, index) => {
                            const last = index === crumbs.length - 1;
                            return (
                                <li key={crumb.label} className="flex items-center gap-2">
                                    {index > 0 && (
                                        <IconChevronRight aria-hidden="true" className="size-3.5 text-ink-muted" />
                                    )}
                                    {crumb.href && !last ? (
                                        <Link
                                            href={crumb.href}
                                            className="rounded px-1.5 py-1 text-ink-muted transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                                        >
                                            {crumb.label}
                                        </Link>
                                    ) : (
                                        <span
                                            aria-current={last ? 'page' : undefined}
                                            className={`px-1.5 py-1 ${last ? 'font-medium text-ink' : 'text-ink-muted'}`}
                                        >
                                            {crumb.label}
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </nav>
            </div>

            <div className="flex items-center gap-2">
                <a
                    href="/"
                    target="_blank"
                    rel="noopener"
                    className="hidden h-8 items-center gap-1.5 rounded-lg border border-ink/10 bg-white px-3 text-xs font-medium text-ink-secondary shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:border-ink/20 hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-ink lg:inline-flex"
                >
                    Lihat situs
                    <IconArrowUpRight className="size-3.5 text-ink-muted" />
                </a>

                <button
                    ref={openButton}
                    type="button"
                    onClick={onOpenDrawer}
                    aria-expanded={drawerOpen}
                    aria-controls={drawerOpen ? 'menu-dasbor' : undefined}
                    aria-label="Buka menu"
                    className="flex size-10 items-center justify-center rounded-lg text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-ink lg:hidden"
                >
                    <IconMenu className="size-5" />
                </button>
            </div>
        </header>
    );
}

/** The modal dialog open on the page, if any. */
function useOpenDialog(): HTMLDialogElement | null {
    const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
    useEffect(() => {
        const update = () => setDialog(document.querySelector<HTMLDialogElement>('dialog[open]'));
        update();
        const observer = new MutationObserver(update);
        observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
        return () => observer.disconnect();
    }, []);
    return dialog;
}

function FlashStatus({ status }: { status: string | null }) {
    const [visible, setVisible] = useState<string | null>(status);
    const ref = useRef<HTMLDivElement>(null);
    // A modal makes everything outside it inert, so a toast left outside could not be closed, and a click on it would
    // land on the backdrop and close the modal. Inside the open modal it is part of it.
    const dialog = useOpenDialog();
    useEffect(() => {
        setVisible(status);
        if (!status) return;
        const timer = window.setTimeout(() => setVisible(null), 6000);
        return () => window.clearTimeout(timer);
    }, [status]);
    // A popover sits in the top layer, so the toast shows above an open modal instead of under its backdrop. Without
    // the Popover API it is a fixed element like before, above the page but under a modal.
    useEffect(() => {
        if (visible && supportsPopover()) ref.current?.showPopover();
    }, [visible, dialog]);

    if (!visible) return null;
    const toast = (
        <div
            ref={ref}
            popover="manual"
            role="status"
            className="fixed top-auto right-4 bottom-4 left-4 z-50 m-0 flex w-auto items-start gap-2 overflow-visible rounded-xl border-0 bg-ink py-2 pr-2 pl-4 text-sm text-white shadow-[0_8px_24px_rgba(0,0,0,0.12)] sm:left-auto sm:max-w-sm"
        >
            <span className="flex-1 py-1.5">{visible}</span>
            <button
                type="button"
                onClick={() => setVisible(null)}
                className="flex size-8 shrink-0 items-center justify-center rounded-md text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
                <IconClose className="size-4" />
                <span className="sr-only">Tutup</span>
            </button>
        </div>
    );

    return dialog ? createPortal(toast, dialog) : toast;
}

function useNavigating(): boolean {
    const [navigating, setNavigating] = useState(false);
    useEffect(() => {
        const offStart = router.on('start', (event) => {
            if (!event.detail.visit.async) setNavigating(true);
        });
        const offFinish = router.on('finish', () => setNavigating(false));
        return () => {
            offStart();
            offFinish();
        };
    }, []);
    return navigating;
}

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
    const page = usePage();
    const { auth, status } = page.props;
    const path = page.url.split('?')[0];
    const permissions = auth?.permissions ?? [];
    const home = permissions.includes('analytics.view')
        ? '/analytics'
        : permissions.includes('news.manage')
          ? '/articles'
          : '/account';
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [railTooltip, setRailTooltip] = useState<{ label: string; top: number; left: number } | null>(null);
    const drawerOpenRef = useRef(false);
    /** Where focus goes once the drawer has closed (and the background is no longer inert). */
    const restoreFocus = useRef<'trigger' | 'main' | null>(null);
    const closeButton = useRef<HTMLButtonElement>(null);
    const openButton = useRef<HTMLButtonElement>(null);
    const drawerPanel = useRef<HTMLDivElement>(null);
    const mainRef = useRef<HTMLElement>(null);
    const navigating = useNavigating();
    const [flashKey, setFlashKey] = useState(0);

    useEffect(() => {
        try {
            if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1') {
                setCollapsed(true);
            }
        } catch {
            // Ignore storage access errors.
        }
    }, []);

    const toggleCollapsed = () => {
        setRailTooltip(null);
        setCollapsed((prev) => {
            const next = !prev;
            try {
                window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
            } catch {
                // Ignore storage access errors.
            }
            return next;
        });
    };

    const handleRailTooltip = useCallback<RailTooltipHandler>((label, element) => {
        if (!label || !element) {
            setRailTooltip(null);
            return;
        }
        const rect = element.getBoundingClientRect();
        setRailTooltip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
    }, []);

    const closeDrawer = (target: 'trigger' | 'main' | null = 'trigger') => {
        if (!drawerOpenRef.current) return;
        restoreFocus.current = target;
        setDrawerOpen(false);
    };

    useEffect(() => {
        drawerOpenRef.current = drawerOpen;
        if (drawerOpen) return;
        const target = restoreFocus.current;
        restoreFocus.current = null;
        if (target === 'trigger') openButton.current?.focus();
        if (target === 'main') mainRef.current?.focus({ preventScroll: true });
    }, [drawerOpen]);

    // Following a nav link inside the drawer: close it and land keyboard focus on the new page content.
    useEffect(
        () =>
            router.on('navigate', () => {
                setRailTooltip(null);
                closeDrawer('main');
            }),
        [],
    );

    // Re-show the flash toast for every visit that carries one, even when the message is identical.
    useEffect(
        () =>
            router.on('success', (event) => {
                if (event.detail.page.props.status) setFlashKey((key) => key + 1);
            }),
        [],
    );

    // The drawer only exists below lg; crossing the breakpoint (rotation, resize) closes it.
    useEffect(() => {
        const query = window.matchMedia('(min-width: 1024px)');
        const onChange = () => {
            if (query.matches) closeDrawer(null);
        };
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        if (!drawerOpen) return;
        closeButton.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeDrawer('trigger');
                return;
            }
            if (event.key !== 'Tab' || !drawerPanel.current) return;
            const focusable = drawerPanel.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
            );
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const inside = drawerPanel.current.contains(document.activeElement);
            if (event.shiftKey && (document.activeElement === first || !inside)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [drawerOpen]);

    return (
        <div className="min-h-dvh bg-canvas font-sans text-ink">
            <a
                href="#konten"
                inert={drawerOpen}
                className="sr-only z-50 rounded-lg bg-white text-sm font-medium text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:border focus:border-ink/8 focus:px-3 focus:py-2 focus:outline-2 focus:outline-offset-2 focus:outline-ink"
            >
                Lewati ke konten
            </a>

            <aside
                inert={drawerOpen}
                className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-ink/[0.08] bg-white lg:flex ${
                    collapsed ? 'w-16' : 'w-64'
                }`}
            >
                <div
                    className={`flex h-14 shrink-0 items-center border-b border-ink/[0.08] ${
                        collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'
                    }`}
                >
                    <Brand home={home} collapsed={collapsed} onTooltip={collapsed ? handleRailTooltip : undefined} />
                    {!collapsed && (
                        <button
                            type="button"
                            onClick={toggleCollapsed}
                            aria-label="Ciutkan sidebar"
                            title="Ciutkan sidebar"
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-ink/[0.08] bg-canvas text-ink-muted transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:border-ink/15 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                        >
                            <IconChevronsLeft className="size-4" />
                        </button>
                    )}
                </div>

                <div
                    onScroll={collapsed ? () => setRailTooltip(null) : undefined}
                    className={`flex-1 overflow-y-auto ${collapsed ? 'px-2 py-3' : 'px-4 py-4'}`}
                >
                    <Navigation
                        path={path}
                        permissions={permissions}
                        collapsed={collapsed}
                        onTooltip={collapsed ? handleRailTooltip : undefined}
                    />
                </div>

                <UserMenu path={path} collapsed={collapsed} onTooltip={collapsed ? handleRailTooltip : undefined} />
            </aside>

            {collapsed && railTooltip && (
                <div
                    role="tooltip"
                    style={{ top: railTooltip.top, left: railTooltip.left }}
                    className="pointer-events-none fixed z-50 hidden -translate-y-1/2 rounded-lg bg-ink px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] lg:block"
                >
                    {railTooltip.label}
                </div>
            )}

            {drawerOpen && (
                <div
                    className="fixed inset-0 z-40 lg:hidden"
                    id="menu-dasbor"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Menu dasbor"
                >
                    <button
                        type="button"
                        tabIndex={-1}
                        aria-hidden="true"
                        onClick={() => closeDrawer('trigger')}
                        className="absolute inset-0 bg-neutral-900/40"
                    />
                    <div
                        ref={drawerPanel}
                        className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-5 border-r border-ink/[0.08] bg-white px-4 py-4"
                    >
                        <div className="flex items-center justify-between">
                            <Brand home={home} />
                            <button
                                ref={closeButton}
                                type="button"
                                onClick={() => closeDrawer('trigger')}
                                className="flex size-10 items-center justify-center rounded-lg hover:bg-canvas focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                <IconClose className="size-5" />
                                <span className="sr-only">Tutup menu</span>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            <Navigation path={path} permissions={permissions} />
                            {/* The top bar's "Lihat situs" shows from lg up; on a phone the site is reached from here. */}
                            <div className="mt-6 border-t border-ink/[0.08] pt-4">
                                <a
                                    href="/"
                                    target="_blank"
                                    rel="noopener"
                                    className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-ink-secondary transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink"
                                >
                                    <IconArrowUpRight className="size-4 shrink-0 text-ink-muted" />
                                    Lihat situs
                                </a>
                            </div>
                        </div>
                        <UserMenu path={path} />
                    </div>
                </div>
            )}

            <div className={collapsed ? 'lg:pl-16' : 'lg:pl-64'} inert={drawerOpen}>
                <TopBar
                    home={home}
                    path={path}
                    collapsed={collapsed}
                    onExpand={toggleCollapsed}
                    drawerOpen={drawerOpen}
                    openButton={openButton}
                    onOpenDrawer={() => setDrawerOpen(true)}
                    inert={drawerOpen}
                />

                <main
                    ref={mainRef}
                    id="konten"
                    tabIndex={-1}
                    aria-busy={navigating}
                    className={`mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-6 transition-opacity duration-150 focus:outline-none sm:px-6 lg:px-8 lg:py-7 ${
                        navigating ? 'opacity-60' : ''
                    }`}
                >
                    {children}
                </main>
            </div>

            <FlashStatus key={flashKey} status={status} />
        </div>
    );
}

export const layout = (page: ReactNode) => <AnalyticsLayout>{page}</AnalyticsLayout>;
