import '../../css/seasons/natal.css';

import { Sparkles, Specks, scatter } from './effects';
import type { Season } from './types';

/** Evergreen and champagne, with a light fall of snow and a few warm sparkles. */
function Scene() {
    return (
        <>
            <Specks count={26} />
            <Sparkles spots={scatter.filter((_, index) => index % 2 === 0)} />
        </>
    );
}

function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="none">
            <path
                d="M0-10 2.35-3.24 9.51-3.09 3.8 1.24 5.88 8.09 0 4-5.88 8.09-3.8 1.24-9.51-3.09-2.35-3.24Z"
                fill="currentColor"
                fillOpacity="0.18"
                stroke="currentColor"
                strokeWidth="0.9"
                strokeLinejoin="round"
            />
        </svg>
    );
}

const natal: Season = { Scene, Ornament };

export default natal;
