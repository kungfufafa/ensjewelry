import { Form, Link, router, usePage } from '@inertiajs/react';
import { type ComponentType, type ReactNode, type SVGProps, useEffect, useRef, useState } from 'react';

import type { PermissionName } from '@/types/analytics';

import { useReportQuery } from './filters';
import {
    IconAcquisition,
    IconAudience,
    IconBehavior,
    IconClose,
    IconConversions,
    IconLogout,
    IconMenu,
    IconOverview,
    IconRealtime,
    IconSettings,
    IconUsers,
    IconVisitors,
} from './icons';

interface NavItem {
    href: string;
    label: string;
    icon: ComponentType<SVGProps<SVGSVGElement>>;
    permission?: PermissionName;
    exact?: boolean;
    /** Report pages share the global filters, so their links carry the current period and segment. */
    report?: boolean;
}

const NAV: NavItem[] = [
    {
        href: '/analytics',
        label: 'Ringkasan',
        icon: IconOverview,
        exact: true,
        report: true,
        permission: 'analytics.view',
    },
    { href: '/analytics/realtime', label: 'Saat ini', icon: IconRealtime, permission: 'analytics.view' },
    {
        href: '/analytics/acquisition',
        label: 'Akuisisi',
        icon: IconAcquisition,
        report: true,
        permission: 'analytics.view',
    },
    { href: '/analytics/behavior', label: 'Perilaku', icon: IconBehavior, report: true, permission: 'analytics.view' },
    { href: '/analytics/audience', label: 'Audiens', icon: IconAudience, report: true, permission: 'analytics.view' },
    {
        href: '/analytics/conversions',
        label: 'Konversi',
        icon: IconConversions,
        report: true,
        permission: 'analytics.view',
    },
    {
        href: '/analytics/visitors',
        label: 'Pengunjung',
        icon: IconVisitors,
        report: true,
        permission: 'analytics.view',
    },
    { href: '/users', label: 'Pengguna', icon: IconUsers, permission: 'users.manage' },
    { href: '/analytics/settings', label: 'Pengaturan', icon: IconSettings, permission: 'analytics.view' },
];

function isActive(item: NavItem, path: string): boolean {
    return item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
}

function Brand({ home }: { home: string }) {
    return (
        <Link
            href={home}
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-ink"
        >
            <img src="/ens/logo-ring.webp" alt="" width={28} height={36} className="h-9 w-auto" />
            <span className="flex flex-col leading-tight">
                <span className="text-sm font-medium text-ink">En&apos;s Collections</span>
                <span className="text-xs text-neutral-500">Analitik</span>
            </span>
        </Link>
    );
}

