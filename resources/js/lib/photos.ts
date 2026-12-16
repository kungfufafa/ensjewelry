import type { PhotoSource } from './site';

/** Own photographs under public/ens/photos, with Unsplash placeholders for the slots not yet sent. */
export const photos = {
    hero: {
        src: '/ens/photos/hero.webp',
        srcSet: '/ens/photos/hero-1200.webp 1200w, /ens/photos/hero.webp 2000w',
        width: 2000,
        height: 1250,
    },
    proposal: '1529519195486-16945f0fb37f',
    weddingBands: { src: '/ens/photos/wedding-bands.webp', width: 1000, height: 800 },
    diamonds: { src: '/ens/photos/diamonds.webp', width: 1000, height: 800 },
    gold: '1616837874254-8d5aaa63e273',
    weddingCouple: '1529634806980-85c3dd6d34ac',
    silverRings: '1562249004-1f7289c19c49',
    palladiumRings: '1550368566-f9cc32d7392d',
    goldRings: '1606800052052-a08af7148866',
    solitaire: '1598560917807-1bae44bd2be8',
    goldChain: '1602173574767-37ac01994b2a',
    showroom: { src: '/ens/photos/store-karanggetas.webp', width: 1000, height: 750 },
} satisfies Record<string, PhotoSource>;
