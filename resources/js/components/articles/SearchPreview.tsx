const SITE_NAME = "En's Collections";

/** Roughly how a page shows up in Google's results, so editors see their title and description at a glance. */
export function SearchPreview({
    site,
    path,
    title,
    description,
}: {
    site: string;
    /** The address after the domain, as Google writes it: `berita › promo-akhir-tahun`. */
    path: string;
    title: string;
    description: string;
}) {
    const host = site.replace(/^https?:\/\//, '');
    return (
        <div className="rounded-lg border border-ink/8 bg-neutral-50 p-4" aria-label="Contoh hasil pencarian Google">
            <p className="truncate text-xs text-neutral-600">
                {host} › {path}
            </p>
            <p className="mt-1 line-clamp-1 text-lg leading-snug text-[#1a0dab]">{`${title} · ${SITE_NAME}`}</p>
            <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{description}</p>
        </div>
    );
}
