import { Form, Link } from '@inertiajs/react';

interface Props {
    email: string;
    canViewAnalytics: boolean;
    canManageNews: boolean;
}

/** Same button primitives as the sign-in page. */
const primaryButton =
    'inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-ink px-4 text-[15px] font-medium text-white transition-[color,background-color,border-color,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-ink/90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-70 motion-reduce:active:scale-100';
const secondaryButton =
    'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-ink/12 bg-white px-4 text-[15px] font-medium text-ink transition-[color,background-color,border-color,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ink/20 hover:bg-ink/[0.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:active:scale-100';

export default function NoAccess({ email, canViewAnalytics, canManageNews }: Props) {
    return (
        <main className="flex min-h-dvh flex-col bg-white font-sans text-ink">
            <div className="flex flex-1 flex-col px-5 py-6 sm:px-10 sm:py-8">
                <a
                    href="/"
                    aria-label="En's Collections, kembali ke situs"
                    className="flex w-fit items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                >
                    <img src="/ens/logo-ring.webp" alt="" width={28} height={36} className="h-9 w-auto" />
                    <span className="text-sm font-medium">En&apos;s Collections</span>
                </a>

                <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center py-12">
                    <h1 className="text-2xl font-medium text-balance">Tidak punya akses</h1>
                    <p className="mt-3 text-sm text-pretty text-neutral-600">
                        Akun <span className="font-medium break-all text-ink">{email}</span>{' '}
                        {canViewAnalytics
                            ? 'tidak punya izin untuk membuka halaman ini.'
                            : 'belum punya izin untuk membuka dasbor analitik.'}{' '}
                        Minta admin mengubah peran akun Anda bila perlu.
                    </p>

                    <div className="mt-8 flex flex-col gap-3">
                        {canViewAnalytics && (
                            <Link href="/analytics" className={primaryButton}>
                                Kembali ke ringkasan
                            </Link>
                        )}
                        {!canViewAnalytics && canManageNews && (
                            <Link href="/articles" className={primaryButton}>
                                Buka daftar berita
                            </Link>
                        )}
                        <Link href="/account" className={secondaryButton}>
                            Ubah nama atau kata sandi
                        </Link>
                        <Form action="/logout" method="post" className="flex flex-col">
                            {({ processing }) => (
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className={canViewAnalytics || canManageNews ? secondaryButton : primaryButton}
                                >
                                    {processing ? 'Memproses…' : 'Keluar dan masuk dengan akun lain'}
                                </button>
                            )}
                        </Form>
                    </div>
                </div>
            </div>
        </main>
    );
}
