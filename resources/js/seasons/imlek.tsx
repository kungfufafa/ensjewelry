import '../../css/seasons/imlek.css';

import { useId } from 'react';
import type { CSSProperties } from 'react';

import { responsivePhoto, seasonHeroPhotoSizes } from '../lib/site';

import type { Season } from './types';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/* Imlek 2578: a shop front dressed for the New Year. A carved key-fret lintel along the top, lacquer-red
   silk lanterns with gold ribs and gold tassels hanging from it on the right, a gilded plum branch (meihua,
   the first flower of the year) in blossom across the top left, and gold auspicious clouds low on the right.
   Everything is drawn here, so the server and the browser render the same markup. */

/** A four-point sparkle, the shape of light catching gold. */
const sparkle = 'M0-10C.9-3.2 3.2-.9 10 0 3.2.9.9 3.2 0 10-.9 3.2-3.2.9-10 0-3.2-.9-.9-3.2 0-10Z';

/** One plum petal: round, with the small notch at its tip. */
const petal = 'M0-5.5C1-6.5 3.5-6.5 5-4.5 6.8-2 6 3 0 6-6 3-6.8-2-5-4.5-3.5-6.5-1-6.5 0-5.5Z';

/** The lantern's silk body: a full oval, flattened where the gold caps hold it. */
const lanternBody = 'M29 14C6 22 2 42 2 59 2 76 6 96 29 104H71C94 96 98 76 98 59 98 42 94 22 71 14Z';

/** An auspicious cloud (xiangyun): a single gold line with two curls, resting on a hairline. */
const cloudLine = 'M2 30h50a7 7 0 0 1-2-12 11 11 0 0 1 20-7 11 11 0 0 1 20 0 10 10 0 0 1 18 7 7 7 0 0 1-2 12h52';
const cloudCurls = 'M62 27a5 5 0 1 1 8-4M98 27a5 5 0 1 0-8-4';

/**
 * A carved lintel: a band of lacquer edged in gold, with the key-fret (huiwen) of lattice windows running
 * along it. It repeats, so it fits any width.
 */
