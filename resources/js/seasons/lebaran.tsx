import '../../css/seasons/lebaran.css';

import { useId } from 'react';
import type { CSSProperties } from 'react';

import { responsivePhoto, seasonHeroPhotoSizes } from '../lib/site';

import type { Season } from './types';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** A four-point sparkle, the shape of light catching a cut stone. */
const sparkle = 'M0-10C.9-3.2 3.2-.9 10 0 3.2.9.9 3.2 0 10-.9 3.2-3.2.9-10 0-3.2-.9-.9-3.2 0-10Z';

/** A star of `points` points centred on 0,0. Worked out once, so the server and the browser draw the same thing. */
function starPath(points: number, outer: number, inner: number) {
    const corners = Array.from({ length: points * 2 }, (_, index) => {
        const radius = index % 2 === 0 ? outer : inner;
        const angle = (Math.PI / points) * index - Math.PI / 2;

        return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
    });

    return `M${corners.join('L')}Z`;
}

/** The eight-point star of Islamic geometry (two interlaced squares), outer radius 10. */
const star8 = starPath(8, 10, 7.4);

/** A sharper eight-point star, for the small stars that glint around the crescent. */
const starGlint = starPath(8, 10, 4.4);

/**
 * The valance across the top of the hero and the band: a deep green frieze of eight-point stars linked by
 * small diamonds between fine gold rules, finished with a row of pointed drops, like a hanging textile border.
 */
function Frieze({ className }: { className: string }) {
    const id = useId();
    const stars = `${id}stars`;
    const drops = `${id}drops`;

    return (
        <svg className={`lebaran-frieze ${className}`} width="100%" height="58">
            <defs>
                <pattern id={stars} width="56" height="40" patternUnits="userSpaceOnUse">
                    <rect width="56" height="40" fill="#0a2e25" />
                    <g fill="none" stroke="#d9b872">
                        <path d="M0 3.5H56M0 36.5H56" strokeWidth="0.8" />
                        <path d="M0 6.5H56" strokeWidth="0.4" opacity="0.6" />
                        <path d={star8} transform="translate(28 21.5) scale(1.12)" strokeWidth="0.9" />
                        <path d={star8} transform="translate(28 21.5) scale(0.62) rotate(22.5)" strokeWidth="0.5" />
                        <path d="M0 14.5 6 21.5 0 28.5M56 14.5 50 21.5 56 28.5" strokeWidth="0.8" />
                        <path d="M6 21.5H16.5M39.5 21.5H50" strokeWidth="0.5" opacity="0.7" />
                    </g>
                    <circle cx="28" cy="21.5" r="1.8" fill="#d9b872" />
                    <circle cx="0" cy="21.5" r="1.2" fill="#d9b872" />
                    <circle cx="56" cy="21.5" r="1.2" fill="#d9b872" />
                </pattern>
                <pattern id={drops} y="40" width="28" height="18" patternUnits="userSpaceOnUse">
                    <path d="M0 0H28V1.5Q21.5 1.5 17.6 7L14 13.5 10.4 7Q6.5 1.5 0 1.5Z" fill="#0a2e25" />
                    <path
                        d="M0 1.5Q6.5 1.5 10.4 7L14 13.5 17.6 7Q21.5 1.5 28 1.5"
                        fill="none"
                        stroke="#d9b872"
                        strokeWidth="0.8"
                    />
                    <circle cx="14" cy="15.6" r="1.5" fill="#e8cd8c" />
                </pattern>
            </defs>
            <rect width="100%" height="40" fill={`url(#${stars})`} />
            <rect y="40" width="100%" height="18" fill={`url(#${drops})`} />
        </svg>
    );
}

type LanternKind = 'gold' | 'emerald';

const glassFills: Record<LanternKind, [string, string, string]> = {
    gold: ['#fff6d6', '#f6c766', '#a8641c'],
    emerald: ['#effbe0', '#7fc497', '#1d5a41'],
};

/**
 * A brass lantern (lampu gantung): a domed cap, six-sided glass glowing warm through pointed-arch windows,
 * and a tassel below. The glow behind it breathes slowly.
 */
