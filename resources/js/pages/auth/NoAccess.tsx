import { Form, Link } from '@inertiajs/react';

interface Props {
    email: string;
    canViewAnalytics: boolean;
}

export default function NoAccess({ email, canViewAnalytics }: Props) {
    return (
        <main className="relative flex min-h-dvh flex-col items-center justify-center bg-neutral-50 px-4 py-10 font-sans">
            <div className="w-full max-w-[420px] text-center">
                <img
                    src="/ens/logo-mark.png"
                    alt=""
                    width={56}
                    height={56}
                    className="mx-auto size-14 rounded-full shadow-sm ring-1 ring-black/5"
                />
                <p className="mt-4 text-sm font-medium text-neutral-500">En&apos;s Collections</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Tidak punya akses</h1>
                <p className="mt-3 text-sm text-neutral-600">
                    Akun <span className="font-medium break-all text-ink">{email}</span>{' '}
                    {canViewAnalytics
                        ? 'tidak punya izin untuk membuka halaman ini.'
                        : 'belum punya izin untuk membuka dasbor analitik.'}{' '}
                    Minta admin mengubah peran akun Anda bila perlu.
                </p>

                <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                    {canViewAnalytics && (
                        <Link
                            href="/analytics"
                            className="inline-flex h-10 items-center rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-ink shadow-xs hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-ink"
                        >
                            Kembali ke ringkasan
                        </Link>
                    )}
                    <Form action="/logout" method="post">
                        {({ processing }) => (
                            <button
                                type="submit"
                                disabled={processing}
                                className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-medium text-white shadow-xs hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50"
                            >
                                Keluar dan masuk dengan akun lain
                            </button>
                        )}
                    </Form>
                </div>
            </div>
        </main>
    );
}
