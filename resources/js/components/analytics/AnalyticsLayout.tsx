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
    { href: '/analytics', label: 'Ringkasan', icon: IconOverview, exact: true, report: true },
    { href: '/analytics/realtime', label: 'Real-time', icon: IconRealtime },
    { href: '/analytics/acquisition', label: 'Akuisisi', icon: IconAcquisition, report: true },
    { href: '/analytics/behavior', label: 'Perilaku', icon: IconBehavior, report: true },
    { href: '/analytics/audience', label: 'Audiens', icon: IconAudience, report: true },
    { href: '/analytics/conversions', label: 'Konversi', icon: IconConversions, report: true },
    { href: '/analytics/visitors', label: 'Pengunjung', icon: IconVisitors, report: true },
    { href: '/analytics/users', label: 'Pengguna', icon: IconUsers, permission: 'users.manage' },
    { href: '/analytics/settings', label: 'Pengaturan', icon: IconSettings },
];

function isActive(item: NavItem, path: string): boolean {
    return item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
}

function Brand() {
    return (
        <Link
            href="/analytics"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-ink"
        >
            <img
                src="/ens/logo-mark.png"
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-full ring-1 ring-black/5"
            />
            <span className="flex flex-col leading-tight">
                <span className="text-sm font-semibold text-ink">En&apos;s Collections</span>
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
                        className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink ${
                            active ? 'bg-neutral-100 text-ink' : 'text-neutral-600 hover:bg-neutral-50 hover:text-ink'
                        }`}
                    >
                        {active && (
                            <span
                                aria-hidden="true"
                                className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-brand"
                            />
                        )}
                        <Icon
                            className={`size-[18px] shrink-0 ${active ? 'text-ink' : 'text-neutral-400 group-hover:text-neutral-600'}`}
                        />
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
}

function UserMenu() {
    const { auth } = usePage().props;
    if (!auth?.user) return null;
    const initials = auth.user.name
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

    return (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-2.5">
            <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white"
            >
                {initials}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium text-ink">{auth.user.name}</span>
                <span className="block truncate text-xs text-neutral-500">{auth.user.email}</span>
            </span>
            <Form action="/logout" method="post">
                {({ processing }) => (
                    <button
                        type="submit"
                        disabled={processing}
                        title="Keluar"
                        className="flex size-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-50"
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
            className="fixed right-4 bottom-4 left-4 z-50 flex items-start gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg sm:left-auto sm:max-w-sm"
        >
            <span className="flex-1">{visible}</span>
            <button
                type="button"
                onClick={() => setVisible(null)}
                className="rounded text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
                <IconClose />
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
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeButton = useRef<HTMLButtonElement>(null);
    const openButton = useRef<HTMLButtonElement>(null);
    const drawerPanel = useRef<HTMLDivElement>(null);
    const navigating = useNavigating();

    useEffect(() => router.on('navigate', () => setDrawerOpen(false)), []);

    useEffect(() => {
        if (!drawerOpen) return;
        closeButton.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setDrawerOpen(false);
                openButton.current?.focus();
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

    const current = NAV.find((item) => isActive(item, path));

    return (
        <div className="min-h-dvh bg-neutral-50 font-sans text-ink">
            <a
                href="#konten"
                className="sr-only z-50 rounded-lg bg-white px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Lewati ke konten
            </a>

            <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col gap-6 border-r border-neutral-200 bg-white px-3 py-5 lg:flex">
                <div className="px-2">
                    <Brand />
                </div>
                <div className="flex-1 overflow-y-auto">
                    <Navigation path={path} permissions={permissions} />
                </div>
                <UserMenu />
            </aside>

            <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-neutral-200 bg-white/95 px-4 backdrop-blur lg:hidden">
                <Brand />
                <span className="sr-only">{current?.label}</span>
                <button
                    ref={openButton}
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    aria-expanded={drawerOpen}
                    aria-controls="menu-dasbor"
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
                        onClick={() => setDrawerOpen(false)}
                        className="absolute inset-0 bg-neutral-900/40"
                    />
                    <div
                        ref={drawerPanel}
                        className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 bg-white px-3 py-4 shadow-xl">
                        <div className="flex items-center justify-between px-2">
                            <Brand />
                            <button
                                ref={closeButton}
                                type="button"
                                onClick={() => setDrawerOpen(false)}
                                className="flex size-10 items-center justify-center rounded-lg hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                <IconClose className="size-5" />
                                <span className="sr-only">Tutup menu</span>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            <Navigation path={path} permissions={permissions} />
                        </div>
                        <UserMenu />
                    </div>
                </div>
            )}

            <div className="lg:pl-60">
                <main
                    id="konten"
                    aria-busy={navigating}
                    className={`mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 transition-opacity sm:px-6 lg:px-8 lg:py-7 ${
                        navigating ? 'opacity-60' : ''
                    }`}
                >
                    {children}
                </main>
            </div>

            <FlashStatus status={status} />
        </div>
    );
}

export const layout = (page: ReactNode) => <AnalyticsLayout>{page}</AnalyticsLayout>;
