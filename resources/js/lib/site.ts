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
export function photo(id: string, width: number, height: number) {
    return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&h=${height}&q=80`;
}
