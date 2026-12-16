import '../../css/seasons/lebaran.css';

import { Glints, Sparkles } from './effects';
import type { Spot } from './effects';
import type { Season } from './types';

/* A night sky: stars keep to the top of the hero, thinning out towards her. */
const sky: Spot[] = [
    { left: 6, top: 7, size: 8 },
    { left: 15, top: 16, size: 6, wide: true },
    { left: 23, top: 5, size: 9 },
    { left: 34, top: 12, size: 6, wide: true },
    { left: 43, top: 5, size: 7 },
    { left: 68, top: 7, size: 8 },
    { left: 75, top: 18, size: 6, wide: true },
    { left: 82, top: 5, size: 10 },
    { left: 90, top: 22, size: 7 },
    { left: 96, top: 9, size: 8, wide: true },
    { left: 86, top: 36, size: 6, wide: true },
    { left: 97, top: 40, size: 7, wide: true },
];

/** Emerald and gold, under a quiet sky of stars. */
function Scene() {
    return (
        <>
            <Glints spots={[{ left: 89, top: 14, size: 44 }]} />
            <Sparkles spots={sky} />
        </>
    );
}

function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="currentColor">
            <path d="M3-10.2A10.4 10.4 0 1 0 10.2 5.4 8.4 8.4 0 0 1 3-10.2Z" />
        </svg>
    );
}

const lebaran: Season = { Scene, Ornament };

export default lebaran;
