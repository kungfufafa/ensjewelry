import { formatNumber } from '@/lib/analytics-format';
import type { Heatmap as HeatmapData } from '@/types/analytics';

import { EMPTY_CELL, SEQUENTIAL } from './palette';
import { EmptyState } from './ui';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const hour = (h: number) => `${String(h).padStart(2, '0')}.00`;

function shade(sessions: number, max: number): string {
    if (sessions <= 0 || max <= 0) return EMPTY_CELL;
    const index = Math.min(SEQUENTIAL.length - 1, Math.floor((sessions / max) * SEQUENTIAL.length));
    return SEQUENTIAL[Math.max(0, index)];
}

/** Sessions by local day-of-week × hour: one sequential hue, values in every cell's title. */
export default function Heatmap({ heatmap }: { heatmap: HeatmapData }) {
    if (heatmap.max === 0) return <EmptyState />;
    const lookup = new Map(heatmap.cells.map((cell) => [`${cell.dow}-${cell.hour}`, cell.sessions]));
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
            <div className="relative overflow-x-auto pb-1">
                <div
                    role="table"
                    aria-label="Sesi per hari dan jam"
                    className="grid min-w-[560px] gap-0.5"
                    style={{ gridTemplateColumns: '3.25rem repeat(24, minmax(0, 1fr))' }}
                >
                    <div role="row" className="contents">
                        <span role="columnheader">
                            <span className="sr-only">Hari</span>
                        </span>
                        {Array.from({ length: 24 }, (_, h) => (
                            <span
                                role="columnheader"
                                key={h}
                                className="pb-1 text-center text-[10px] text-neutral-500 tabular-nums"
                            >
                                <span aria-hidden="true">{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</span>
                                <span className="sr-only">{hour(h)}</span>
                            </span>
                        ))}
                    </div>
                    {DAYS.map((day, d) => (
                        <div role="row" key={day} className="contents">
                            <span role="rowheader" className="pr-2 text-[11px] leading-6 text-neutral-500">
                                {day.slice(0, 3)}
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
                                        className="h-6 rounded-[3px] transition hover:outline-2 hover:outline-ink"
                                        style={{ background: shade(sessions, heatmap.max) }}
                                    />
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-neutral-500" aria-hidden="true">
                <span>0</span>
                <span className="flex gap-0.5">
                    <span className="h-3 w-5 rounded-[2px]" style={{ background: EMPTY_CELL }} />
                    {SEQUENTIAL.map((color) => (
                        <span key={color} className="h-3 w-5 rounded-[2px]" style={{ background: color }} />
                    ))}
                </span>
                <span>{formatNumber(heatmap.max)} sesi</span>
            </div>
        </div>
    );
}
