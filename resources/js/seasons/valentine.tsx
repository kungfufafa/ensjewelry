import '../../css/seasons/valentine.css';

import { useId } from 'react';
import type { CSSProperties } from 'react';

import { responsivePhoto, seasonHeroPhotoSizes } from '../lib/site';

import type { Season } from './types';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** A four-point sparkle, the shape of light catching a cut stone. */
const sparkle = 'M0-10C.9-3.2 3.2-.9 10 0 3.2.9.9 3.2 0 10-.9 3.2-3.2.9-10 0-3.2-.9-.9-3.2 0-10Z';

/** A heart with a pointed tip, centred on 0,0 and about 20 wide: the outline of a heart-cut stone. */
const heart =
    'M0 9.5L-8.2.8C-10.6-1.6-10.4-5.8-7.7-8-5.1-10.1-1.7-9.3 0-6.6 1.7-9.3 5.1-10.1 7.7-8 10.4-5.8 10.6-1.6 8.2.8Z';

/** The facets of a heart cut: a table in the middle, lines out to the lobes and down to the tip. */
const heartFacets =
    'M-3.6-2.4L0-5 3.6-2.4 0 3.2Z M0-6.6V-5 M-7.7-8L-3.6-2.4 M7.7-8L3.6-2.4 M-8.2.8L-3.6-2.4 M8.2.8L3.6-2.4 M0 3.2V9.5 M-8.2.8L0 3.2 8.2.8';

