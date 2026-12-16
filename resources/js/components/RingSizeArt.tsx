import type { ReactNode } from 'react';

/**
 * Line drawings for the ring size finder (resources/js/pages/RingSizes.tsx), in the hand of the home page's
 * service icons: one line weight, the ink colour, and the accent for the one thing each drawing is about.
 */
function Art({ children }: { children: ReactNode }) {
    return (
        <svg
            className="ens-art"
            viewBox="0 0 96 96"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}

const phone = <rect x="27" y="8" width="42" height="80" rx="8" />;

/** A ring with its stone: the visitor has one that fits. */
export function RingArt() {
    return (
        <Art>
            <circle cx="48" cy="58" r="25" />
            <circle cx="48" cy="58" r="19" />
            <path className="ens-art__accent" d="m39 25 9-11 9 11-9 9z" />
        </Art>
    );
}

/** The outline of a ring that isn't there yet. */
export function NoRingArt() {
    return (
        <Art>
            <circle cx="48" cy="58" r="25" strokeDasharray="5 6" />
            <circle cx="48" cy="58" r="19" strokeDasharray="4 5" />
        </Art>
    );
}

/** A bank card held upright against the phone, and the width that is matched to it. */
export function CardArt() {
    return (
        <Art>
            {phone}
            <rect className="ens-art__accent" x="31" y="20" width="27" height="43" rx="2.5" />
            <path d="M35 28h8v6h-8z" />
            <path d="M31 74h27M31 71v6M58 71v6" />
        </Art>
    );
}

/** A ring lying on the phone over the circle that is grown to fill it, with the slider under it. */
export function RingOnPhoneArt() {
    return (
        <Art>
            {phone}
            <circle className="ens-art__accent" cx="48" cy="38" r="11" stroke="none" />
            <circle cx="48" cy="38" r="14" strokeWidth="4" />
            <path d="M35 70h26" />
            <circle className="ens-art__paper" cx="53" cy="70" r="3.5" />
        </Art>
    );
}

/** A ring with its size number inside it. */
export function SizeArt({ number }: { number: number }) {
    return (
        <Art>
            <circle cx="48" cy="48" r="32" />
            <circle cx="48" cy="48" r="25" />
            <text className="ens-art__number" x="48" y="57" textAnchor="middle">
                {number}
            </text>
        </Art>
    );
}

/** A strip of paper wrapped round the base of a finger, its end left over. */
export function WrapArt() {
    return (
        <Art>
            <path d="M35 92V32a13 13 0 0 1 26 0v60" />
            <path d="M41 40v-7a7 7 0 0 1 14 0v7" />
            <path className="ens-art__accent" d="M29 62h38v11H29z" />
            <path d="M67 62h13v11H67" />
        </Art>
    );
}

/** The strip laid flat, and a pen marking where its end met it. */
export function MarkArt() {
    return (
        <Art>
            <path className="ens-art__accent" d="M10 48h76v12H10z" />
            <path d="M56 42v24" strokeWidth="3" />
            <path d="m62 38 18-18M62 38l-2 6 6-2" />
        </Art>
    );
}

/** The strip against a ruler, read at the mark. */
export function RulerArt() {
    return (
        <Art>
            <path className="ens-art__accent" d="M12 30h54v10H12z" />
            <path d="M12 50h72v18H12z" />
            <path d="M20 50v6M28 50v9M36 50v6M44 50v9M52 50v6M60 50v9M68 50v6M76 50v9" />
            <path d="M66 40v10" strokeDasharray="2 3" />
        </Art>
    );
}
