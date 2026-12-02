import { Form } from '@inertiajs/react';
import { useState } from 'react';

type Credentials = { email?: string; password?: string; remember?: string };

const inputClass =
    'block w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-[15px] text-ink shadow-xs outline-none transition placeholder:text-neutral-400 focus:border-ink focus:ring-3 focus:ring-ink/10 aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/15';

export default function Login({ status }: { status?: string | null }) {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <main className="relative flex min-h-dvh flex-col items-center justify-center bg-neutral-50 px-4 py-10 font-sans">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-linear-to-b from-brand/8 to-transparent"
            />

            <div className="relative w-full max-w-[400px]">
                <div className="mb-8 flex flex-col items-center text-center">
                    <img
                        src="/ens/logo-mark.png"
                        alt=""
                        width={56}
                        height={56}
                        className="size-14 rounded-full shadow-sm ring-1 ring-black/5"
                    />
                    <p className="mt-4 text-sm font-medium text-neutral-500">En&apos;s Collections</p>
                    <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Masuk ke dasbor analitik</h1>
                    <p className="mt-2 text-sm text-neutral-500">Khusus tim En&apos;s Collections.</p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                    {status && (
                        <p
                            role="status"
                            className="mb-5 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
                        >
                            {status}
                        </p>
                    )}

                    <Form<Credentials>
                        action="/login"
                        method="post"
                        resetOnError={['password']}
                        transform={(data) => ({ ...data, remember: data.remember === 'on' })}
                        className="flex flex-col gap-5"
                        noValidate
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="email" className="text-sm font-medium text-ink">
                                        Email
                                    </label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        inputMode="email"
                                        autoComplete="username"
                                        autoFocus
                                        required
                                        placeholder="nama@enscollections.com"
                                        aria-invalid={errors.email ? true : undefined}
                                        aria-describedby={errors.email ? 'email-error' : undefined}
                                        className={inputClass}
                                    />
                                    {errors.email && (
                                        <p id="email-error" role="alert" className="text-sm text-red-600">
                                            {errors.email}
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="password" className="text-sm font-medium text-ink">
                                        Kata sandi
                                    </label>
                                    <div className="relative">
                                        <input
                                            id="password"
                                            name="password"
                                            type={showPassword ? 'text' : 'password'}
                                            autoComplete="current-password"
                                            required
                                            aria-invalid={errors.password ? true : undefined}
                                            aria-describedby={errors.password ? 'password-error' : undefined}
                                            className={`${inputClass} pr-24`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((shown) => !shown)}
                                            aria-pressed={showPassword}
                                            aria-controls="password"
                                            className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/20 focus-visible:outline-none"
                                        >
                                            {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p id="password-error" role="alert" className="text-sm text-red-600">
                                            {errors.password}
                                        </p>
                                    )}
                                </div>

                                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-neutral-700 select-none">
                                    <input
                                        type="checkbox"
                                        name="remember"
                                        className="size-4 rounded border-neutral-300 accent-ink"
                                    />
                                    Ingat saya di perangkat ini
                                </label>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-ink px-4 text-[15px] font-medium text-white transition hover:bg-ink/90 focus-visible:ring-3 focus-visible:ring-brand/40 focus-visible:outline-none disabled:cursor-wait disabled:opacity-70"
                                >
                                    {processing && (
                                        <svg
                                            className="size-4 animate-spin motion-reduce:hidden"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <circle
                                                cx="12"
                                                cy="12"
                                                r="9"
                                                stroke="currentColor"
                                                strokeOpacity="0.3"
                                                strokeWidth="3"
                                            />
                                            <path
                                                d="M21 12a9 9 0 0 0-9-9"
                                                stroke="currentColor"
                                                strokeWidth="3"
                                                strokeLinecap="round"
                                            />
                                        </svg>
                                    )}
                                    {processing ? 'Memproses…' : 'Masuk'}
                                </button>
                            </>
                        )}
                    </Form>
                </div>

                <p className="mt-6 text-center text-sm text-neutral-500">
                    Lupa kata sandi? Hubungi admin untuk mengatur ulang.
                </p>
                <p className="mt-2 text-center text-sm">
                    <a href="/" className="text-neutral-500 underline-offset-4 hover:text-ink hover:underline">
                        Kembali ke situs
                    </a>
                </p>
            </div>
        </main>
    );
}
