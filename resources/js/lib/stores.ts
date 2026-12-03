/** One line of a store's opening hours, e.g. Senin–Sabtu 09.00–16.45, or Minggu with no time when it is closed. */
export interface OpeningDays {
    days: string;
    time?: string;
}

/** A store as src/http/handlers/stores.rs sends it, the single source for the home cards and the store pages. */
export interface Store {
    slug: string;
    name: string;
    tag?: string | null;
    /** The store page's H1, such as "Toko emas dan berlian Karanggetas Cirebon". */
    heading: string;
    street: string;
    area: string;
    city: string;
    postalCode: string;
    mapsUrl: string;
    phone: string;
    whatsapp: string;
    /** Days with the same hours together, such as Senin–Sabtu. */
    hours: OpeningDays[];
    /** Monday to Sunday, one line each. */
    week: OpeningDays[];
}

export function storePath(store: Store) {
    return `/store/${store.slug}`;
}

export function storeLabel(store: Store) {
    return store.tag ? `${store.city} · ${store.tag}` : store.city;
}

export function storeWhatsapp(store: Store, message?: string) {
    const chat = `https://wa.me/${store.whatsapp}`;

    return message ? `${chat}?text=${encodeURIComponent(message)}` : chat;
}

/** +6285724534336 → 0857-2453-4336, the way the number is written on cards and in the shops. */
export function localNumber(phone: string) {
    const digits = `0${phone.replace(/^\+62/, '')}`;

    return [digits.slice(0, 4), digits.slice(4, 8), digits.slice(8)].join('-');
}

/** An Unsplash placeholder of a store's display case until the owner sends photographs of the stores themselves. */
export const storePhoto = '1622704776938-bed6cd156e04';