/** One ring of rose petals: n scallops between radius `inner` (the notches) and `outer` (the petal tips). */
function petals(n: number, inner: number, outer: number, turn: number) {
    const step = (Math.PI * 2) / n;
    const at = (radius: number, angle: number) =>
        `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;

    return (
        Array.from({ length: n }, (_, index) => {
            const a0 = turn + index * step;
            const a1 = a0 + step;

            return `${index === 0 ? `M${at(inner, a0)}` : ''}C${at(outer, a0 + step * 0.12)} ${at(outer, a1 - step * 0.12)} ${at(inner, a1)}`;
        }).join('') + 'Z'
    );
}

/* A rose seen from above, drawn once: three rings of petals and a spiral heart, about 32 wide around 0,0. */
const roseOuter = petals(5, 10.5, 17, -Math.PI / 2);
const roseMiddle = petals(5, 6.6, 11.5, -Math.PI / 2 + Math.PI / 5);
const roseInner = petals(4, 3.4, 7, 0.4);
const roseSpiral = 'M.4.6C1.6.2 1.5-1.4.2-1.6-1.6-1.9-2.6.2-1.7 1.7-.6 3.4 2.4 3.2 3.2 1.2';
const leaf = 'M0 0C5-5.2 13-5.6 19 0 13 5.6 5 5.2 0 0Z';
const leafRib = 'M1.5 0H16';

/**
 * A line-drawn rose in gold over a soft wine-rose fill, with two leaves. Drawn inside a parent <svg>, which
 * defines the two gradients it names.
 */
function RoseGlyph({ petal, line }: { petal: string; line: string }) {
    return (
        <g strokeLinejoin="round" strokeLinecap="round">
            {[150, 18].map((angle) => (
                <g key={angle} transform={`rotate(${angle}) translate(12 0)`}>
                    <path d={leaf} fill="#3a1a1f" fillOpacity="0.55" stroke={line} strokeWidth="0.9" />
                    <path d={leafRib} stroke={line} strokeWidth="0.6" opacity="0.8" />
                </g>
            ))}
            <path d={roseOuter} fill={petal} stroke={line} strokeWidth="1" />
            <path d={roseMiddle} fill={petal} stroke={line} strokeWidth="0.9" />
            <path d={roseInner} fill={petal} stroke={line} strokeWidth="0.8" />
            <path d={roseSpiral} stroke={line} strokeWidth="0.8" />
        </g>
    );
}

/** The gradients a rose names, under ids derived from one useId(). */
function RoseDefs({ id }: { id: string }) {
    return (
        <>
            <radialGradient id={`${id}petal`} cx="0.42" cy="0.38" r="0.7">
                <stop offset="0" stopColor="#e7a1b0" />
                <stop offset="0.55" stopColor="#b44a64" />
                <stop offset="1" stopColor="#6b1b30" />
            </radialGradient>
            <linearGradient id={`${id}line`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fbe7b8" />
                <stop offset="1" stopColor="#d2ad66" />
            </linearGradient>
        </>
    );
}

/* The chain: six swags of a fine gold chain set with small diamonds across a 1440-wide box, a rose at each
   hook and a small heart charm at the foot of each swag. Worked out once, so server and browser agree. */
const SWAG = 240;
const SAG = 46;
const HOOKS = 7;
const TOP = 10;

const chain = Array.from({ length: HOOKS - 1 }, (_, index) => {
    const x = index * SWAG;

    return `${index === 0 ? `M${x} ${TOP}` : ''}Q${x + SWAG / 2} ${TOP + SAG * 2} ${x + SWAG} ${TOP}`;
}).join('');

const stones = Array.from({ length: HOOKS - 1 }).flatMap((_, swag) =>
    Array.from({ length: 11 }, (_, index) => {
        const t = (index + 1) / 12;

        return {
            x: swag * SWAG + t * SWAG,
            y: TOP + 2 * (1 - t) * t * SAG * 2,
            n: swag * 11 + index,
        };
    }),
);

function Chain({ className }: { className: string }) {
    const id = useId();
    const glow = `${id}glow`;
    const ruby = `${id}ruby`;
    const petal = `url(#${id}petal)`;
    const line = `url(#${id}line)`;

    return (
        <svg className={`valentine-chain ${className}`} viewBox="0 -14 1440 150" fill="none">
            <defs>
                <RoseDefs id={id} />
                <radialGradient id={glow}>
                    <stop offset="0" stopColor="#fff3dc" stopOpacity="0.9" />
                    <stop offset="0.5" stopColor="#f6cfa0" stopOpacity="0.25" />
                    <stop offset="1" stopColor="#f6cfa0" stopOpacity="0" />
                </radialGradient>
                <linearGradient id={ruby} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f08ba0" />
                    <stop offset="0.5" stopColor="#b3243f" />
                    <stop offset="1" stopColor="#5a0c1d" />
                </linearGradient>
            </defs>
            <path d={chain} stroke="#2a0d16" strokeWidth="2.4" opacity="0.6" />
            <path d={chain} stroke="#e6c98f" strokeWidth="1" strokeDasharray="3 2.2" />
            {[0, 1].map((group) => (
                <g
                    className="s-twinkle"
                    key={group}
                    style={{ '--s-delay': `${group * -1.65}s`, '--s-dur': '3.3s', '--s-low': '0.15' } as Vars}
                >
                    {stones
                        .filter((stone) => stone.n % 2 === group)
                        .map((stone) => (
                            <circle key={stone.n} cx={stone.x} cy={stone.y} r="9" fill={`url(#${glow})`} />
                        ))}
                </g>
            ))}
            {stones.map((stone) => (
                <circle
                    key={stone.n}
                    cx={stone.x.toFixed(1)}
                    cy={stone.y.toFixed(1)}
                    r={stone.n % 2 ? 1.5 : 2.1}
                    fill={stone.n % 2 ? '#e6c98f' : '#fffaf0'}
                    stroke="#c9a35d"
                    strokeWidth="0.5"
                />
            ))}
            {Array.from({ length: HOOKS - 1 }, (_, swag) => (
                <g key={swag} transform={`translate(${swag * SWAG + SWAG / 2} ${TOP + SAG})`}>
                    <path d="M0 0v9" stroke="#e6c98f" strokeWidth="0.9" />
                    <g transform="translate(0 17) scale(0.78)">
                        <path
                            d={heart}
                            fill={swag % 2 ? '#e6c98f' : `url(#${ruby})`}
                            stroke="#f6e2b4"
                            strokeWidth="0.7"
                        />
                        <path d={heartFacets} stroke="#fff" strokeWidth="0.35" opacity="0.5" />
                    </g>
                </g>
            ))}
            {Array.from({ length: HOOKS }, (_, index) => (
                <g key={index} transform={`translate(${index * SWAG} ${TOP}) scale(1.3)`}>
                    <RoseGlyph petal={petal} line={line} />
                </g>
            ))}
        </svg>
    );
}

/** A faceted heart-cut stone on a short gold bail: ruby or diamond. */
function HeartStone({ kind }: { kind: 'ruby' | 'diamond' | 'gold' }) {
    const id = useId();
    const stops: Record<typeof kind, [string, string, string]> = {
        ruby: ['#f39aae', '#b3243f', '#4f0a19'],
        diamond: ['#ffffff', '#eceff3', '#aeb9c2'],
        gold: ['#fff0c4', '#dcb466', '#7c5a1d'],
    };
    const [light, mid, dark] = stops[kind];

    return (
        <svg className="valentine-stone" viewBox="-12 -16 24 27" fill="none">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={light} />
                    <stop offset="0.5" stopColor={mid} />
                    <stop offset="1" stopColor={dark} />
                </linearGradient>
            </defs>
            <circle cx="0" cy="-13" r="1.8" stroke="#e6c98f" strokeWidth="0.8" />
            <path d="M0-11.2v3.2" stroke="#e6c98f" strokeWidth="0.8" />
            <path d={heart} fill={`url(#${id})`} stroke="#ecd29a" strokeWidth="0.6" strokeLinejoin="round" />
            <path
                d={heartFacets}
                stroke={kind === 'diamond' ? '#8d9aa4' : '#fff'}
                strokeWidth="0.3"
                opacity={kind === 'diamond' ? 0.8 : 0.45}
                strokeLinejoin="round"
            />
            {/* The animation sets its own transform, so the placement lives on a wrapper */}
            <g transform="translate(5 -5) scale(0.32)">
                <path className="s-glint" d={sparkle} fill="#fff" />
            </g>
        </svg>
    );
}

/**
 * Two interlocking rings in gold, one set with a solitaire: an engagement ring and its pair. Each band passes
 * over the other once (the masks cut the band underneath at the crossing), so they read as linked.
 */
function Rings({ className = 'valentine-rings' }: { className?: string }) {
    const id = useId();
    const gold = `${id}gold`;
    const stone = `${id}stone`;

    return (
        <svg className={className} viewBox="0 0 200 150" fill="none">
            <defs>
                <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff0c6" />
                    <stop offset="0.45" stopColor="#e2bf74" />
                    <stop offset="1" stopColor="#a17a32" />
                </linearGradient>
                <linearGradient id={stone} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ffffff" />
                    <stop offset="1" stopColor="#c3ccd3" />
                </linearGradient>
                <mask id={`${id}a`} maskUnits="userSpaceOnUse">
                    <rect width="200" height="150" fill="#fff" />
                    <circle cx="100" cy="127.5" r="7.5" fill="#000" />
                </mask>
                <mask id={`${id}b`} maskUnits="userSpaceOnUse">
                    <rect width="200" height="150" fill="#fff" />
                    <circle cx="100" cy="50.5" r="7.5" fill="#000" />
                </mask>
            </defs>
            <g mask={`url(#${id}a)`}>
                <circle cx="78" cy="89" r="45" stroke={`url(#${gold})`} strokeWidth="5" />
                <circle cx="78" cy="89" r="45" stroke="#fff6dc" strokeWidth="0.6" opacity="0.7" />
            </g>
            <g mask={`url(#${id}b)`}>
                <circle cx="122" cy="89" r="45" stroke={`url(#${gold})`} strokeWidth="5" />
                <circle cx="122" cy="89" r="45" stroke="#fff6dc" strokeWidth="0.6" opacity="0.7" />
            </g>
            {/* The solitaire: a crown of claws and a brilliant on top of the left ring */}
            <g transform="translate(78 41)" strokeLinejoin="round">
                <path d="M-6 3L-3.5-3M6 3L3.5-3" stroke={`url(#${gold})`} strokeWidth="2" />
                <path d="M-11-5h22l-11 14z" fill={`url(#${stone})`} stroke="#e2bf74" strokeWidth="1" />
                <path d="M-11-5l4.5-6h13l4.5 6" fill="#fff" stroke="#e2bf74" strokeWidth="1" />
                <path d="M-6.5-11l3 6 3.5-6 3.5 6 3-6M-3.5-5l3.5 14 3.5-14" stroke="#9aa7b0" strokeWidth="0.5" />
            </g>
            <g transform="translate(96 26) scale(0.62)">
                <path className="s-glint" d={sparkle} fill="#fff" />
            </g>
        </svg>
    );
}

interface Hang {
    kind: 'rings' | 'ruby' | 'diamond' | 'gold';
    /** Distance from the right edge, as a CSS length. */
    right: string;
    /** The ribbon's length in px. */
    length: number;
    /** The ornament's width in px. */
    size: number;
    on: 'all' | 'wide';
    delay: number;
}

const hangs: Hang[] = [
    { kind: 'ruby', right: '19%', length: 196, size: 44, on: 'wide', delay: -3.2 },
    { kind: 'rings', right: '6%', length: 150, size: 210, on: 'all', delay: -0.6 },
    { kind: 'diamond', right: '2.2%', length: 330, size: 32, on: 'wide', delay: -2.4 },
];

/** Rose petals falling through the right of the hero; placed in % of their box. A phone keeps two. */
const falling = [
    { left: 10, top: 4, size: 24, delay: 0, turn: 160, side: 40, on: 'all' },
    { left: 44, top: 0, size: 18, delay: -4.4, turn: -140, side: -30, on: 'wide' },
    { left: 76, top: 10, size: 26, delay: -8.6, turn: 200, side: 36, on: 'all' },
    { left: 58, top: 36, size: 17, delay: -2.2, turn: -180, side: 28, on: 'wide' },
];

/** Tiny hearts that glint in place among the petals. */
const glints = [
    { left: 30, top: 18, size: 14, delay: 0, on: 'all' },
    { left: 66, top: 56, size: 11, delay: -1.6, on: 'wide' },
    { left: 88, top: 78, size: 15, delay: -2.4, on: 'wide' },
];

function Petal() {
    const id = useId();

    return (
        <svg viewBox="-10 -10 20 20">
            <defs>
                <radialGradient id={id} cx="0.35" cy="0.3" r="0.8">
                    <stop offset="0" stopColor="#f1b5c2" />
                    <stop offset="0.6" stopColor="#c4566f" />
                    <stop offset="1" stopColor="#7d2238" />
                </radialGradient>
            </defs>
            <path d="M0-9C6-7 9 0 4 6 2 8.5-2 8.5-4 6-9 0-6-7 0-9Z" fill={`url(#${id})`} />
            <path d="M0-6.5C1 -2 1 2 0 6" stroke="#f7d0d8" strokeWidth="0.5" fill="none" opacity="0.6" />
        </svg>
    );
}

/** The hero: a jewelled chain of roses across the top, hearts and the rings hanging at the right, petals falling. */
function Scene() {
    return (
        <div className="valentine-scene">
            {hangs.map((hang) => (
                <div
                    className="valentine-hang s-sway"
                    data-on={hang.on}
                    data-kind={hang.kind}
                    key={hang.kind}
                    style={
                        {
                            '--right': hang.right,
                            '--len': `${hang.length}px`,
                            '--size': `${hang.size}px`,
                            '--s-delay': `${hang.delay}s`,
                            '--s-dur': `${6.5 + hang.size / 40}s`,
                            '--s-angle': `${hang.kind === 'rings' ? 1.4 : 2.8}deg`,
                        } as Vars
                    }
                >
                    <span className="valentine-hang__ribbon" />
                    {hang.kind === 'rings' ? <Rings /> : <HeartStone kind={hang.kind} />}
                </div>
            ))}
            <Chain className="valentine-chain--hero" />
            <div className="valentine-petals">
                {falling.map((item, index) => (
                    <span
                        className="valentine-petal s-drift"
                        data-on={item.on}
                        key={index}
                        style={
                            {
                                left: `${item.left}%`,
                                top: `${item.top}%`,
                                width: item.size,
                                height: item.size,
                                '--s-delay': `${item.delay}s`,
                                '--s-dur': '12s',
                                '--s-rise': 'var(--valentine-fall, 240px)',
                                '--s-sideways': `${item.side}px`,
                                '--s-turn': `${item.turn}deg`,
                                '--s-peak': '0.95',
                            } as Vars
                        }
                    >
                        <Petal />
                    </span>
                ))}
                {glints.map((item, index) => (
                    <svg
                        className="valentine-glint"
                        data-on={item.on}
                        viewBox="-11 -11 22 22"
                        key={`g${index}`}
                        style={{ left: `${item.left}%`, top: `${item.top}%`, width: item.size, height: item.size }}
                    >
                        <path
                            className="s-glint"
                            d={heart}
                            fill="currentColor"
                            style={{ '--s-delay': `${item.delay}s`, '--s-dur': '3.6s', '--s-low': '0.25' } as Vars}
                        />
                    </svg>
                ))}
            </div>
        </div>
    );
}

/** The campaign band: the chain along its top, two heart stones at the far right and the rings, faint, behind. */
function CampaignArt() {
    return (
        <>
            <Chain className="valentine-chain--band" />
            <Rings className="valentine-band-rings" />
            {(
                [
                    { kind: 'ruby', right: '1.4%', len: 64, size: 30, delay: 0 },
                    { kind: 'diamond', right: '4.3%', len: 26, size: 22, delay: -2 },
                ] as const
            ).map((item) => (
                <div
                    className="valentine-hang valentine-hang--band s-sway"
                    key={item.kind}
                    style={
                        {
                            '--right': item.right,
                            '--len': `${item.len}px`,
                            '--size': `${item.size}px`,
                            '--s-dur': '7s',
                            '--s-delay': `${item.delay}s`,
                        } as Vars
                    }
                >
                    <span className="valentine-hang__ribbon" />
                    <HeartStone kind={item.kind} />
                </div>
            ))}
        </>
    );
}

/** The footer's top edge: a taut gold chain set with small diamonds, a rose every 180px and a heart between. */
function FooterArt() {
    const id = useId();
    const petal = `url(#${id}petal)`;
    const line = `url(#${id}line)`;

    return (
        <svg className="valentine-footer-chain" viewBox="0 -26 1440 52" fill="none">
            <defs>
                <RoseDefs id={id} />
            </defs>
            <path d="M0 0H1440" stroke="#2a0d16" strokeWidth="2.4" opacity="0.6" />
            <path d="M0 0H1440" stroke="#e6c98f" strokeWidth="1" strokeDasharray="3 2.2" />
            {Array.from({ length: 8 }, (_, index) => (
                <g key={index} transform={`translate(${index * 180 + 90} 0) scale(0.62)`}>
                    <path d={heart} fill="#e6c98f" stroke="#f6e2b4" strokeWidth="0.7" />
                    <path d={heartFacets} stroke="#fff" strokeWidth="0.35" opacity="0.5" />
                </g>
            ))}
            {Array.from({ length: 9 }, (_, index) => (
                <g key={index} transform={`translate(${index * 180} 0) scale(0.9)`}>
                    <RoseGlyph petal={petal} line={line} />
                </g>
            ))}
        </svg>
    );
}

/** The emblem: a heart-cut stone with its facets and a small sparkle, in one colour. */
function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="none">
            <path
                d={heart}
                fill="currentColor"
                fillOpacity="0.16"
                stroke="currentColor"
                strokeWidth="1"
                strokeLinejoin="round"
            />
            <path d={heartFacets} stroke="currentColor" strokeWidth="0.5" strokeLinejoin="round" opacity="0.75" />
            <path transform="translate(9.5 -9) scale(0.28)" d={sparkle} fill="currentColor" />
        </svg>
    );
}