/** `still` keeps the lantern's glow steady, for the small ones that would only add to the movement. */
function Lantern({ kind, still = false }: { kind: LanternKind; still?: boolean }) {
    const id = useId();
    const glass = `${id}glass`;
    const brass = `${id}brass`;
    const halo = `${id}halo`;
    const [light, mid, dark] = glassFills[kind];

    return (
        <svg className="lebaran-lantern" viewBox="-30 0 60 140" fill="none">
            <defs>
                <radialGradient id={glass} cx="0.5" cy="0.55" r="0.62">
                    <stop offset="0" stopColor={light} />
                    <stop offset="0.5" stopColor={mid} />
                    <stop offset="1" stopColor={dark} />
                </radialGradient>
                <linearGradient id={brass} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#8a6526" />
                    <stop offset="0.35" stopColor="#f1d898" />
                    <stop offset="0.6" stopColor="#d2ac5c" />
                    <stop offset="1" stopColor="#7a5720" />
                </linearGradient>
                <radialGradient id={halo}>
                    <stop offset="0" stopColor={kind === 'gold' ? '#ffd88a' : '#c8f0c0'} stopOpacity="0.75" />
                    <stop offset="0.45" stopColor={kind === 'gold' ? '#ffbe55' : '#8fd6a0'} stopOpacity="0.22" />
                    <stop offset="1" stopColor="#ffbe55" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle
                className={still ? undefined : 's-twinkle'}
                cy="66"
                r="44"
                fill={`url(#${halo})`}
                style={{ '--s-dur': '4.6s', '--s-low': '0.55' } as Vars}
            />
            <circle cy="4" r="3.2" stroke="#d9b872" strokeWidth="1.4" />
            <path d="M-2.5 7h5v4h-5Z" fill={`url(#${brass})`} />
            <path d="M-15 27C-15 17-6 12.5 0 11 6 12.5 15 17 15 27Z" fill={`url(#${brass})`} />
            <path d="M-11 22.5H11" stroke="#7a5720" strokeWidth="0.6" />
            <path d="M-6 22 0 16 6 22" stroke="#7a5720" strokeWidth="0.6" />
            <rect x="-18" y="27" width="36" height="4" rx="1" fill={`url(#${brass})`} />
            <path d="M-15 31H15L19 50V86L15 101H-15L-19 86V50Z" fill={`url(#${glass})`} />
            <g stroke="#c9a454" strokeWidth="1.2">
                <path d="M-7 31V101M7 31V101" />
                <path d="M-19 50H19M-19 86H19" />
            </g>
            <g stroke="#8a6526" strokeWidth="0.8">
                <path d="M-4.5 84V63Q-4.5 55.5 0 52 4.5 55.5 4.5 63V84" />
                <path d="M-16.5 84V66Q-16.5 60 -13 56.5-9.5 60-9.5 66V84M9.5 84V66Q9.5 60 13 56.5 16.5 60 16.5 66V84" />
                <path d="M-15 40.5H15M-15 95H15" opacity="0.7" />
            </g>
            <g fill="#8a6526">
                <circle cx="-11" cy="40.5" r="1.1" />
                <circle cx="0" cy="40.5" r="1.1" />
                <circle cx="11" cy="40.5" r="1.1" />
            </g>
            <ellipse cx="-11" cy="66" rx="1.6" ry="12" fill="#fff" opacity="0.35" />
            <rect x="-17" y="101" width="34" height="4" rx="1" fill={`url(#${brass})`} />
            <path d="M-12 105H12L4 117H-4Z" fill={`url(#${brass})`} />
            <circle cy="120" r="2.4" fill="#e3c47e" />
            <g stroke="#d9b872" strokeWidth="0.7" strokeLinecap="round">
                <path d="M0 122.5V137M-1.6 123V135.5M1.6 123V135.5M-3 123.5 -3.4 133.5M3 123.5 3.4 133.5" />
            </g>
            <rect x="-3.6" y="122.2" width="7.2" height="2.2" rx="1" fill="#c9a454" />
        </svg>
    );
}

