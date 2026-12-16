import { resolve } from 'node:path';

import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import type { Plugin } from 'vite';
import { defineConfig, lazyPlugins } from 'vite-plus';

// The same split as HandleInertiaRequests::root_view (src/http/middleware/handle_inertia_requests.rs): these pages
// render in resources/views/analytics.html, whose entry (dashboard.tsx) brings only this stylesheet.
const DASHBOARD_COMPONENTS = ['account/', 'analytics/', 'articles/', 'auth/', 'seasons/', 'users/'];
const DASHBOARD_URLS = ['/account', '/analytics', '/articles', '/login', '/seasons', '/users'];
const DASHBOARD_CSS = 'resources/css/analytics.css';

const SSR_STYLESHEET = /^<link rel="stylesheet" href="([^"]+)" data-vite-dev-id="[^"]*">$/;
const SSR_PAGE = /<script data-page="app" type="application\/json">(.*?)<\/script>/s;

function isDashboardPage(page: { component?: unknown; url?: unknown }): boolean {
    const { component, url } = page;
    return (
        (typeof component === 'string' && DASHBOARD_COMPONENTS.some((prefix) => component.startsWith(prefix))) ||
        (typeof url === 'string' && DASHBOARD_URLS.some((prefix) => url.startsWith(prefix)))
    );
}

/** Swaps the public stylesheet links in a dev SSR response for the dashboard's own, on dashboard pages only. */
function withDashboardStyles(json: string, dashboardCssId: string): string {
    let rendered: { head?: unknown; body?: unknown } | null;
    let page: { component?: unknown; url?: unknown };
    try {
        rendered = JSON.parse(json) as typeof rendered;
        const pageJson = typeof rendered?.body === 'string' ? SSR_PAGE.exec(rendered.body)?.[1] : undefined;
        if (!rendered || !Array.isArray(rendered.head) || !pageJson) return json;
        page = JSON.parse(pageJson) as typeof page;
    } catch {
        return json;
    }
    if (!isDashboardPage(page)) return json;

    const head = rendered.head.filter((tag): tag is string => typeof tag === 'string');
    const linked = head.map((tag) => SSR_STYLESHEET.exec(tag)?.[1]).find((href) => href !== undefined);
    if (!linked) return json;
    const href = new URL(`/${DASHBOARD_CSS}`, linked).href;
    const dashboardLink = `<link rel="stylesheet" href="${href}" data-vite-dev-id="${dashboardCssId}">`;
    return JSON.stringify({
        ...rendered,
        head: [dashboardLink, ...head.filter((tag) => !SSR_STYLESHEET.test(tag))],
    });
}

/**
 * Inertia's dev SSR endpoint renders every page through app.tsx and links that entry's stylesheets in the head, so
 * dashboard pages would also load the public design system, whose `.grid > *` and `.group` rules break the
 * dashboard's grids and navigation. A build links each entry's CSS from the manifest, so only dev needs this.
 */
function dashboardSsrStyles(): Plugin {
    return {
        name: 'ens:dashboard-ssr-styles',
        apply: 'serve',
        configureServer(server) {
            const dashboardCssId = resolve(server.config.root, DASHBOARD_CSS);
            // Registered before inertia()'s handler for the same path, so it sees that handler's response.
            server.middlewares.use('/__inertia_ssr', (req, res, next) => {
                if (req.method === 'POST') {
                    const end = res.end.bind(res) as (...args: unknown[]) => typeof res;
                    res.end = ((chunk?: unknown, ...rest: unknown[]) =>
                        end(
                            typeof chunk === 'string' ? withDashboardStyles(chunk, dashboardCssId) : chunk,
                            ...rest,
                        )) as typeof res.end;
                }
                next();
            });
        },
    };
}

export default defineConfig({
    lint: {
        ignorePatterns: ['public/**', 'bootstrap/ssr/**', 'storage/**', 'target/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        ignorePatterns: ['**/*.md', 'resources/views/**', 'public/**'],
    },
    plugins: lazyPlugins(() => [
        laravel({
            input: ['resources/js/app.tsx', 'resources/js/dashboard.tsx'],
            refresh: ['resources/views/**'],
            // The Rust server uses HTTP by default.
            detectTls: false,
        }),
        dashboardSsrStyles(),
        inertia(),
        react(),
        tailwindcss(),
        wgslVitePlugin(),
    ]),
    server: {
        host: 'localhost',
        // The app writes to storage/ and Cargo to target/: neither is a change to the frontend.
        watch: { ignored: ['**/storage/**', '**/target/**'] },
    },
});
