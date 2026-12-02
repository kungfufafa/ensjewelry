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
} from '@/lib/analytics-format';
import type { JourneyDay, JourneyEvent, JourneySession } from '@/types/analytics';

import { IconClick, IconEye, IconPage, IconStar } from './icons';
import { Badge, EmptyState } from './ui';

function EventRow({ event }: { event: JourneyEvent }) {
    const conversion = !!event.goal;
    const Icon = conversion
        ? IconStar
        : event.kind === 'pageview'
          ? IconPage
          : event.kind === 'section'
            ? IconEye
            : IconClick;
    const detail =
        event.kind === 'pageview'
            ? event.title || event.path
            : event.kind === 'section'
              ? `#${event.section}`
              : event.label || event.target || event.section;

    return (
        <li
            className={`relative flex gap-3 rounded-lg py-1.5 pr-2 pl-1 ${conversion ? 'bg-orange-50 ring-1 ring-orange-200' : ''}`}
        >
            <span
                aria-hidden="true"
                className={`relative z-[1] mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
                    conversion ? 'bg-brand text-ink ring-orange-50' : 'bg-neutral-100 text-neutral-600'
                }`}
            >
                <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span className="font-medium text-ink">{eventLabel(event.name)}</span>
                    {conversion && <Badge tone="brand">Konversi · {goalLabel(event.goal)}</Badge>}
                    <time dateTime={event.occurredAt} className="text-xs text-neutral-500 tabular-nums">
                        {formatTime(event.occurredAt, true)}
                    </time>
                </p>
                {detail && <p className="truncate text-xs text-neutral-600">{detail}</p>}
                {event.kind === 'pageview' && (
                    <p className="text-xs text-neutral-500">
                        {event.path}
                        {event.engagedMs > 0 && <> · aktif {formatDuration(event.engagedMs)}</>}
                        {event.scrollDepth > 0 && <> · gulir {event.scrollDepth}%</>}
                    </p>
                )}
            </div>
        </li>
    );
}

function SessionCard({ session }: { session: JourneySession }) {
    const source = session.source || session.referrerHost;
    return (
        <article className="rounded-xl border border-neutral-200 bg-white">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-neutral-100 px-4 py-2.5">
                <time dateTime={session.startedAt} className="text-sm font-semibold text-ink tabular-nums">
                    {formatTime(session.startedAt)}
                </time>
                <span className="text-xs text-neutral-500">Sesi ke-{formatNumber(session.sessionNumber)}</span>
                <span className="text-xs text-neutral-500">{formatDuration(session.durationMs)}</span>
                <span className="text-xs text-neutral-500">
                    {channelLabel(session.channel)}
                    {source && ` · ${source}`}
                    {session.campaign && ` · ${session.campaign}`}
                </span>
                <span className="text-xs text-neutral-500">
                    {deviceLabel(session.device)}
                    {session.city ? ` · ${session.city}` : session.country ? ` · ${countryName(session.country)}` : ''}
                </span>
                {session.converted && <Badge tone="brand">Konversi</Badge>}
            </header>
            {session.events.length === 0 ? (
                <p className="px-4 py-3 text-sm text-neutral-500">Tidak ada kejadian tercatat.</p>
            ) : (
                <ol className="relative flex flex-col gap-0.5 px-3 py-2 before:absolute before:top-4 before:bottom-4 before:left-[23px] before:w-px before:bg-neutral-200">
                    {session.events.map((event) => (
                        <EventRow key={event.id} event={event} />
                    ))}
                </ol>
            )}
        </article>
    );
}

/** Sessions grouped by local date (newest day first), each with its events in time order. */
export default function JourneyTimeline({ journey }: { journey: JourneyDay[] }) {
    if (journey.length === 0) return <EmptyState>Belum ada sesi untuk pengunjung ini.</EmptyState>;

    return (
        <div className="flex flex-col gap-6">
            {journey.map((day) => (
                <section key={day.date} aria-label={formatLongDate(day.date)} className="flex flex-col gap-3">
                    <h3 className="sticky top-14 z-20 -mx-1 bg-white/95 px-1 py-1 text-xs font-semibold tracking-wide text-neutral-500 uppercase backdrop-blur lg:top-0">
                        {formatLongDate(day.date)}
                    </h3>
                    {day.sessions.map((session) => (
                        <SessionCard key={session.id} session={session} />
                    ))}
                </section>
            ))}
        </div>
    );
}
