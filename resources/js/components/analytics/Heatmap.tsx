import { formatNumber } from '@/lib/analytics-format';
import type { Heatmap as HeatmapData } from '@/types/analytics';

import { EMPTY_CELL, SEQUENTIAL } from './palette';
import { ChartDataTable, EmptyState } from './ui';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const hour = (h: number) => `${String(h).padStart(2, '0')}.00`;

interface Bin {
    color: string;
    from: number;
    to: number;
}

/**
 * Integer bins over 1..max: one per count when max is small, at most SEQUENTIAL.length otherwise,
 * with colours spread evenly over the ramp so the darkest step always means the busiest cell.
 */
function bins(max: number): Bin[] {
    const count = Math.min(SEQUENTIAL.length, max);
    return Array.from({ length: count }, (_, i) => {
        const step = count === 1 ? SEQUENTIAL.length - 1 : Math.round((i * (SEQUENTIAL.length - 1)) / (count - 1));
        return {
            color: SEQUENTIAL[step],
            from: Math.floor((i * max) / count) + 1,
            to: Math.floor(((i + 1) * max) / count),
        };
    });
}

function shade(sessions: number, scale: Bin[]): string {
    if (sessions <= 0) return EMPTY_CELL;
    return (scale.find((bin) => sessions <= bin.to) ?? scale[scale.length - 1]).color;
}

const range = (bin: Bin) =>
    bin.from === bin.to ? formatNumber(bin.from) : `${formatNumber(bin.from)}–${formatNumber(bin.to)}`;

/** Sessions by local day-of-week × hour: one sequential hue, values in every cell's title. */
export default function Heatmap({ heatmap }: { heatmap: HeatmapData }) {
    if (heatmap.max === 0) return <EmptyState />;
    const lookup = new Map(heatmap.cells.map((cell) => [`${cell.dow}-${cell.hour}`, cell.sessions]));
    const scale = bins(heatmap.max);
    const busiest = heatmap.cells.reduce(
        (best, cell) => (cell.sessions > best.sessions ? cell : best),
        heatmap.cells[0],
    );

    return (
        <div className="flex flex-col gap-3">
            <p className="text-xs text-neutral-500">
                Paling ramai:{' '}
                <span className="font-medium text-ink">
                    {DAYS[busiest.dow - 1]}, {hour(busiest.hour)}
                </span>{' '}
                ({formatNumber(busiest.sessions)} sesi)
            </p>
            <div
                role="table"
                aria-label="Sesi per hari dan jam"
                className="grid grid-cols-[1.75rem_repeat(24,minmax(0,1fr))] gap-px sm:grid-cols-[3.25rem_repeat(24,minmax(0,1fr))] sm:gap-0.5"
            >
                <div role="row" className="contents">
                    <span role="columnheader">
                        <span className="sr-only">Hari</span>
                    </span>
                    {Array.from({ length: 24 }, (_, h) => (
                        <span
                            role="columnheader"
                            key={h}
                            className="pb-1 text-[10px] text-neutral-500 tabular-nums sm:text-center"
                        >
                            {/* Every 6 hours on phones, every 3 from sm up; labels may overflow their narrow column. */}
                            <span
                                aria-hidden="true"
                                className={`block overflow-visible whitespace-nowrap ${h % 6 === 0 ? '' : h % 3 === 0 ? 'max-sm:invisible' : 'invisible'}`}
                            >
                                {String(h).padStart(2, '0')}
                            </span>
                            <span className="sr-only">{hour(h)}</span>
                        </span>
                    ))}
                </div>
                {DAYS.map((day, d) => (
                    <div role="row" key={day} className="contents">
                        <span
                            role="rowheader"
                            className="flex items-center pr-1 text-[10px] text-neutral-500 sm:pr-2 sm:text-[11px]"
                        >
                            <span aria-hidden="true">{day.slice(0, 3)}</span>
                            <span className="sr-only">{day}</span>
                        </span>
                        {Array.from({ length: 24 }, (_, h) => {
                            const sessions = lookup.get(`${d + 1}-${h}`) ?? 0;
                            const text = `${day} ${hour(h)}: ${formatNumber(sessions)} sesi`;
                            return (
                                <span
                                    role="cell"
                                    key={h}
                                    title={text}
                                    aria-label={text}
                                    className="aspect-square rounded-[2px] sm:aspect-auto sm:h-6 sm:rounded-[3px]"
                                    style={{ background: shade(sessions, scale) }}
                                />
                            );
                        })}
                    </div>
                ))}
            </div>
            <ul
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-500 tabular-nums"
                aria-label="Skala warna"
            >
                {[
                    { color: EMPTY_CELL, label: '0' },
                    ...scale.map((bin) => ({ color: bin.color, label: range(bin) })),
                ].map((item) => (
                    <li key={item.color} className="flex items-center gap-1">
                        <span aria-hidden="true" className="size-3 rounded-[2px]" style={{ background: item.color }} />
                        {item.label}
                    </li>
                ))}
                <li>sesi</li>
            </ul>
            <ChartDataTable
                caption="Sesi per hari dan jam"
                headers={['Hari', 'Jam', 'Sesi']}
                rows={[...heatmap.cells]
                    .filter((cell) => cell.sessions > 0)
                    .sort((a, b) => a.dow - b.dow || a.hour - b.hour)
                    .map((cell) => [DAYS[cell.dow - 1], hour(cell.hour), formatNumber(cell.sessions)])}
            />
        </div>
    );
}
