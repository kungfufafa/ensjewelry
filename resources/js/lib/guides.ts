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