/** The woven ketupat of Lebaran: a diamond of green palm leaf, checked by the weave, with gold edges and leaf tails. */
function Ketupat() {
    const id = useId();
    const sheen = `${id}sheen`;
    const cells = Array.from({ length: 16 }, (_, index) => ({ x: index % 4, y: Math.floor(index / 4) }));

    return (
        <svg className="lebaran-ketupat" viewBox="-26 0 52 100" fill="none">
            <defs>
                <linearGradient id={sheen} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
                    <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
                    <stop offset="1" stopColor="#000" stopOpacity="0.35" />
                </linearGradient>
            </defs>
            <path d="M0 0V14" stroke="#d9b872" strokeWidth="1" />
            <circle cy="14" r="1.6" fill="#e3c47e" />
            <path
                d="M-1 15C-5 11-9 8-13 8M1 15C4 10 7 6 11 5"
                stroke="#7fb06a"
                strokeWidth="2.2"
                strokeLinecap="round"
            />
            <g transform="translate(0 40) rotate(45)">
                {cells.map((cell) => (
                    <rect
                        key={`${cell.x}${cell.y}`}
                        x={-16 + cell.x * 8}
                        y={-16 + cell.y * 8}
                        width="8"
                        height="8"
                        fill={(cell.x + cell.y) % 2 === 0 ? '#2f7a52' : '#9cc47c'}
                    />
                ))}
                <path
                    d="M-8-16V16M0-16V16M8-16V16M-16-8H16M-16 0H16M-16 8H16"
                    stroke="#1b4a33"
                    strokeWidth="0.5"
                    opacity="0.6"
                />
                <rect x="-16" y="-16" width="32" height="32" fill={`url(#${sheen})`} />
                <rect x="-16" y="-16" width="32" height="32" stroke="#e0c27e" strokeWidth="1.3" />
            </g>
            <path
                d="M-1 63C-3 73-8 81-6 95M1 63C4 72 10 78 9 89"
                stroke="#6fa45c"
                strokeWidth="2.6"
                strokeLinecap="round"
            />
            <path
                d="M-1 63C-3 73-8 81-6 95M1 63C4 72 10 78 9 89"
                stroke="#b9d99a"
                strokeWidth="0.7"
                strokeLinecap="round"
            />
        </svg>
    );
}

/** A gold crescent with a soft halo and four small eight-point stars glinting around it. */
function Crescent() {
    const id = useId();
    const halo = `${id}halo`;
    const gold = `${id}gold`;
    const cut = `${id}cut`;

    return (
        <svg className="lebaran-crescent" viewBox="-70 -70 140 140" fill="none">
            <defs>
                <radialGradient id={halo}>
                    <stop offset="0" stopColor="#ffe6a6" stopOpacity="0.5" />
                    <stop offset="0.55" stopColor="#ffd27a" stopOpacity="0.14" />
                    <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
                </radialGradient>
                <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff3cc" />
                    <stop offset="0.45" stopColor="#e6c374" />
                    <stop offset="1" stopColor="#9c742c" />
                </linearGradient>
                <mask id={cut}>
                    <circle r="36" fill="#fff" />
                    <circle cx="15" cy="-10" r="30" fill="#000" />
                </mask>
            </defs>
            <circle
                className="s-glint"
                r="66"
                fill={`url(#${halo})`}
                style={{ '--s-dur': '6.4s', '--s-low': '0.7' } as Vars}
            />
            <circle r="36" fill={`url(#${gold})`} mask={`url(#${cut})`} />
            <circle r="36" stroke="#fff3cf" strokeWidth="0.5" mask={`url(#${cut})`} opacity="0.8" />
            {[
                { x: 30, y: 4, s: 0.95, d: 0, still: false },
                { x: 46, y: -32, s: 0.55, d: -1.8, still: false },
                { x: -44, y: -30, s: 0.45, d: -3.1, still: false },
                { x: 50, y: 30, s: 0.4, d: 0, still: true },
            ].map((item) => (
                <g key={`${item.x}`} transform={`translate(${item.x} ${item.y}) scale(${item.s})`}>
                    <path
                        className={item.still ? undefined : 's-glint'}
                        d={starGlint}
                        fill="#f6dc9a"
                        style={{ '--s-delay': `${item.d}s`, '--s-dur': '4.2s', '--s-low': '0.45' } as Vars}
                    />
                </g>
            ))}
        </svg>
    );
}

