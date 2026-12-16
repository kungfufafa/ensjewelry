import { Link } from '@inertiajs/react';
import {
    type ComponentType,
    type KeyboardEvent,
    type SVGProps,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';

import { supportsPopover } from '@/lib/popover';

import { IconDots } from './icons';

export interface MenuAction {
    label: string;
    icon?: ComponentType<SVGProps<SVGSVGElement>>;
    /** A page in the dashboard; `external` opens a page of the public site in a new tab instead. */
    href?: string;
    external?: boolean;
    onSelect?: () => void;
    tone?: 'danger';
}

const itemClass =
    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm outline-none transition-colors duration-100 focus-visible:bg-neutral-100 hover:bg-neutral-100';

/**
 * The ⋮ button at the end of a table row and the actions it opens. The menu is a popover, so it sits above the table
 * instead of being cut off by it, and closes on Escape or a click elsewhere. A browser without the Popover API gets
 * the same menu opened and closed by hand, from the end of the page so no table cell paints over it.
 */
export function ActionMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
    const menuId = useId();
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [manual, setManual] = useState(false);
    useEffect(() => setManual(!supportsPopover()), []);

    const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const close = () => {
        const menu = menuRef.current;
        if (manual) setOpen(false);
        else if (menu?.matches(':popover-open')) menu.hidePopover();
    };

    // Below the button, lined up with its right edge; flipped above once its height is known, if it would not fit.
    const placeBelow = () => {
        const button = buttonRef.current;
        const menu = menuRef.current;
        if (!button || !menu) return;
        const box = button.getBoundingClientRect();
        menu.style.top = `${box.bottom + 4}px`;
        menu.style.right = `${Math.max(8, document.documentElement.clientWidth - box.right)}px`;
    };
    const flipIfNeeded = () => {
        const button = buttonRef.current;
        const menu = menuRef.current;
        if (!button || !menu) return;
        const box = button.getBoundingClientRect();
        if (box.bottom + 4 + menu.offsetHeight > window.innerHeight - 8) {
            menu.style.top = `${Math.max(8, box.top - 4 - menu.offsetHeight)}px`;
        }
    };

    useEffect(() => {
        const menu = menuRef.current;
        if (!menu || manual) return;
        const onBeforeToggle = (event: Event) => {
            if ((event as ToggleEvent).newState === 'open') placeBelow();
        };
        const onToggle = (event: Event) => {
            const opening = (event as ToggleEvent).newState === 'open';
            setOpen(opening);
            if (opening) {
                flipIfNeeded();
                items()[0]?.focus();
            }
        };
        menu.addEventListener('beforetoggle', onBeforeToggle);
        menu.addEventListener('toggle', onToggle);
        return () => {
            menu.removeEventListener('beforetoggle', onBeforeToggle);
            menu.removeEventListener('toggle', onToggle);
        };
    }, [manual]);

    useLayoutEffect(() => {
        const menu = menuRef.current;
        if (!open || !menu) return;
        // The menu is placed once when it opens, so it closes rather than drift when the page moves under it.
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        if (!manual) {
            return () => {
                window.removeEventListener('scroll', close, true);
                window.removeEventListener('resize', close);
            };
        }

        const onPress = (event: Event) => {
            const target = event.target as Node;
            if (!menu.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
        };
        const onEscape = (event: { key: string }) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            buttonRef.current?.focus();
        };
        placeBelow();
        flipIfNeeded();
        items()[0]?.focus();
        document.addEventListener('pointerdown', onPress);
        document.addEventListener('keydown', onEscape);
        return () => {
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
            document.removeEventListener('pointerdown', onPress);
            document.removeEventListener('keydown', onEscape);
        };
    }, [open, manual]);

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const list = items();
        const index = list.indexOf(document.activeElement as HTMLElement);
        const go = (next: number) => {
            event.preventDefault();
            list[(next + list.length) % list.length]?.focus();
        };
        if (event.key === 'ArrowDown') go(index + 1);
        else if (event.key === 'ArrowUp') go(index - 1);
        else if (event.key === 'Home') go(0);
        else if (event.key === 'End') go(list.length - 1);
        else if (event.key === 'Tab') close();
    };

    const menu = (
        <div
            ref={menuRef}
            id={menuId}
            popover="auto"
            role="menu"
            aria-label={label}
            data-open={open || undefined}
            onKeyDown={onKeyDown}
            className="dash-menu fixed inset-auto z-50 m-0 min-w-48 rounded-xl border border-ink/8 bg-white p-1 text-ink shadow-[0_12px_32px_rgba(35,26,20,0.14)]"
        >
            {actions.map((action) => {
                const Icon = action.icon;
                const tone = action.tone === 'danger' ? 'text-red-700' : 'text-ink';
                const content = (
                    <>
                        {Icon && (
                            <Icon
                                className={`size-4 shrink-0 ${action.tone === 'danger' ? 'text-red-600' : 'text-neutral-500'}`}
                            />
                        )}
                        {action.label}
                    </>
                );
                if (action.href && action.external) {
                    return (
                        <a
                            key={action.label}
                            role="menuitem"
                            tabIndex={-1}
                            href={action.href}
                            target="_blank"
                            rel="noreferrer"
                            onClick={close}
                            className={`${itemClass} ${tone}`}
                        >
                            {content}
                            <span className="sr-only">(tab baru)</span>
                        </a>
                    );
                }
                if (action.href) {
                    return (
                        <Link
                            key={action.label}
                            role="menuitem"
                            tabIndex={-1}
                            href={action.href}
                            onClick={close}
                            className={`${itemClass} ${tone}`}
                        >
                            {content}
                        </Link>
                    );
                }
                return (
                    <button
                        key={action.label}
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        onClick={() => {
                            close();
                            action.onSelect?.();
                        }}
                        className={`${itemClass} ${tone}`}
                    >
                        {content}
                    </button>
                );
            })}
        </div>
    );

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                popoverTarget={menuId}
                onClick={() => {
                    if (manual) setOpen((shown) => !shown);
                }}
                aria-haspopup="menu"
                aria-expanded={open}
                className="flex size-8 items-center justify-center rounded-lg text-neutral-500 transition-colors duration-150 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink aria-expanded:bg-neutral-100 aria-expanded:text-ink"
            >
                <IconDots />
                <span className="sr-only">{label}</span>
            </button>
            {manual ? createPortal(menu, document.body) : menu}
        </>
    );
}
