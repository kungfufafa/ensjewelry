import '../../css/reading.css';

import type { ReactNode } from 'react';

import type { Store } from '../lib/stores';
import { SitePage } from './SiteChrome';

export interface Crumb {
    label: string;
    href?: string;
}

/** Where a page sits under Beranda; the last crumb is the page itself and takes no link. */
export function Breadcrumbs({ crumbs, className = '' }: { crumbs: Crumb[]; className?: string }) {
    return (
        <nav className={`ens-reading__crumbs ${className}`} aria-label="Breadcrumb">
            <a href="/">Beranda</a>
            {crumbs.map((crumb) => (
                <span key={crumb.label} className="ens-reading__crumb">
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

interface ReadingPageProps {
    crumbs: Crumb[];
    /** Names the WhatsApp buttons in analytics, such as "panduan". */
    place: string;
    /** For the footer's address and opening hours. */
    stores: Store[];
    children: ReactNode;
}

/** One reading column under the home page's menu bar, with its footer: the about page and the buyer's guides. */
export default function ReadingPage({ crumbs, place, stores, children }: ReadingPageProps) {
    return (
        <SitePage stores={stores} place={place} className="ens-reading">
            <div className="wrap ens-reading__wrap">
                <Breadcrumbs crumbs={crumbs} />
                {children}
            </div>
        </SitePage>
    );
}
