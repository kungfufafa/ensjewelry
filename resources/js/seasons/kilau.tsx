import '../../css/seasons/kilau.css';

import { Bokeh, Glints, Sparkles, scatter, sparkle } from './effects';
import type { Season } from './types';

/** For any moment: the site's own colours, with a diamond's glint and a few sparkles in the upper right. */
function Scene() {
    return (
        <>
            <Bokeh
                spots={[
                    { left: 84, top: 14, size: 150 },
                    { left: 95, top: 42, size: 110, wide: true },
                ]}
            />
            <Glints spots={[{ left: 88, top: 17, size: 58 }]} />
            <Sparkles spots={scatter.slice(1)} />
        </>
    );
}

function Ornament() {
    return (
        <svg viewBox="-12 -12 24 24" fill="currentColor">
            <path d={sparkle} transform="translate(-1.5 1.5) scale(0.92)" />
            <path d={sparkle} transform="translate(7.6 -7.6) scale(0.36)" />
        </svg>
    );
}

const kilau: Season = { Scene, Ornament };

export default kilau;
