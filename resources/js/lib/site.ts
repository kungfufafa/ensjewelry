export const whatsappNumber = '6285724534336';
export const instagram = 'https://www.instagram.com/enscollections/';
export const threads = 'https://www.threads.com/@enscollections';

export function whatsapp(message?: string) {
    const chat = `https://wa.me/${whatsappNumber}`;

    return message ? `${chat}?text=${encodeURIComponent(message)}` : chat;
}

/** Links that leave the site open in a new tab, so the page (and the chosen store) stays open behind them. */
export const newTab = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Unsplash placeholders until En's Collections sends its own photographs (put those in public/ens/photos). */
export function photo(id: string, width: number, height: number, quality = 75) {
    return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&h=${height}&q=${quality}`;
}

/**
 * The same crop at a few widths, so a phone downloads a 400px tile rather than the 1000px desktop one.
 * `sizes` says how wide the image is shown on each screen; spread the result onto an <img>.
 */
export function responsivePhoto(id: string, width: number, height: number, sizes: string, quality?: number) {
    const widths = [0.4, 0.6, 0.8, 1].map((share) => Math.round(width * share));

    return {
        src: photo(id, width, height, quality),
        srcSet: widths.map((w) => `${photo(id, w, Math.round((height * w) / width), quality)} ${w}w`).join(', '),
        sizes,
        width,
        height,
    };
}

/**
 * How wide the 16:10 hero photo is drawn. It covers (object-fit) a box as tall as min(100svh - nav, 780px),
 * or 88svh on a phone (resources/css/home.css), so on a phone or a tall screen its height sets the width:
 * up to 1.6 × 780 = 1248px, wider than the screen.
 */
export const heroPhotoSizes =
    '(max-width: 639px) 1250px, (max-width: 1249px) and (max-aspect-ratio: 8/5) 1250px, 100vw';

/**
 * A season's hero photo: a 270px band on a phone (1.6 × 270 = 432px wide at least), and the right two thirds
 * of the hero above that, which its height widens to as much as 1248px (resources/css/seasons/).
 */
export const seasonHeroPhotoSizes =
    '(max-width: 431px) 432px, (max-width: 639px) 100vw, (max-width: 1835px) 1250px, 68vw';
