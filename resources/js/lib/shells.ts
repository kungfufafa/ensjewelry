/**
 * The site runs in two shells: the public pages in resources/views/app.html, and the sign-in page and dashboard in
 * resources/views/analytics.html. These are the URLs of the second, the same list as
 * HandleInertiaRequests::root_view (src/http/middleware/handle_inertia_requests.rs).
 */
export const DASHBOARD_URLS = ['/account', '/analytics', '/articles', '/login', '/seasons', '/users'];

export function isDashboardUrl(url: string) {
    return DASHBOARD_URLS.some((prefix) => url.startsWith(prefix));
}

/**
 * The page file behind a component name, for the public entry (resources/js/app.tsx). The server names one `Error`
 * component for every error; on the public site it is pages/PublicError.tsx, under the menu bar and footer. Server
 * rendering runs the dashboard's pages through the public entry as well, so by its URL a dashboard error keeps the
 * plain pages/Error.tsx there too. resources/views/app.html preloads the same file.
 */
export function publicPageFile(name: string, page?: { url: string }) {
    return name === 'Error' && !isDashboardUrl(page?.url ?? '') ? 'PublicError' : name;
}
