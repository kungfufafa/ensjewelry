import '../../css/seasons/natal.css';

import { useId } from 'react';
import type { CSSProperties } from 'react';

import type { Season } from './types';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** A four-point sparkle, the shape of light catching a cut stone. */
const sparkle = 'M0-10C.9-3.2 3.2-.9 10 0 3.2.9.9 3.2 0 10-.9 3.2-3.2.9-10 0-3.2-.9-.9-3.2 0-10Z';

/** A five-point star centred on 0,0 with an outer radius of 10. */
const star = starPath(10, 4.2);

function starPath(outer: number, inner: number) {
    const points = Array.from({ length: 10 }, (_, index) => {
        const radius = index % 2 === 0 ? outer : inner;
        const angle = (Math.PI / 5) * index - Math.PI / 2;

        return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
    });

    return `M${points.join('L')}Z`;
}

/* The light string: eight swags across a 1440-wide box, each a quadratic curve from one hook to the next,
   with bulbs spaced along it. Worked out once, so the server and the browser draw the same thing. The hero
   and the band hang it deep (sag 64); the footer's edge pulls it nearly taut (sag 18). */
const SWAG = 180;
const HOOKS = 9;
const bulbColours = ['#fff4d6', '#f4c76a', '#fff4d6', '#e98a7f', '#fff4d6', '#f4c76a'];

function lightString(sag: number) {
    const wire = Array.from({ length: HOOKS - 1 }, (_, index) => {
        const x = index * SWAG;

        return `${index === 0 ? `M${x} 6` : ''}Q${x + SWAG / 2} ${6 + sag * 2} ${x + SWAG} 6`;
    }).join('');

    const bulbs = Array.from({ length: HOOKS - 1 }).flatMap((_, swag) =>
        [0.14, 0.32, 0.5, 0.68, 0.86].map((t, index) => {
            const x = swag * SWAG + t * SWAG;
            const y = 6 + 2 * (1 - t) * t * sag * 2;
            const n = swag * 5 + index;
            const slope = (1 - 2 * t) * sag * 2 * 2;

            return {
                x,
                y,
                n,
                colour: bulbColours[n % bulbColours.length],
                angle: Math.atan2(slope, SWAG) * (180 / Math.PI) * 0.6,
            };
        }),
    );

    return { wire, bulbs, height: sag + 56 };
}

const deep = lightString(64);
const taut = lightString(18);

/** A string of warm lights swagged between gold hooks, the way a shop window is dressed for Christmas. */
function Garland({ className, flat = false }: { className: string; flat?: boolean }) {
    const id = useId();
    const glow = `${id}glow`;
    const { wire, bulbs, height } = flat ? taut : deep;

    return (
        <svg className={`natal-garland ${className}`} viewBox={`0 -4 1440 ${height + 30}`} fill="none">
            <defs>
                <radialGradient id={glow}>
                    <stop offset="0" stopColor="#ffd98a" stopOpacity="0.85" />
                    <stop offset="0.45" stopColor="#ffc35c" stopOpacity="0.28" />
                    <stop offset="1" stopColor="#ffc35c" stopOpacity="0" />
                </radialGradient>
            </defs>
            <path d={wire} stroke="#0c2219" strokeWidth="2.6" />
            <path d={wire} stroke="#c9a85e" strokeWidth="0.9" opacity="0.85" />
            {[0, 1, 2].map((group) => (
                <g
                    className="natal-garland__lights s-twinkle"
                    key={group}
                    style={{ '--s-delay': `${group * -0.95}s`, '--s-dur': '2.85s' } as Vars}
                >
                    {bulbs
                        .filter((bulb) => bulb.n % 3 === group)
                        .map((bulb) => (
                            <circle key={bulb.n} cx={bulb.x} cy={bulb.y + 11} r="20" fill={`url(#${glow})`} />
                        ))}
                </g>
            ))}
            {bulbs.map((bulb) => (
                <g
                    key={bulb.n}
                    transform={`translate(${bulb.x.toFixed(1)} ${bulb.y.toFixed(1)}) rotate(${bulb.angle.toFixed(1)}) scale(1.35)`}
                >
                    <rect x="-1.8" y="0" width="3.6" height="3.6" rx="0.6" fill="#b8924a" />
                    <path
                        d="M0 3C2.9 3 3.6 7 3.6 9.2 3.6 11.6 1.9 13.4 0 13.4-1.9 13.4-3.6 11.6-3.6 9.2-3.6 7-2.9 3 0 3Z"
                        fill={bulb.colour}
                    />
                    <ellipse cx="-1.2" cy="7.4" rx="0.9" ry="1.8" fill="#fff" opacity="0.75" />
                </g>
            ))}
            {Array.from({ length: HOOKS }, (_, index) => (
                <g key={index} transform={`translate(${index * SWAG} 6)`}>
                    <circle r="4.2" fill="#d8b86c" />
                    <circle r="1.6" fill="#fff6dc" opacity="0.8" />
                </g>
            ))}
        </svg>
    );
}

