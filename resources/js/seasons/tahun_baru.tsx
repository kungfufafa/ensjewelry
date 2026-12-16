import '../../css/seasons/tahun_baru.css';

import { useId } from 'react';
import type { CSSProperties } from 'react';

import { Sparkles, scatter } from './effects';
import type { Season } from './types';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/* Worked out once, so the server and the browser draw the same burst. */
function rays(count: number, inner: number, outer: number, turn = 0): string {
    return Array.from({ length: count }, (_, index) => {
        const angle = ((Math.PI * 2) / count) * (index + turn) - Math.PI / 2;
        const at = (radius: number) =>
            `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;

        return `M${at(inner)}L${at(outer)}`;
    }).join('');
}

const outerRing = rays(18, 14, 42);
const innerRing = rays(18, 7, 24, 0.5);

/** One firework at the top of its bloom, in hairlines: two rings of rays over a soft glow. */
function Burst({ color }: { color: string }) {
    const id = useId();

    return (
        <svg viewBox="-60 -60 120 120" fill="none">
            <defs>
                <radialGradient id={id}>
                    <stop offset="0" stopColor={color} stopOpacity="0.3" />
                    <stop offset="0.5" stopColor={color} stopOpacity="0.08" />
                    <stop offset="1" stopColor={color} stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle r="58" fill={`url(#${id})`} />
            <path d={outerRing} stroke={color} strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
            <path d={innerRing} stroke="#fff" strokeWidth="0.6" strokeLinecap="round" opacity="0.6" />
        </svg>
    );
}

/* Champagne gold and platinum, in the sky she looks up at: the top right, clear of her face. */
const fireworks = [
    { color: '#f3d58c', left: 88, top: 22, size: 230, delay: 0 },
    { color: '#e4ebf6', left: 73, top: 12, size: 130, delay: -3.4, wide: true },
    { color: '#f3d58c', left: 96, top: 54, size: 110, delay: -6.1, wide: true },
];

/** Midnight and champagne, with fireworks blooming one after another, far off, and a few stars. */
function Scene() {
    return (
        <>
            {fireworks.map((firework, index) => (
                <span
                    className="tb-burst"
                    data-wide={firework.wide || undefined}
                    key={index}
                    style={
                        {
                            '--left': `${firework.left}%`,
                            '--top': `${firework.top}%`,
                            width: firework.size,
                            '--s-delay': `${firework.delay}s`,
                            '--s-dur': `${9 + index * 1.5}s`,
                        } as Vars
                    }
                >
                    <Burst color={firework.color} />
                </span>
            ))}
            <Sparkles spots={scatter.filter((_, index) => index % 2 === 1)} />
        </>
    );
}

function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="none">
            <path d={rays(8, 3.4, 9.6)} stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
            <circle r="1.7" fill="currentColor" />
        </svg>
    );
}

const tahunBaru: Season = { Scene, Ornament };

export default tahunBaru;