interface Hang {
    key: string;
    kind: 'gold' | 'emerald' | 'ketupat';
    /** Distance from the right edge on a wide screen, and on a phone. */
    right: string;
    rightSm: string;
    /** The cord's length in px on a wide screen (halved on a phone). */
    length: number;
    /** The ornament's width in px on a wide screen. */
    size: number;
    /** Which screens show it: all, 640px and up, or 1024px and up. */
    on: 'all' | 'wide' | 'large';
    delay: number;
    /** A steady glow (the small pair at the top left), so the corner does not add to the movement. */
    still?: boolean;
}

const hangs: Hang[] = [
    { key: 'a', kind: 'ketupat', right: '24.5%', rightSm: '-', length: 18, size: 38, on: 'large', delay: -2.6 },
    { key: 'b', kind: 'emerald', right: '18.5%', rightSm: '-', length: 110, size: 52, on: 'wide', delay: -1.1 },
    { key: 'c', kind: 'ketupat', right: '13%', rightSm: '43%', length: 54, size: 46, on: 'all', delay: -3.4 },
    { key: 'd', kind: 'gold', right: '7%', rightSm: '22%', length: 26, size: 78, on: 'all', delay: -0.5 },
    { key: 'e', kind: 'emerald', right: '2.2%', rightSm: '4%', length: 150, size: 54, on: 'all', delay: -4.2 },
    { key: 'f', kind: 'ketupat', right: '93%', rightSm: '-', length: 12, size: 34, on: 'large', delay: -1.9 },
    {
        key: 'g',
        kind: 'gold',
        right: '88.5%',
        rightSm: '-',
        length: 36,
        size: 46,
        on: 'large',
        delay: -3.7,
        still: true,
    },
];

/** Sparkles drifting up through the right of the hero; placed in % of their box. */
const sparkles = [
    { left: 14, top: 80, size: 9, delay: 0 },
    { left: 48, top: 60, size: 12, delay: -2.6 },
    { left: 80, top: 86, size: 8, delay: -5.1 },
    { left: 66, top: 30, size: 10, delay: -7.4 },
];

function Hanging({ hang }: { hang: Hang }) {
    return (
        <div
            className="lebaran-hang s-sway"
            data-on={hang.on}
            data-kind={hang.kind}
            style={
                {
                    '--right': hang.right,
                    '--right-sm': hang.rightSm,
                    '--len': `${hang.length}px`,
                    '--size': `${hang.size}px`,
                    '--s-delay': `${hang.delay}s`,
                    '--s-dur': `${6.5 + hang.size / 18}s`,
                    '--s-angle': `${hang.kind === 'ketupat' ? 3 : 2}deg`,
                } as Vars
            }
        >
            <span className="lebaran-hang__cord" />
            {hang.kind === 'ketupat' ? <Ketupat /> : <Lantern kind={hang.kind} still={hang.still} />}
        </div>
    );
}

/** The crescent, hung from the frieze on a fine cord tied to its upper horn, turning very slowly. */
function Moon({ className = '' }: { className?: string }) {
    return (
        <div
            className={`lebaran-moon s-sway ${className}`}
            style={{ '--s-dur': '12s', '--s-angle': '1.2deg', '--s-delay': '-3s' } as Vars}
        >
            <span className="lebaran-moon__cord" />
            <Crescent />
        </div>
    );
}

