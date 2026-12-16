import '../../css/seasons/valentine.css';

import { Bokeh, Sparkles, scatter } from './effects';
import type { Season } from './types';

/** Wine and blush, with soft rose lights out of focus and a few sparkles. */
function Scene() {
    return (
        <>
            <Bokeh
                spots={[
                    { left: 82, top: 12, size: 170 },
                    { left: 95, top: 40, size: 120 },
                    { left: 70, top: 30, size: 90, wide: true },
                    { left: 90, top: 66, size: 110, wide: true },
                    { left: 12, top: 10, size: 100, wide: true },
                ]}
            />
            <Sparkles spots={scatter.filter((_, index) => index % 2 === 1)} />
        </>
    );
}

function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="none">
            <path
                d="M0 9C-6 4.5-10 1-10-3.4-10-6.6-7.6-9-4.8-9-2.8-9-1-7.9 0-6.2 1-7.9 2.8-9 4.8-9 7.6-9 10-6.6 10-3.4 10 1 6 4.5 0 9Z"
                fill="currentColor"
                fillOpacity="0.16"
                stroke="currentColor"
                strokeWidth="1"
                strokeLinejoin="round"
            />
        </svg>
    );
}

const valentine: Season = { Scene, Ornament };

export default valentine;
