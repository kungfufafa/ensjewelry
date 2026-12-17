import type { PhotoSource } from './site';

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

export function storePath(store: Pick<Store, 'slug'>) {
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

export interface StorePhoto {
    source: PhotoSource;
    alt: string;
    position?: string;
}

const fallbackStorePhoto: StorePhoto = {
    source: '1622704776938-bed6cd156e04',
    alt: 'Etalase perhiasan emas di store yang terang',
    position: '50% 50%',
};

/** The stores' own photographs, also named in each store's JSON-LD (`photo` in src/http/handlers/stores.rs). */
const storePhotos: Record<string, StorePhoto> = {
    karanggetas: {
        source: { src: '/ens/photos/store-karanggetas.webp', width: 1000, height: 750 },
        alt: "Interior dan etalase perhiasan di store En's Collections Karanggetas, Cirebon",
    },
    'csb-mall': {
        source: { src: '/ens/photos/store-csb-mall.webp', width: 1000, height: 750 },
        alt: "Store En's Collections di CSB Mall, Cirebon",
        position: '50% 20%',
    },
};

export function storePhoto(store: Store): StorePhoto {
    return storePhotos[store.slug] ?? fallbackStorePhoto;
}