/** The hero: a frieze across the top, lanterns and ketupat hanging from it, a crescent and stars, sparkles rising. */
function Scene() {
    return (
        <div className="lebaran-scene">
            <Moon />
            <Frieze className="lebaran-frieze--hero" />
            {hangs.map((hang) => (
                <Hanging hang={hang} key={hang.key} />
            ))}
            <div className="lebaran-sparkles">
                {sparkles.map((item, index) => (
                    <svg
                        className="lebaran-sparkle s-drift"
                        viewBox="-10 -10 20 20"
                        key={index}
                        style={
                            {
                                left: `${item.left}%`,
                                top: `${item.top}%`,
                                width: item.size,
                                height: item.size,
                                '--s-delay': `${item.delay}s`,
                                '--s-dur': '10s',
                                '--s-rise': '-90px',
                            } as Vars
                        }
                    >
                        <path d={sparkle} fill="currentColor" />
                    </svg>
                ))}
            </div>
        </div>
    );
}

/** The campaign band: the frieze along its top, a crescent and two lanterns at the far right. */
function CampaignArt() {
    return (
        <>
            <Frieze className="lebaran-frieze--band" />
            <Moon className="lebaran-moon--band" />
            <div className="lebaran-band-hangs">
                <Hanging
                    hang={{
                        key: 'x',
                        kind: 'gold',
                        right: '3%',
                        rightSm: '-',
                        length: 26,
                        size: 40,
                        on: 'wide',
                        delay: -1,
                    }}
                />
                <Hanging
                    hang={{
                        key: 'y',
                        kind: 'ketupat',
                        right: '7.5%',
                        rightSm: '-',
                        length: 8,
                        size: 30,
                        on: 'wide',
                        delay: -3,
                    }}
                />
            </div>
        </>
    );
}

/** The footer's top edge: the same frieze of eight-point stars, still. */
function FooterArt() {
    return <Frieze className="lebaran-frieze--footer" />;
}

/** The emblem: a crescent cradling an eight-point star, in one colour. */
function Ornament() {
    const id = useId();

    return (
        <svg viewBox="-12 -12 24 24" fill="none">
            <defs>
                <mask id={id}>
                    <rect x="-12" y="-12" width="24" height="24" fill="#fff" />
                    <circle cx="4.6" cy="-3" r="8.6" fill="#000" />
                </mask>
            </defs>
            <circle r="10.5" fill="currentColor" mask={`url(#${id})`} />
            <path d={starGlint} transform="translate(5.4 -2.6) scale(0.46)" fill="currentColor" />
        </svg>
    );
}

const message = "Halo En's Collections, saya ingin tanya koleksi dan promo Idulfitri 1448 H.";

const lebaran: Season = {
    name: 'Lebaran',
    bar: {
        text: 'Koleksi Hari Raya Idulfitri 1448 H',
        link: 'Tanya lewat WhatsApp',
        message,
    },
    eyebrow: 'Edisi Idulfitri 1448 H',
    lead: "Perhiasan emas dan berlian untuk berkumpul di hari raya bersama keluarga, di tiga store En's Collections.",
    photo: {
        ...responsivePhoto('1602173574767-37ac01994b2a', 2000, 1250, seasonHeroPhotoSizes, 80),
        alt: 'Gelang rantai emas di atas halaman majalah',
    },
    // Idulfitri 1448 H is not confirmed by the government yet: add `date` (YYYY-MM-DD) once it is.
    event: {
        name: 'Lebaran',
        greeting: 'Selamat Hari Raya Idulfitri · Mohon maaf lahir dan batin',
    },
    Scene,
    Ornament,
    campaign: {
        label: 'Hari Raya Idulfitri 1448 H',
        headline: 'Kilau emas untuk silaturahmi hari raya',
        text: 'Pilih perhiasan untuk dipakai berkumpul bersama keluarga, atau untuk orang tersayang. Tanyakan koleksi dan promo Idulfitri lewat WhatsApp.',
        cta: 'Tanya koleksi Lebaran',
        message,
        Art: CampaignArt,
    },
    footer: 'Selamat Hari Raya Idulfitri · Mohon maaf lahir dan batin',
    FooterArt,
};

export default lebaran;
