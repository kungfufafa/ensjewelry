import { router } from '@inertiajs/react';
import { type ReactNode, useEffect } from 'react';

/** The ARIA attributes that tie a control to its help text and its error. */
export function describe(id: string, error: string | undefined, help = false) {
    const ids = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');

    return {
        'aria-invalid': error ? true : undefined,
        'aria-describedby': ids || undefined,
    };
}

/** A labelled control with optional help, a character count as [used, limit], and its error. */
export function Field({
    id,
    label,
    error,
    help,
    count,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    help?: ReactNode;
    count?: [number, number];
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={id} className="text-sm font-medium text-ink">
                    {label}
                </label>
                {count && (
                    <span
                        className={`text-xs tabular-nums ${count[0] > count[1] * 0.9 ? 'text-orange-700' : 'text-neutral-500'}`}
                    >
                        {count[0]}/{count[1]}
                    </span>
                )}
            </div>
            {children}
            {help && (
                <p id={`${id}-help`} className="text-xs text-neutral-500">
                    {help}
                </p>
            )}
            <FieldError id={`${id}-error`} message={error} />
        </div>
    );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;

    return (
        <p id={id} role="alert" className="text-xs text-red-700">
            {message}
        </p>
    );
}

/** Asks before leaving the page, or another page of the app, with unsaved edits. */
export function useUnsavedChangesWarning(dirty: boolean) {
    useEffect(() => {
        if (!dirty) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        addEventListener('beforeunload', onBeforeUnload);
        const stop = router.on('before', (event) => {
            if (event.detail.visit.method !== 'get') return;
            if (!window.confirm('Perubahan belum disimpan. Tinggalkan halaman ini?')) event.preventDefault();
        });

        return () => {
            removeEventListener('beforeunload', onBeforeUnload);
            stop();
        };
    }, [dirty]);
}