const message = "Halo En's Collections, saya sedang mencari cincin lamaran untuk Valentine 2027. Boleh dibantu?";

const valentine: Season = {
    name: 'Valentine',
    bar: {
        text: 'Musim lamaran Valentine 2027',
        link: 'Tanya lewat WhatsApp',
        message,
    },
    eyebrow: 'Edisi Valentine 2027',
    lead: "Cincin lamaran dan cincin nikah berlian untuk momen Valentine, di tiga store En's Collections.",
    photo: {
        ...responsivePhoto('1529519195486-16945f0fb37f', 2000, 1250, seasonHeroPhotoSizes, 80),
        alt: 'Tangan menggenggam tangan pasangannya yang memakai cincin lamaran berlian',
    },
    event: {
        name: 'Valentine',
        date: '2027-02-14',
        greeting: 'Selamat Hari Valentine',
    },
    Scene,
    Ornament,
    campaign: {
        label: 'Cincin lamaran · Valentine 2027',
        headline: 'Siap melamar?',
        text: 'Pilih cincin lamaran berlian yang pas untuknya bersama tim kami. Tanyakan koleksi dan promo Valentine lewat WhatsApp.',
        cta: 'Konsultasi cincin lamaran',
        message,
        Art: CampaignArt,
    },
    footer: "Selamat Hari Valentine dari keluarga En's Collections",
    FooterArt,
};

export default valentine;
