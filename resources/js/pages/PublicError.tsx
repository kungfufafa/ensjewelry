import PageHero from '../components/PageHero';
import { Arrow, SitePage } from '../components/SiteChrome';
import { errorCopy } from '../lib/errors';
import type { ErrorProps } from '../lib/errors';

/**
 * An error on the public site, under the same menu bar and footer as every other page. The server names one
 * `Error` component for every error (HandleInertiaRequests::error_page); resources/js/app.tsx and
 * resources/views/app.html show this page in its place, and the dashboard keeps the plain pages/Error.tsx.
 *
 * It gets the error and the shared props only, so the footer lists the stores by name in place of their address
 * and opening hours.
 */
export default function PublicError({ error }: ErrorProps) {
    const [headline, text] = errorCopy(error.status);

    return (
        <SitePage place="halaman error">
            <PageHero crumbs={[{ label: headline }]} label={error.status} title={headline} lead={text} tall>
                <a className="btn btn--primary" href="/">
                    Kembali ke beranda
                    <Arrow />
                </a>
                <a className="btn btn--secondary" href="/#showroom">
                    Lihat store
                </a>
            </PageHero>
        </SitePage>
    );
}
