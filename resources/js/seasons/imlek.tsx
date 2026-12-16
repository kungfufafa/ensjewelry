import '../../css/seasons/imlek.css';

import { Sparkles, Specks, scatter } from './effects';
import type { Season } from './types';

/** Lacquer red and gold, with gold dust rising slowly through the hero. */
function Scene() {
    return (
        <>
            <Specks count={22} rising />
            <Sparkles spots={scatter.filter((_, index) => index % 3 === 0)} />
        </>
    );
}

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
            <path d="M-4.2 7.6H4.2L3.4 9.4H-3.4Z" fill="currentColor" strokeWidth="0.6" />
        </svg>
    );
}

const imlek: Season = { Scene, Ornament };

export default imlek;
