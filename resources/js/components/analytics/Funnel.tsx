import { formatNumber, formatPercent } from '@/lib/analytics-format';
import type { FunnelStep } from '@/types/analytics';

import { SERIES } from './palette';
import { EmptyState } from './ui';

/** Ordered funnel steps: bar length = share of the first step; step conversion and drop-off beside it. */
export default function Funnel({ steps }: { steps: FunnelStep[] }) {
    if (steps.length === 0 || steps[0].sessions === 0) return <EmptyState />;

    return (
        <ol className="flex flex-col gap-4">
            {steps.map((step, index) => (
                <li key={step.key} className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <span className="text-sm font-medium text-ink">
                            <span className="mr-2 text-neutral-400 tabular-nums">{index + 1}.</span>
                            {step.label}
                        </span>
                        <span className="text-sm tabular-nums">
                            <span className="font-semibold text-ink">{formatNumber(step.sessions)}</span>
                            <span className="text-neutral-500">
                                {' '}
                                sesi · {formatPercent(step.rateFromStart)} dari awal
                            </span>
                        </span>
                    </div>
                    <div
                        className="h-6 w-full rounded-md bg-neutral-100"
                        role="img"
                        aria-label={`${step.label}: ${formatNumber(step.sessions)} sesi, ${formatPercent(step.rateFromStart)} dari langkah pertama`}
                    >
                        <div
                            className="h-6 rounded-md"
                            style={{
                                width: `${Math.max(step.rateFromStart * 100, step.sessions > 0 ? 1 : 0)}%`,
                                background: SERIES[0],
                            }}
                        />
                    </div>
                    {index > 0 && (
                        <p className="text-xs text-neutral-500">
                            Lanjut dari langkah sebelumnya:{' '}
                            <span className="font-medium text-ink">{formatPercent(step.rateFromPrevious)}</span>
                            {step.dropOff > 0 && (
                                <>
                                    {' '}
                                    · berhenti:{' '}
                                    <span className="font-medium text-ink">{formatNumber(step.dropOff)}</span> sesi
                                </>
                            )}
                        </p>
                    )}
                </li>
            ))}
        </ol>
    );
}