type BaubleKind = 'ruby' | 'gold' | 'diamond' | 'emerald';

const baubleFills: Record<Exclude<BaubleKind, 'diamond'>, [string, string, string]> = {
    ruby: ['#e2566a', '#a11c31', '#4d0914'],
    gold: ['#fff0c2', '#d9b05a', '#7c5a1d'],
    emerald: ['#4f9c7c', '#1a5b42', '#08261b'],
};

/** A glass bauble with a gold cap and a fine engraved band, or a brilliant-cut stone hung like one. */
function Bauble({ kind }: { kind: BaubleKind }) {
    const id = useId();

    if (kind === 'diamond') {
        return (
            <svg className="natal-bauble" viewBox="0 0 60 74" fill="none">
                <defs>
                    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset="0.5" stopColor="#e9eef2" />
                        <stop offset="1" stopColor="#b9c4cc" />
                    </linearGradient>
                </defs>
                <circle cx="30" cy="4" r="3" stroke="#d8b86c" strokeWidth="1.4" />
                <path d="M30 7v5" stroke="#d8b86c" strokeWidth="1.4" />
                <path
                    d="M15 14h30l12 14-27 44L3 28Z"
                    fill={`url(#${id})`}
                    stroke="#d8b86c"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                />
                <path
                    d="M3 28h54M15 14l7 14 8-14 8 14 7-14M22 28l8 44 8-44"
                    stroke="#9aa7b0"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                    opacity="0.9"
                />
                {/* The animation sets its own transform, so the placement lives on a wrapper */}
                <g transform="translate(44 22) scale(0.6)">
                    <path className="natal-bauble__glint s-glint" d={sparkle} fill="#fff" />
                </g>
            </svg>
        );
    }

    const [light, mid, dark] = baubleFills[kind];

    return (
        <svg className="natal-bauble" viewBox="0 0 60 74" fill="none">
            <defs>
                <radialGradient id={id} cx="0.36" cy="0.32" r="0.75">
                    <stop offset="0" stopColor={light} />
                    <stop offset="0.45" stopColor={mid} />
                    <stop offset="1" stopColor={dark} />
                </radialGradient>
            </defs>
            <circle cx="30" cy="4" r="3" stroke="#d8b86c" strokeWidth="1.4" />
            <path d="M23 8h14l1 7H22Z" fill="#d8b86c" />
            <path d="M23 10.5h14" stroke="#8a6a2c" strokeWidth="0.6" />
            <circle cx="30" cy="44" r="28" fill={`url(#${id})`} />
            <ellipse cx="30" cy="44" rx="28" ry="7" stroke="#e8cc85" strokeWidth="1" opacity="0.9" />
            <ellipse cx="30" cy="44" rx="28" ry="11" stroke="#e8cc85" strokeWidth="0.5" opacity="0.55" />
            <g fill="#f3dc9c">
                <circle cx="9" cy="47" r="0.9" />
                <circle cx="19.5" cy="50.6" r="0.9" />
                <circle cx="30" cy="51.4" r="0.9" />
                <circle cx="40.5" cy="50.6" r="0.9" />
                <circle cx="51" cy="47" r="0.9" />
            </g>
            <ellipse cx="20" cy="31" rx="6" ry="9" transform="rotate(35 20 31)" fill="#fff" opacity="0.32" />
        </svg>
    );
}

