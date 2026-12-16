import { useState } from 'react';

import {
    channelLabel,
    countryName,
    deviceLabel,
    eventLabel,
    formatDuration,
    formatLongDate,
    formatNumber,
    formatTime,
    goalLabel,
    sourceLabel,
} from '@/lib/analytics-format';
import type { JourneyDay, JourneyEvent, JourneySession } from '@/types/analytics';

import { IconChevronRight, IconClick, IconEye, IconPage, IconStar } from './icons';
import { EmptyState, buttonClass } from './ui';

/** Rows shown per session before "Tampilkan semua". */
const ROW_LIMIT = 25;

/** One timeline row: a single event, or a run of consecutive events of the same kind. */
interface Step {
    key: string;
    first: JourneyEvent;
    count: number;
    /** Section runs: each section once, in order, with how often it was seen in this run. */
    sections: { name: string; count: number }[];
    /** Pageviews: the title is shown only the first time a path appears in the session. */
    showTitle: boolean;
}

const time = (event: JourneyEvent) => new Date(event.occurredAt).getTime();

function steps(events: JourneyEvent[]): Step[] {
    const ordered = [...events].sort((a, b) => time(a) - time(b) || a.sequence - b.sequence || a.id - b.id);
    const seenPaths = new Set<string>();
    const result: Step[] = [];

    for (const event of ordered) {
        const last = result.at(-1);
        const prev = last?.first;
        // Conversions always stay on their own row. Section views merge into one run; reloads of the
        // same page and repeated identical clicks collapse into "×n".
        const mergeable =
            !!last &&
            !!prev &&
            !event.goal &&
            !prev.goal &&
            prev.name === event.name &&
            prev.kind === event.kind &&
            (event.kind === 'section' ||
                (event.kind === 'pageview'
                    ? prev.path === event.path
                    : prev.label === event.label && prev.target === event.target));

        if (mergeable && last) {
            last.count += 1;
            if (event.kind === 'section') {
                const run = last.sections.at(-1);
                if (run && run.name === event.section) run.count += 1;
                else last.sections.push({ name: event.section, count: 1 });
            }
            continue;
        }

        const showTitle = event.kind === 'pageview' && !seenPaths.has(event.path);
        if (event.kind === 'pageview') seenPaths.add(event.path);
        result.push({
            key: String(event.id),
            first: event,
            count: 1,
            sections: event.kind === 'section' ? [{ name: event.section, count: 1 }] : [],
            showTitle,
        });
    }

    return result;
}

function StepRow({ step }: { step: Step }) {
    const event = step.first;
    const conversion = !!event.goal;
    const Icon = conversion
        ? IconStar
        : event.kind === 'pageview'
          ? IconPage
          : event.kind === 'section'
            ? IconEye
            : IconClick;

    let detail: string;
    if (conversion) {
        detail = goalLabel(event.goal);
    } else if (event.kind === 'pageview') {
        detail = step.showTitle && event.title ? `${event.title} · ${event.path}` : event.path;
    } else if (event.kind === 'section') {
        detail = step.sections
            .map((section) => `#${section.name}${section.count > 1 ? ` ×${section.count}` : ''}`)
            .join(', ');
    } else {
        detail = event.label || event.target || event.section;
    }

    const extra =
        event.kind === 'pageview' && step.count === 1
            ? [
                  event.engagedMs > 0 ? `aktif ${formatDuration(event.engagedMs)}` : '',
                  event.scrollDepth > 0 ? `gulir ${event.scrollDepth}%` : '',
              ].filter(Boolean)
            : [];
    const repeated = event.kind !== 'section' && step.count > 1;

    return (
        <li className="relative flex gap-3 py-1.5">
            <span
                aria-hidden="true"
                className={`relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
                    conversion ? 'bg-ink text-white' : 'bg-neutral-100 text-neutral-600'
                }`}
            >
                <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2 text-sm">
                    <span className="min-w-0 truncate font-medium text-ink">
                        {conversion && <span className="sr-only">Konversi: </span>}
                        {eventLabel(event.name)}
                        {repeated && <span className="font-normal text-neutral-500 tabular-nums"> ×{step.count}</span>}
                    </span>
                    <time
                        dateTime={event.occurredAt}
                        className="ml-auto shrink-0 text-xs text-neutral-500 tabular-nums"
                    >
                        {formatTime(event.occurredAt, true)}
                    </time>
                </p>
                {detail && (
                    <p className="truncate text-xs text-neutral-600" title={detail}>
                        {detail}
                    </p>
                )}
                {extra.length > 0 && <p className="text-xs text-neutral-500">{extra.join(' · ')}</p>}
            </div>
        </li>
    );
}

