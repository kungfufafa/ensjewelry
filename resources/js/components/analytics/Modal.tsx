import { type ReactNode, useEffect, useId, useRef } from 'react';

import { IconClose } from './icons';

const WIDTHS = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-2xl' } as const;

/**
 * A dialog over the page, on the browser's own `<dialog>`: it keeps focus inside, closes with Escape, and hands focus
 * back to the button that opened it. Its content mounts on open, so a form inside starts fresh each time; build it
 * from `ModalBody` and `ModalFooter`, and mark the field to start in with `data-autofocus`.
 */
export function Modal({
    open,
    onClose,
    title,
    description,
    children,
    size = 'md',
    tone = 'neutral',
    icon,
}: {
    open: boolean;
    onClose: () => void;
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    size?: keyof typeof WIDTHS;
    tone?: 'neutral' | 'danger';
    icon?: ReactNode;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const pressedOutside = useRef(false);
    const titleId = useId();
    const descriptionId = useId();

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) {
            dialog.showModal();
            dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        }
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            // Chrome closes it anyway on a second quick Escape; keep the page's state in step when it does.
            onClose={() => {
                if (open) onClose();
            }}
            // Only a press that starts and ends on the backdrop closes it, not a text selection dragged out of a field.
            onMouseDown={(event) => {
                pressedOutside.current = event.target === event.currentTarget;
            }}
            onClick={(event) => {
                if (pressedOutside.current && event.target === event.currentTarget) onClose();
                pressedOutside.current = false;
            }}
            className={`dash-modal m-auto outline-none max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${WIDTHS[size]} overflow-hidden rounded-2xl border border-ink/8 bg-white p-0 text-ink shadow-[0_24px_64px_rgba(35,26,20,0.18)] backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]`}
        >
            {open && (
                <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
                    <header className="flex items-start gap-3 px-5 pt-5 pb-4 sm:px-6">
                        {icon && (
                            <span
                                aria-hidden="true"
                                className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                                    tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-neutral-100 text-neutral-600'
                                }`}
                            >
                                {icon}
                            </span>
                        )}
                        <div className="min-w-0 flex-1 pt-0.5">
                            <h2 id={titleId} className="text-base font-medium text-ink">
                                {title}
                            </h2>
                            {description && (
                                <p id={descriptionId} className="mt-1 text-sm text-neutral-600">
                                    {description}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors duration-150 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                        >
                            <IconClose />
                            <span className="sr-only">Tutup</span>
                        </button>
                    </header>
                    {children}
                </div>
            )}
        </dialog>
    );
}

/** The scrolling middle of a modal. */
export function ModalBody({ children }: { children: ReactNode }) {
    return <div className="min-h-0 overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>;
}

/** The buttons along the bottom of a modal, the main one last. */
export function ModalFooter({ children }: { children: ReactNode }) {
    return (
        <footer className="flex flex-wrap-reverse justify-end gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-4 sm:px-6">
            {children}
        </footer>
    );
}