function Navigation({ path, permissions }: { path: string; permissions: PermissionName[] }) {
    const reportQuery = useReportQuery();
    return (
        <nav aria-label="Navigasi dasbor" className="flex flex-col gap-0.5">
            {NAV.filter((item) => !item.permission || permissions.includes(item.permission)).map((item) => {
                const active = isActive(item, path);
                const Icon = item.icon;
                return (
                    <Link
                        key={item.href}
                        href={item.report ? item.href + reportQuery : item.href}
                        aria-current={active ? 'page' : undefined}
                        className={`group relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink ${
                            active
                                ? 'bg-ink/[0.05] font-medium text-ink'
                                : 'text-neutral-600 hover:bg-ink/[0.03] hover:text-ink'
                        }`}
                    >
                        {active && (
                            <span
                                aria-hidden="true"
                                className="absolute inset-y-2.5 left-0 w-0.5 rounded-full bg-brand"
                            />
                        )}
                        <Icon
                            className={`size-[18px] shrink-0 transition-colors duration-150 ${active ? 'text-ink' : 'text-neutral-400 group-hover:text-neutral-600'}`}
                        />
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
}

function UserMenu({ path }: { path: string }) {
    const { auth } = usePage().props;
    if (!auth?.user) return null;
    const active = path === '/account';
    const initials = auth.user.name
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

    return (
        <div className="flex items-center gap-1 border-t border-ink/8 px-1 pt-4">
            <Link
                href="/account"
                aria-current={active ? 'page' : undefined}
                title="Akun"
                className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1 transition duration-150 focus-visible:outline-2 focus-visible:outline-ink ${
                    active ? 'bg-ink/[0.05]' : 'hover:bg-ink/[0.03]'
                }`}
            >
                <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-medium text-ink ring-1 ring-ink/8"
                >
                    {initials}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium text-ink">
                        <span className="sr-only">Akun: </span>
                        {auth.user.name}
                    </span>
                    <span className="block truncate text-xs text-neutral-500">{auth.user.email}</span>
                </span>
            </Link>
            <Form action="/logout" method="post">
                {({ processing }) => (
                    <button
                        type="submit"
                        disabled={processing}
                        title="Keluar"
                        className="flex size-9 items-center justify-center rounded-lg text-neutral-500 transition duration-150 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-50"
                    >
                        <IconLogout className="size-[18px]" />
                        <span className="sr-only">Keluar</span>
                    </button>
                )}
            </Form>
        </div>
    );
}

function FlashStatus({ status }: { status: string | null }) {
    const [visible, setVisible] = useState<string | null>(status);
    useEffect(() => {
        setVisible(status);
        if (!status) return;
        const timer = window.setTimeout(() => setVisible(null), 6000);
        return () => window.clearTimeout(timer);
    }, [status]);

    if (!visible) return null;
    return (
        <div
            role="status"
            className="fixed right-4 bottom-4 left-4 z-50 flex items-start gap-2 rounded-lg bg-ink py-2 pr-2 pl-4 text-sm text-white shadow-[0_8px_24px_rgba(0,0,0,0.12)] sm:left-auto sm:max-w-sm"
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
    const home = permissions.includes('analytics.view') ? '/analytics' : '/account';
    const [drawerOpen, setDrawerOpen] = useState(false);
    const drawerOpenRef = useRef(false);
    /** Where focus goes once the drawer has closed (and the background is no longer inert). */
    const restoreFocus = useRef<'trigger' | 'main' | null>(null);
    const closeButton = useRef<HTMLButtonElement>(null);
    const openButton = useRef<HTMLButtonElement>(null);
    const drawerPanel = useRef<HTMLDivElement>(null);
    const mainRef = useRef<HTMLElement>(null);
    const navigating = useNavigating();
    const [flashKey, setFlashKey] = useState(0);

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
    useEffect(() => router.on('navigate', () => closeDrawer('main')), []);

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
        <div className="min-h-dvh bg-neutral-50 font-sans text-ink">
            <a
                href="#konten"
                inert={drawerOpen}
                className="sr-only z-50 rounded-lg bg-white text-sm font-medium text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:border focus:border-ink/8 focus:px-3 focus:py-2 focus:outline-2 focus:outline-offset-2 focus:outline-ink"
            >
                Lewati ke konten
            </a>

            <aside
                inert={drawerOpen}
                className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col gap-6 border-r border-ink/8 bg-white px-3 py-5 lg:flex"
            >
                <div className="px-2">
                    <Brand home={home} />
                </div>
                <div className="flex-1 overflow-y-auto">
                    <Navigation path={path} permissions={permissions} />
                </div>
                <UserMenu path={path} />
            </aside>

            <header
                inert={drawerOpen}
                className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-ink/8 bg-white/95 px-4 backdrop-blur lg:hidden"
            >
                <Brand home={home} />
                <button
                    ref={openButton}
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    aria-expanded={drawerOpen}
                    aria-controls={drawerOpen ? 'menu-dasbor' : undefined}
                    aria-label="Buka menu"
                    className="flex size-10 items-center justify-center rounded-lg text-ink hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-ink"
                >
                    <IconMenu className="size-5" />
                </button>
            </header>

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
                        className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 border-r border-ink/8 bg-white px-3 py-4"
                    >
                        <div className="flex items-center justify-between px-2">
                            <Brand home={home} />
                            <button
                                ref={closeButton}
                                type="button"
                                onClick={() => closeDrawer('trigger')}
                                className="flex size-10 items-center justify-center rounded-lg hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                <IconClose className="size-5" />
                                <span className="sr-only">Tutup menu</span>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            <Navigation path={path} permissions={permissions} />
                        </div>
                        <UserMenu path={path} />
                    </div>
                </div>
            )}

            <div className="lg:pl-60" inert={drawerOpen}>
                <main
                    ref={mainRef}
                    id="konten"
                    tabIndex={-1}
                    aria-busy={navigating}
                    className={`mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 transition-opacity duration-150 sm:px-6 focus:outline-none lg:px-8 lg:py-8 ${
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
