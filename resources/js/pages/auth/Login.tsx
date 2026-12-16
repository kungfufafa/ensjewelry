import { Form } from '@inertiajs/react';
import { useState } from 'react';

type Credentials = { email?: string; password?: string; remember?: string };

const inputClass =
    'block h-11 w-full rounded-lg border border-ink/12 bg-white px-3.5 text-[15px] text-ink outline-none transition-[color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-neutral-400 hover:border-ink/25 focus:border-ink focus:ring-2 focus:ring-ink/15 aria-invalid:border-red-500 aria-invalid:focus:border-red-600 aria-invalid:focus:ring-red-500/20';

export default function Login({ status }: { status?: string | null }) {
    const [showPassword, setShowPassword] = useState(false);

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
                    <h1 className="text-2xl font-medium text-balance">Masuk</h1>

                    {status && (
                        <p
                            role="status"
                            className="mt-6 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
                        >
                            {status}
                        </p>
                    )}

                    <div className="mt-8">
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
                                        <label htmlFor="email" className="text-sm font-medium">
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
                                        <label htmlFor="password" className="text-sm font-medium">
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
                                                className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-medium text-neutral-600 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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

                                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-neutral-600 select-none">
                                        <input
                                            type="checkbox"
                                            name="remember"
                                            className="size-4 accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                        />
                                        Ingat saya di perangkat ini
                                    </label>

                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-ink px-4 text-[15px] font-medium text-white transition-[color,background-color,border-color,scale] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-ink/90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-70 motion-reduce:active:scale-100"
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
                </div>
            </div>
        </main>
    );
}