/** A faceted gold star with a soft halo. */
function Star() {
    const id = useId();
    const halo = `${id}halo`;

    return (
        <svg className="natal-star" viewBox="-20 -20 40 40" fill="none">
            <defs>
                <radialGradient id={halo}>
                    <stop offset="0" stopColor="#ffe3a0" stopOpacity="0.7" />
                    <stop offset="1" stopColor="#ffe3a0" stopOpacity="0" />
                </radialGradient>
                <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff2c8" />
                    <stop offset="0.5" stopColor="#e2bd68" />
                    <stop offset="1" stopColor="#9a7430" />
                </linearGradient>
            </defs>
            <circle className="s-glint" r="19" fill={`url(#${halo})`} style={{ '--s-dur': '5.2s' } as Vars} />
            <path
                d={star}
                transform="scale(1.25)"
                fill={`url(#${id})`}
                stroke="#fff3cf"
                strokeWidth="0.35"
                strokeLinejoin="round"
            />
            <path d={starFacets} transform="scale(1.25)" stroke="#8a6624" strokeWidth="0.25" opacity="0.55" />
        </svg>
    );
}

const starFacets = Array.from({ length: 5 }, (_, index) => {
    const angle = ((Math.PI * 2) / 5) * index - Math.PI / 2;

    return `M0 0L${(Math.cos(angle) * 10).toFixed(2)} ${(Math.sin(angle) * 10).toFixed(2)}`;
}).join('');

interface Hang {
    kind: BaubleKind | 'star';
    /**
     * From the right edge to the cord, as a CSS length. Each cord drops between two bulbs of the hero's light
     * string (or from a hook), so no cord crosses a bulb: the string's bulbs sit about 2.2% apart.
     */
    right: string;
    /** The ribbon's length in px. */
    length: number;
    /** The ornament's width in px. */
    size: number;
    /** Which screens show it. */
    on: 'all' | 'wide';
    delay: number;
}

/* On a phone only the star hangs: the photo there already has a tree full of baubles. */
const hangs: Hang[] = [
    { kind: 'gold', right: '22.15%', length: 46, size: 34, on: 'wide', delay: -1.2 },
    { kind: 'ruby', right: '17.64%', length: 132, size: 52, on: 'wide', delay: -3.1 },
    { kind: 'star', right: '12.5%', length: 58, size: 86, on: 'all', delay: -0.4 },
    { kind: 'diamond', right: '7.36%', length: 238, size: 38, on: 'wide', delay: -2.2 },
    { kind: 'emerald', right: '2.92%', length: 176, size: 44, on: 'wide', delay: -4.4 },
];

/** Sparkles drifting up through the right of the hero; placed in % of their box. */
const sparkles = [
    { left: 12, top: 78, size: 10, delay: 0 },
    { left: 46, top: 62, size: 14, delay: -2.6 },
    { left: 78, top: 88, size: 9, delay: -5.1 },
    { left: 30, top: 40, size: 8, delay: -1.4 },
    { left: 64, top: 30, size: 12, delay: -6.8 },
    { left: 88, top: 52, size: 8, delay: -3.9 },
];