function SessionDetails({ session, open }: { session: JourneySession; open: boolean }) {
    const [showAll, setShowAll] = useState(false);
    const rows = steps(session.events);
    const visible = showAll ? rows : rows.slice(0, ROW_LIMIT);

    const source =
        session.channel === 'direct' ? '' : session.source ? sourceLabel(session.source) : session.referrerHost;
    const acquisition = [channelLabel(session.channel), source, session.campaign].filter(Boolean).join(' · ');
    const place = session.city || (session.country ? countryName(session.country) : '');

    return (
        <details open={open} className="group rounded-xl border border-ink/8 bg-white">
            <summary className="flex cursor-pointer list-none items-start gap-3 rounded-xl px-4 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
                <IconChevronRight className="mt-0.5 size-4 shrink-0 text-neutral-400 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-90 motion-reduce:transition-none" />
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <time dateTime={session.startedAt} className="text-sm font-medium text-ink tabular-nums">
                        {formatTime(session.startedAt)}
                    </time>
                    <span className="text-xs text-neutral-500">
                        Sesi ke-{formatNumber(session.sessionNumber)} · {formatDuration(session.durationMs)}
                    </span>
                    <span className="text-xs text-neutral-500">{acquisition}</span>
                    <span className="text-xs text-neutral-500">
                        {deviceLabel(session.device)}
                        {place && ` · ${place}`}
                    </span>
                    {session.converted && <span className="text-xs font-medium text-ink">Berkonversi</span>}
                </span>
            </summary>
            <div className="border-t border-neutral-100">
                {rows.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-neutral-500">Tidak ada kejadian tercatat</p>
                ) : (
                    <>
                        <ol className="relative flex flex-col px-3 py-2 before:absolute before:top-4 before:bottom-4 before:left-6 before:w-px before:-translate-x-1/2 before:bg-neutral-200">
                            {visible.map((step) => (
                                <StepRow key={step.key} step={step} />
                            ))}
                        </ol>
                        {rows.length > visible.length && (
                            <div className="px-4 pb-3">
                                <button type="button" className={buttonClass} onClick={() => setShowAll(true)}>
                                    Tampilkan semua ({formatNumber(rows.length)})
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </details>
    );
}

/**
 * Sessions grouped by local date, newest day and newest session first. Each session is collapsible
 * (only the latest starts open) and lists its events in time order, with repeats folded together.
 */
export default function JourneyTimeline({ journey }: { journey: JourneyDay[] }) {
    if (journey.length === 0) return <EmptyState>Belum ada sesi untuk pengunjung ini</EmptyState>;

    const days = [...journey]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((day) => ({
            ...day,
            sessions: [...day.sessions].sort(
                (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
            ),
        }));
    const latest = days[0]?.sessions[0]?.id;

    return (
        <div className="flex flex-col gap-6">
            {days.map((day) => (
                <section key={day.date} aria-label={formatLongDate(day.date)} className="flex flex-col gap-2">
                    <h3 className="sticky top-14 z-10 bg-white/95 py-2 text-sm font-medium text-ink backdrop-blur-xs">
                        {formatLongDate(day.date)}
                    </h3>
                    {day.sessions.map((session) => (
                        <SessionDetails key={session.id} session={session} open={session.id === latest} />
                    ))}
                </section>
            ))}
        </div>
    );
}
