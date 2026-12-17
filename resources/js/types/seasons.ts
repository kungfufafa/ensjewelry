export type ScheduleStatus = 'live' | 'scheduled' | 'ended';

export interface ThemeSchedule {
    /** `YYYY-MM-DD` in Asia/Jakarta, like `endsOn`. */
    startsOn: string;
    endsOn: string;
    status: ScheduleStatus;
}

/** A theme in the dashboard: a moment's name, the look the home page wears for it, its banner, and when it runs. */
export interface ThemeRow {
    id: number;
    /** A look's key: resources/js/seasons/<look>.tsx. */
    look: string;
    lookLabel: string;
    name: string;
    /** One line above the menu while the theme runs; null for none. */
    bannerText: string | null;
    /** The news post the banner links to; null links to a WhatsApp chat. */
    bannerArticleId: number | null;
    bannerArticleTitle: string | null;
    bannerArticleStatus: 'live' | 'scheduled' | 'draft' | null;
    schedule: ThemeSchedule | null;
}

export interface LookChoice {
    key: string;
    label: string;
}

/** A news post a banner may link to. */
export interface ArticleChoice {
    id: number;
    title: string;
}

/** seasons/Index. */
export interface SeasonsProps {
    themes: ThemeRow[];
    looks: LookChoice[];
    /** The newest posts, published or set to publish, for a banner to link to. */
    articles: ArticleChoice[];
    /** Today in Asia/Jakarta, `YYYY-MM-DD`. */
    today: string;
}
