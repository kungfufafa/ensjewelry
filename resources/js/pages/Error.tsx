import { errorCopy } from '../lib/errors';
import type { ErrorProps } from '../lib/errors';
import { newTab, whatsapp } from '../lib/site';

// The error page of the sign-in page and the dashboard, in their shell (resources/views/analytics.html), whose
// stylesheet carries Tailwind utilities only. The server names this component for every error; the public site
// shows pages/PublicError.tsx in its place (publicPageFile in resources/js/lib/shells.ts).
export default function Error({ error }: ErrorProps) {
    const [headline, text] = errorCopy(error.status);

    return (
        <main className="flex min-h-dvh flex-col bg-white font-sans text-[#231a14]">
            <div className="px-5 py-6 sm:px-10 sm:py-8">
                <a href="/" className="flex w-fit items-center gap-2.5 rounded-lg text-[#231a14] no-underline">
                    <img src="/ens/logo-ring.webp" alt="" width={28} height={36} className="h-9 w-7 max-w-none" />
                    <span className="text-sm font-medium">En's Collections</span>
                </a>
            </div>

            <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center px-5 pb-24">
                <p className="m-0 text-sm font-medium tracking-wide text-[#c84500]">{error.status}</p>
                <h1 className="mt-3 mb-0 font-serif text-4xl leading-tight font-normal tracking-tight text-balance sm:text-5xl">
                    {headline}
                </h1>
                <p className="mt-4 mb-0 text-base leading-relaxed text-[#6f6863]">{text}</p>

                <div className="mt-8 flex flex-wrap gap-3">
                    <a
                        href="/"
                        className="inline-flex h-11 items-center rounded-full bg-[#c84500] px-5 text-[15px] font-medium text-white no-underline transition duration-150 hover:bg-[#a83a00]"
                    >
                        Kembali ke beranda
                    </a>
                    <a
                        href="/#showroom"
                        className="inline-flex h-11 items-center rounded-full border border-[#231a14]/15 px-5 text-[15px] font-medium text-[#231a14] no-underline transition duration-150 hover:border-[#231a14]/40"
                    >
                        Lihat store
                    </a>
                </div>

                <p className="mt-8 mb-0 text-sm text-[#6f6863]">
                    Butuh bantuan?{' '}
                    <a
                        {...newTab}
                        href={whatsapp()}
                        className="font-medium text-[#231a14] underline underline-offset-4"
                    >
                        Chat WhatsApp
                    </a>
                </p>
            </div>
        </main>
    );
}
