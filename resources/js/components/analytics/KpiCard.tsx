import { useEffect, useId, useRef, useState } from 'react';

import { formatDelta } from '@/lib/analytics-format';
import type { Kpi } from '@/types/analytics';

import { IconArrowDown, IconArrowUp, IconInfo } from './icons';

export function Delta({
    delta,
    invert = false,
    compact = false,
}: {
    delta: number | null;
    invert?: boolean;
    compact?: boolean;
}) {
    if (delta === null) {
        return <span className="text-xs text-neutral-500">{compact ? '—' : 'Tanpa pembanding'}</span>;
    }
    const up = delta > 0;
    const flat = delta === 0;
    const good = flat ? null : invert ? !up : up;
    const tone = good === null ? 'text-neutral-500' : good ? 'text-emerald-700' : 'text-red-700';
    const Arrow = up ? IconArrowUp : IconArrowDown;

    return (
        <span className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${tone}`}>
            {!flat && <Arrow className="size-3" />}
            {formatDelta(delta)}
            <span className="sr-only">{good === null ? ' (tetap)' : good ? ' (membaik)' : ' (memburuk)'}</span>
        </span>
    );
}

interface KpiProps {
    label: string;
    kpi: Kpi;
    format: (value: number) => string;
    definition: string;
    /** Lower is better (bounce rate). */
    invert?: boolean;
}

/**
 * The metric's definition behind a small info mark. Hover or click opens it; click pins it for touch;
 * Escape or a click elsewhere closes it. The panel is anchored to the KPI cell (the nearest `relative`
 * ancestor), spanning its width, so it never leaves the cell or the viewport.
 */
function Definition({ label, definition }: { label: string; definition: string }) {
    const tipId = useId();
    const wrapper = useRef<HTMLSpanElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const [pinned, setPinned] = useState(false);
    const [hovered, setHovered] = useState(false);
    const open = pinned || hovered;

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            const hadFocus = wrapper.current?.contains(document.activeElement);
            setPinned(false);
            setHovered(false);
            if (hadFocus) button.current?.focus();
        };
        const onPointer = (event: PointerEvent) => {
            if (!wrapper.current?.contains(event.target as Node)) {
                setPinned(false);
                setHovered(false);
            }
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onPointer);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onPointer);
        };
    }, [open]);

    return (
        <span
            ref={wrapper}
            className="flex"
            onMouseEnter={() => {
                // Touch browsers fire a synthetic mouseenter before the click; only real pointers preview on hover.
                if (matchMedia('(hover: hover)').matches) setHovered(true);
            }}
            onMouseLeave={() => setHovered(false)}
        >
            <button
                ref={button}
                type="button"
                aria-expanded={open}
                aria-controls={tipId}
                onClick={() => setPinned((value) => !value)}
                className={`-m-0.5 flex size-6 items-center justify-center rounded-md transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                    open ? 'text-ink' : 'text-neutral-400'
                }`}
            >
                <IconInfo className="size-3.5" />
                <span className="sr-only">Definisi {label}</span>
            </button>
            <span
                id={tipId}
                role="note"
                hidden={!open}
                className="absolute inset-x-2 top-full z-30 mt-1 rounded-lg bg-ink px-3 py-2 text-xs leading-relaxed font-normal text-white"
            >
                {definition}
            </span>
        </span>
    );
}

function Comparison({ kpi, format, invert }: Pick<KpiProps, 'kpi' | 'format' | 'invert'>) {
    const fresh = kpi.previous === 0 && kpi.value > 0;
    return (
        <dd className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-neutral-500">
            {fresh ? (
                <span className="text-neutral-500">baru</span>
            ) : (
                (kpi.delta !== null || kpi.previous === null) && <Delta delta={kpi.delta} invert={invert} />
            )}
            {kpi.previous !== null && (
                <span className="tabular-nums">
                    {(fresh || kpi.delta !== null) && <span aria-hidden="true">· </span>}
                    sebelumnya {format(kpi.previous)}
                </span>
            )}
        </dd>
    );
}

/** A lead number: one of the few the team checks first, set large with its change underneath. */
export default function KpiCard({ label, kpi, format, definition, invert = false }: KpiProps) {
    return (
        <dl className="relative flex min-w-0 flex-col gap-1 rounded-xl border border-ink/8 bg-white p-4 sm:p-5">
            <dt className="flex items-center justify-between gap-2 text-sm text-neutral-600">
                <span className="min-w-0">{label}</span>
                <Definition label={label} definition={definition} />
            </dt>
            <dd className="mt-1 text-[28px] leading-9 font-medium tracking-tight text-ink tabular-nums sm:text-[32px] sm:leading-10">
                {format(kpi.value)}
            </dd>
            <Comparison kpi={kpi} format={format} invert={invert} />
        </dl>
    );
}

/** A supporting number: same facts as a card, set small, in a row of figures that share one surface. */
export function KpiFigure({ label, kpi, format, definition, invert = false }: KpiProps) {
    return (
        <dl className="relative flex min-w-0 flex-col gap-1 px-4 py-3.5 sm:px-5">
            <dt className="flex items-center gap-1 text-xs text-neutral-600">
                <span className="truncate">{label}</span>
                <Definition label={label} definition={definition} />
            </dt>
            <dd className="text-lg font-medium tracking-tight text-ink tabular-nums">{format(kpi.value)}</dd>
            <Comparison kpi={kpi} format={format} invert={invert} />
        </dl>
    );
}
