import '../../css/page.css';

import type { ReactNode } from 'react';

export interface Crumb {
    label: string;
    href?: string;
}

/** Where a page sits under Beranda; the last crumb is the page itself and takes no link. */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
    return (
        <nav className="ens-crumbs" aria-label="Breadcrumb">
            <a href="/">Beranda</a>
            {crumbs.map((crumb) => (
                <span key={crumb.label} className="ens-crumbs__crumb">
                    <span aria-hidden="true">/</span>
                    {crumb.href ? (
                        <a href={crumb.href}>{crumb.label}</a>
                    ) : (
                        <span aria-current="page">{crumb.label}</span>
                    )}
                </span>
            ))}
        </nav>
    );
}

interface PageHeroProps {
    crumbs: Crumb[];
    /** The small line above the heading. */
    label?: ReactNode;
    title: ReactNode;
    lead?: ReactNode;
    /** Shown above the heading: an editor's note on a preview. */
    note?: ReactNode;
    /** A <PageCover> follows the band and sits across its lower edge. */
    cover?: boolean;
    /** The band is all the page has, as on an error page, so it stands taller. */
    tall?: boolean;
    /** Under the heading: the page's buttons or filters. */
    children?: ReactNode;
}

/**
 * How every page beside the home page opens: the trail back to Beranda and the page's heading, centred on the
 * surface ground under the menu bar.
 */
export default function PageHero({
    crumbs,
    label,
    title,
    lead,
    note,
    cover = false,
    tall = false,
    children,
}: PageHeroProps) {
    return (
        <header className={`ens-page-hero${cover ? ' ens-page-hero--cover' : ''}${tall ? ' ens-page-hero--tall' : ''}`}>
            <div className="wrap">
                <Breadcrumbs crumbs={crumbs} />
                {note}
                <div className="ens-head ens-head--centre ens-page-hero__head">
                    {label && <p className="t-label">{label}</p>}
                    <h1>{title}</h1>
                    {lead && <p>{lead}</p>}
                </div>
                {children && <div className="ens-page-hero__more">{children}</div>}
            </div>
        </header>
    );
}

/** The page's photograph, across the lower edge of a <PageHero cover>. */
export function PageCover({ children }: { children: ReactNode }) {
    return <div className="wrap ens-page-cover">{children}</div>;
}
