import { photos } from './photos';
import type { PhotoSource } from './site';

/** A buyer's guide as src/http/handlers/guides.rs sends it, the single source for its text and its head. */
export interface GuideSection {
    heading: string;
    paragraphs: string[];
    points: string[];
    /** The points are steps to follow in order. */
    ordered: boolean;
}

export interface GuideCard {
    slug: string;
    title: string;
    description: string;
}

export interface Guide extends GuideCard {
    /** When the text last changed, as YYYY-MM-DD. */
    updated: string;
    sections: GuideSection[];
}

export function guidePath(guide: GuideCard) {
    return `/panduan/${guide.slug}`;
}

export interface GuidePhoto {
    source: PhotoSource;
    alt: string;
    position?: string;
}

const fallbackGuidePhoto: GuidePhoto = {
    source: photos.diamonds,
    alt: 'Model mengenakan anting dan cincin berlian',
};

const guidePhotos: Record<string, GuidePhoto> = {
    'cara-memilih-cincin-nikah': {
        source: photos.hero,
        alt: 'Pengantin mengenakan kalung, anting, dan cincin berlian',
        position: '58% 14%',
    },
    'cara-mengukur-ukuran-cincin': {
        source: photos.weddingBands,
        alt: 'Cincin berlian di jari dan sepasang cincin nikah di dalam kotaknya',
        position: '70% 42%',
    },
    'memilih-cincin-lamaran-berlian': {
        source: photos.diamonds,
        alt: 'Model mengenakan anting dan cincin berlian',
        position: '50% 78%',
    },
};

/**
 * A guide's photograph, on its card and across the top of its page. The stores' own photographs are also named in
 * the guide's Article data (`photo` in src/http/handlers/guides.rs); keep the two in step.
 */
export function guidePhoto(guide: GuideCard): GuidePhoto {
    return guidePhotos[guide.slug] ?? fallbackGuidePhoto;
}

const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

/** "2026-12-12" as "12 Desember 2026", the same on the server and in the browser whatever their timezone. */
export function longDate(date: string) {
    const [year, month, day] = date.split('-').map(Number);

    return `${day} ${months[month - 1]} ${year}`;
}