function Lintel({ className }: { className: string }) {
    const id = useId();

    return (
        <svg className={`imlek-lintel ${className}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
                <pattern id={id} width="20" height="22" patternUnits="userSpaceOnUse">
                    <path
                        d="M0 16.5H4V5.5H15V13H8.5V9.5H12M15 16.5H20"
                        fill="none"
                        stroke="#e2c27a"
                        strokeWidth="1"
                        strokeLinecap="square"
                    />
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
    );
}

/** A silk lantern: gold cap and foot, lacquer-red body lit from inside, gold ribs. */
function Lantern() {
    const id = useId();
    const silk = `${id}silk`;
    const gold = `${id}gold`;
    const clip = `${id}clip`;

    return (
        <svg className="imlek-lantern" viewBox="0 0 100 118" fill="none">
            <defs>
                <radialGradient id={silk} cx="0.44" cy="0.5" r="0.6">
                    <stop offset="0" stopColor="#ff8a5c" />
                    <stop offset="0.32" stopColor="#df2f2c" />
                    <stop offset="0.78" stopColor="#a3141a" />
                    <stop offset="1" stopColor="#5c070c" />
                </radialGradient>
                <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff1c6" />
                    <stop offset="0.5" stopColor="#e2c27a" />
                    <stop offset="1" stopColor="#94702e" />
                </linearGradient>
                <clipPath id={clip}>
                    <path d={lanternBody} />
                </clipPath>
            </defs>
            <circle cx="50" cy="2.6" r="2.2" stroke="#e2c27a" strokeWidth="1.2" />
            <path d="M33 4.5H67L71 14H29Z" fill={`url(#${gold})`} />
            <path d="M31 9.5H69" stroke="#8a6524" strokeWidth="0.6" />
            <path d={lanternBody} fill={`url(#${silk})`} />
            <g clipPath={`url(#${clip})`} stroke="#e8c97f" strokeWidth="0.9" opacity="0.8">
                <path d="M50 14V104" />
                <ellipse cx="50" cy="59" rx="17" ry="47" />
                <ellipse cx="50" cy="59" rx="34" ry="47" />
                <path d="M2 59H98" strokeWidth="0.5" opacity="0.5" />
            </g>
            <path d={lanternBody} stroke="#e2c27a" strokeWidth="1.1" />
            <ellipse cx="30" cy="46" rx="6" ry="20" fill="#fff" opacity="0.13" />
            <path d="M29 104H71L67 113H33Z" fill={`url(#${gold})`} />
            <path d="M31 108.5H69" stroke="#8a6524" strokeWidth="0.6" />
        </svg>
    );
}

/** The lantern's tassel: a gold endless knot, a red silk binding and a fall of gold threads. */
function Tassel() {
    const id = useId();

    return (
        <svg className="imlek-tassel" viewBox="0 0 40 74" fill="none">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#f4dc9c" />
                    <stop offset="0.6" stopColor="#d6b064" />
                    <stop offset="1" stopColor="#a07a32" stopOpacity="0.9" />
                </linearGradient>
            </defs>
            <path d="M20 0V5" stroke="#e2c27a" strokeWidth="1.2" />
            <path d="M20 5 28 13 20 21 12 13Z" stroke="#e2c27a" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M16 9 24 17M24 9 16 17" stroke="#e2c27a" strokeWidth="1" />
            <path d="M20 21V26" stroke="#e2c27a" strokeWidth="1.2" />
            <rect x="15" y="26" width="10" height="6" rx="1.2" fill="#b3181e" />
            <path d="M15 28.2H25M15 29.8H25" stroke="#e2c27a" strokeWidth="0.5" />
            <path d="M15.5 32H24.5L29 72H11Z" fill={`url(#${id})`} />
            <path
                d="M17 33 14 71M19 33 18 71.5M21 33 22 71.5M23 33 26 71"
                stroke="#8a6524"
                strokeWidth="0.45"
                opacity="0.6"
            />
        </svg>
    );
}

/**
 * One hanging lantern: a red silk cord with a gold bead, the lantern with its glow, then its tassel. The
 * glow breathes and the whole lantern sways; the tassel moves with it rather than on its own, so a row of
 * lanterns stays calm.
 */
function Hanging({ className, style }: { className?: string; style: Vars }) {
    return (
        <div className={`imlek-hang s-sway ${className ?? ''}`} style={style}>
            <span className="imlek-hang__cord" />
            <span className="imlek-hang__bead" />
            <div className="imlek-hang__lamp">
                <span className="imlek-hang__glow s-twinkle" />
                <Lantern />
            </div>
            <div className="imlek-hang__tassel">
                <Tassel />
            </div>
        </div>
    );
}

interface Blossom {
    x: number;
    y: number;
    r: number;
    /** Turns the flower, so no two face the same way. */
    turn: number;
    bud?: boolean;
}

/** A five-petal plum flower with a red heart and gold stamens, or a closed red bud. */
function Flower({ x, y, r, turn, bud }: Blossom) {
    if (bud) {
        return (
            <g transform={`translate(${x} ${y}) rotate(${turn})`}>
                <path d={`M0 ${r * 0.9}l-2.6 2.4M0 ${r * 0.9}l2.6 2.4`} stroke="#c9a85e" strokeWidth="1" />
                <circle r={r} fill="#c8323c" />
                <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.35} fill="#fff" opacity="0.25" />
            </g>
        );
    }

    return (
        <g transform={`translate(${x} ${y}) rotate(${turn})`}>
            {[0, 72, 144, 216, 288].map((angle) => (
                <path
                    key={angle}
                    d={petal}
                    transform={`rotate(${angle}) translate(0 ${-r * 0.55}) scale(${r / 8.5})`}
                    fill="#fbe6e6"
                    stroke="#e7a9b0"
                    strokeWidth={0.5 / (r / 8.5)}
                />
            ))}
            <circle r={r * 0.3} fill="#e78a96" opacity="0.7" />
            <g stroke="#d4ae5e" strokeWidth="0.6">
                {[0, 60, 120, 180, 240, 300].map((angle) => (
                    <path key={angle} d={`M0 0L0 ${-r * 0.62}`} transform={`rotate(${angle + 30})`} />
                ))}
            </g>
            <g fill="#e8c56f">
                {[0, 60, 120, 180, 240, 300].map((angle) => (
                    <circle key={angle} r="0.95" cy={-r * 0.64} transform={`rotate(${angle + 30})`} />
                ))}
            </g>
            <circle r={r * 0.17} fill="#b3262c" />
        </g>
    );
}

/* The branch, from the top left corner: each limb drawn as a few strokes that thin towards the tip. */
const limbs: [string, number][] = [
    ['M-12 26C40 30 100 58 170 72', 8],
    ['M170 72C240 86 320 70 392 102', 5.6],
    ['M392 102C444 126 506 146 574 136', 3.4],
    ['M574 136C596 132 612 124 626 112', 1.8],
    ['M138 66C160 104 192 128 226 164', 3.2],
    ['M226 164C238 184 258 198 282 202', 1.7],
    ['M300 80C322 54 350 36 388 26', 2.6],
    ['M388 26C402 22 414 22 426 24', 1.4],
    ['M468 128C488 102 516 92 548 92', 2.2],
    ['M70 42C84 72 80 104 96 134', 2.8],
    ['M96 134C102 148 112 156 124 160', 1.4],
    ['M520 142C540 166 560 178 588 184', 1.5],
];

const blossoms: Blossom[] = [
    { x: 24, y: 30, r: 10, turn: 12 },
    { x: 118, y: 58, r: 7, turn: 0, bud: true },
    { x: 170, y: 72, r: 12, turn: 30 },
    { x: 84, y: 96, r: 8, turn: -18 },
    { x: 104, y: 142, r: 10, turn: 8 },
    { x: 124, y: 160, r: 5, turn: 0, bud: true },
    { x: 228, y: 166, r: 10, turn: 44 },
    { x: 282, y: 202, r: 7, turn: 0, bud: true },
    { x: 262, y: 82, r: 8, turn: -10 },
    { x: 352, y: 36, r: 9, turn: 20 },
    { x: 426, y: 24, r: 5, turn: 0, bud: true },
    { x: 392, y: 102, r: 13, turn: 4 },
    { x: 470, y: 128, r: 8, turn: 36 },
    { x: 548, y: 92, r: 9, turn: -24 },
    { x: 588, y: 184, r: 6, turn: 0, bud: true },
    { x: 574, y: 136, r: 8, turn: 15 },
    { x: 626, y: 112, r: 4.5, turn: 0, bud: true },
];

/** A gilded plum branch in blossom, painted the way gold is laid on a lacquer screen. */
function PlumBranch({ className }: { className: string }) {
    const id = useId();

    return (
        <svg className={`imlek-plum ${className}`} viewBox="0 0 640 230" fill="none">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="1" y2="0.3">
                    <stop offset="0" stopColor="#f3d48c" />
                    <stop offset="0.5" stopColor="#c99a45" />
                    <stop offset="1" stopColor="#e9c878" />
                </linearGradient>
            </defs>
            <g stroke={`url(#${id})`} strokeLinecap="round">
                {limbs.map(([d, width]) => (
                    <path key={d} d={d} strokeWidth={width} />
                ))}
            </g>
            {blossoms.map((blossom) => (
                <Flower key={`${blossom.x}-${blossom.y}`} {...blossom} />
            ))}
        </svg>
    );
}

/** A pair of gold clouds, one above the other, drawn in a single line. */
function Clouds({ className }: { className: string }) {
    return (
        <svg className={`imlek-clouds ${className}`} viewBox="0 0 260 90" fill="none" stroke="#e2c27a">
            <g strokeLinecap="round">
                <path d={cloudLine} transform="translate(90 0)" strokeWidth="1.1" />
                <path d={cloudCurls} transform="translate(90 0)" strokeWidth="0.8" />
                <path d={cloudLine} transform="translate(0 46) scale(1.05)" strokeWidth="1.1" />
                <path d={cloudCurls} transform="translate(0 46) scale(1.05)" strokeWidth="0.8" />
            </g>
        </svg>
    );
}

interface Lamp {
    /** Distance from the right edge, as a CSS length. */
    right: string;
    /** The cord's length in px. */
    cord: number;
    /** The lantern's width in px. */
    size: number;
    on: 'all' | 'wide';
    delay: number;
    /** Where it hangs on a phone, so the lanterns do not cover each other or the branch. */
    phone?: { right: string; cord: number };
}

const lamps: Lamp[] = [
    { right: '29%', cord: 64, size: 54, on: 'wide', delay: -5.1 },
    { right: '21.5%', cord: 22, size: 74, on: 'wide', delay: -2.4 },
    { right: '12.5%', cord: 126, size: 100, on: 'all', delay: -0.8, phone: { right: '29%', cord: 66 } },
    { right: '3%', cord: 38, size: 140, on: 'all', delay: -3.6, phone: { right: '4%', cord: 18 } },
];

/** Plum petals let go of the branch and drift down; placed in % of their box. */
const petals = [
    { left: 14, top: 12, size: 11, delay: 0 },
    { left: 38, top: 30, size: 9, delay: -3.2 },
    { left: 60, top: 8, size: 12, delay: -6.1 },
    { left: 26, top: 44, size: 8, delay: -1.7 },
    { left: 78, top: 26, size: 10, delay: -4.6 },
];

/** Gold sparkles rising past the lanterns. */
const sparkles = [
    { left: 20, top: 74, size: 10, delay: -1 },
    { left: 58, top: 86, size: 13, delay: -4.2 },
    { left: 84, top: 64, size: 9, delay: -6.6 },
    { left: 40, top: 56, size: 8, delay: -2.8 },
];

function lampStyle(lamp: Lamp): Vars {
    return {
        '--right': lamp.right,
        '--cord': `${lamp.cord}px`,
        ...(lamp.phone && { '--right-sm': lamp.phone.right, '--cord-sm': `${lamp.phone.cord}px` }),
        '--size': `${lamp.size}px`,
        '--s-delay': `${lamp.delay}s`,
        '--s-dur': `${7 + lamp.size / 40}s`,
        '--s-angle': '2.2deg',
    };
}

function Scene() {
    return (
        <div className="imlek-scene">
            <Lintel className="imlek-lintel--hero" />
            <PlumBranch className="imlek-plum--hero" />
            <Clouds className="imlek-clouds--hero" />
            {lamps.map((lamp) => (
                <Hanging key={lamp.right} className={`imlek-hang--${lamp.on}`} style={lampStyle(lamp)} />
            ))}
            <div className="imlek-petals">
                {petals.map((item, index) => (
                    <svg
                        className="imlek-petal s-drift"
                        viewBox="-7 -7 14 14"
                        key={index}
                        style={
                            {
                                left: `${item.left}%`,
                                top: `${item.top}%`,
                                width: item.size,
                                height: item.size,
                                '--s-delay': `${item.delay}s`,
                                '--s-dur': '11s',
                                '--s-rise': 'var(--imlek-fall, 120px)',
                                '--s-sideways': '46px',
                                '--s-turn': '200deg',
                                '--s-peak': '0.95',
                            } as Vars
                        }
                    >
                        <path d={petal} fill="#f8dadd" stroke="#e7a9b0" strokeWidth="0.5" />
                    </svg>
                ))}
            </div>
            <div className="imlek-sparkles">
                {sparkles.map((item, index) => (
                    <svg
                        className="imlek-sparkle s-drift"
                        viewBox="-10 -10 20 20"
                        key={index}
                        style={
                            {
                                left: `${item.left}%`,
                                top: `${item.top}%`,
                                width: item.size,
                                height: item.size,
                                '--s-delay': `${item.delay}s`,
                                '--s-dur': '9.5s',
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

/** The campaign band: the lintel on both edges, two lanterns at the right, clouds and a plum sprig below. */
function CampaignArt() {
    return (
        <>
            <Lintel className="imlek-lintel--band-top" />
            <Lintel className="imlek-lintel--band-bottom" />
            <Clouds className="imlek-clouds--band" />
            <PlumBranch className="imlek-plum--band" />
            <Hanging
                className="imlek-hang--band"
                style={{ '--right': '9%', '--cord': '14px', '--size': '46px', '--s-dur': '7.4s', '--s-delay': '-2s' }}
            />
            <Hanging
                className="imlek-hang--band"
                style={{ '--right': '3%', '--cord': '40px', '--size': '60px', '--s-dur': '8.2s' }}
            />
        </>
    );
}

/** The emblem: a lantern with its ribs and tassel, in one colour. */
function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="none" stroke="currentColor" strokeLinejoin="round">
            <path d="M0-12V-9.6" strokeWidth="0.9" />
            <path d="M-3.4-9.6H3.4L4.2-7.6H-4.2Z" fill="currentColor" strokeWidth="0.6" />
            <path
                d="M-4.2-7.6C-9.4-6-10.2-2.6-10.2 0-10.2 2.6-9.4 6-4.2 7.6H4.2C9.4 6 10.2 2.6 10.2 0 10.2-2.6 9.4-6 4.2-7.6Z"
                fill="currentColor"
                fillOpacity="0.16"
                strokeWidth="0.95"
            />
            <path d="M0-7.6V7.6M-3.6-7.2C-5.6-3-5.6 3-3.6 7.2M3.6-7.2C5.6-3 5.6 3 3.6 7.2" strokeWidth="0.55" />
            <path d="M-4.2 7.6H4.2L3.4 9.4H-3.4Z" fill="currentColor" strokeWidth="0.6" />
            <path d="M0 9.4V10.4M-1.2 10.4H1.2L1.9 13.4H-1.9Z" fill="currentColor" strokeWidth="0.5" />
        </svg>
    );
}

const message = "Halo En's Collections, saya ingin tanya koleksi dan promo Imlek 2578.";

const imlek: Season = {
    name: 'Imlek',
    bar: {
        text: 'Koleksi Imlek 2578',
        link: 'Tanya lewat WhatsApp',
        message,
    },
    eyebrow: 'Edisi Imlek 2578',
    lead: "Gong Xi Fa Cai. Sambut tahun yang baru dengan kilau emas dan berlian, di tiga store En's Collections.",
    photo: {
        ...responsivePhoto('1616837874254-8d5aaa63e273', 2000, 1250, seasonHeroPhotoSizes, 80),
        alt: 'Kalung emas pipih di leher seorang perempuan berbusana hitam',
    },
    event: {
        name: 'Imlek',
        date: '2027-02-06',
        greeting: 'Gong Xi Fa Cai',
    },
    Scene,
    Ornament,
    campaign: {
        label: 'Edisi Imlek 2578',
        headline: 'Gong Xi Fa Cai, sambut tahun baru dengan kilau emas',
        text: 'Pilih perhiasan emas dan berlian untuk keluarga bersama tim kami di Cirebon dan Bandung. Tanyakan koleksi dan promo Imlek lewat WhatsApp.',
        cta: 'Tanya koleksi Imlek',
        message,
        Art: CampaignArt,
    },
    footer: "Gong Xi Fa Cai dari keluarga En's Collections",
};

export default imlek;