/** The hero: a string of lights across the top, ornaments and a star hanging down the right, a few sparkles rising. */
function Scene() {
    return (
        <div className="natal-scene">
            <Garland className="natal-garland--hero" />
            {hangs.map((hang) => (
                <div
                    className="natal-hang s-sway"
                    data-on={hang.on}
                    data-kind={hang.kind}
                    key={hang.kind}
                    style={
                        {
                            '--right': hang.right,
                            '--len': `${hang.length}px`,
                            '--size': `${hang.size}px`,
                            '--s-delay': `${hang.delay}s`,
                            '--s-dur': `${6 + hang.size / 20}s`,
                            '--s-angle': `${hang.kind === 'star' ? 1.5 : 2.6}deg`,
                        } as Vars
                    }
                >
                    <span className="natal-hang__ribbon" />
                    {hang.kind === 'star' ? <Star /> : <Bauble kind={hang.kind} />}
                </div>
            ))}
            <div className="natal-sparkles">
                {sparkles.map((item, index) => (
                    <svg
                        className="natal-sparkle s-drift"
                        viewBox="-10 -10 20 20"
                        key={index}
                        style={
                            {
                                left: `${item.left}%`,
                                top: `${item.top}%`,
                                width: item.size,
                                height: item.size,
                                '--s-delay': `${item.delay}s`,
                                '--s-dur': '9s',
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

/** The campaign band: the same lights along its top edge and two small ornaments at the far right. */
function CampaignArt() {
    return (
        <>
            <Garland className="natal-garland--band" />
            <div
                className="natal-hang natal-hang--band s-sway"
                style={{ '--right': '4.2%', '--len': '54px', '--size': '34px', '--s-dur': '6.8s' } as Vars}
            >
                <span className="natal-hang__ribbon" />
                <Bauble kind="ruby" />
            </div>
            <div
                className="natal-hang natal-hang--band s-sway"
                style={
                    {
                        '--right': '8.4%',
                        '--len': '26px',
                        '--size': '26px',
                        '--s-dur': '7.6s',
                        '--s-delay': '-2s',
                    } as Vars
                }
            >
                <span className="natal-hang__ribbon" />
                <Bauble kind="gold" />
            </div>
        </>
    );
}

/** The footer's top edge: the same lights, pulled nearly taut and still. */
function FooterArt() {
    return <Garland className="natal-garland--footer" flat />;
}

/** The emblem: a five-point star with its facets and a small sparkle, in one colour. */
function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="none">
            <path
                d={star}
                fill="currentColor"
                fillOpacity="0.18"
                stroke="currentColor"
                strokeWidth="0.9"
                strokeLinejoin="round"
            />
            <path d={starFacets} stroke="currentColor" strokeWidth="0.5" opacity="0.7" />
            <path transform="translate(9 -8.5) scale(0.26)" d={sparkle} fill="currentColor" />
        </svg>
    );
}

const natal: Season = {
    name: 'Natal',
    bar: {
        text: 'Koleksi Natal 2026',
        link: 'Tanya lewat WhatsApp',
        message: "Halo En's Collections, saya ingin tanya koleksi dan promo Natal 2026.",
    },
    eyebrow: 'Edisi Natal 2026',
    lead: "Kalung, anting, dan cincin berlian untuk merayakan Natal bersama orang terkasih, di tiga store En's Collections.",
    photo: {
        src: '/ens/seasons/natal-hero.jpg',
        width: 1088,
        height: 760,
        alt: 'Model memakai kalung dan anting berlian di samping pohon Natal',
    },
    event: {
        name: 'Natal',
        date: '2026-12-25',
        greeting: 'Selamat Natal',
    },
    Scene,
    Ornament,
    campaign: {
        label: 'Edisi Natal 2026',
        headline: 'Kilau berlian untuk malam Natal',
        text: 'Pilih kalung, anting, atau cincin untuk orang terkasih bersama tim kami. Tanyakan koleksi dan promo Natal lewat WhatsApp.',
        cta: 'Tanya koleksi Natal',
        message: "Halo En's Collections, saya ingin tanya koleksi dan promo Natal 2026.",
        Art: CampaignArt,
    },
    footer: "Selamat Natal dari keluarga En's Collections",
    FooterArt,
};

export default natal;
