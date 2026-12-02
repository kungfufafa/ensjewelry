import { Form } from '@inertiajs/react';
import { useId } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import { PageHeader, Panel, inputClass, primaryButtonClass } from '@/components/analytics/ui';

/** Mirrors `account::Account` (src/http/handlers/account.rs). */
interface Account {
    name: string;
    email: string;
    roleLabel: string;
}

interface Props {
    account: Account;
}

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} role="alert" className="text-xs text-red-700">
            {message}
        </p>
    );
}

const labelClass = 'text-sm font-medium text-ink';

function ProfileForm({ account }: { account: Account }) {
    const id = useId();
    return (
        <Form action="/account" method="patch" options={{ preserveScroll: true }} className="flex flex-col gap-4">
            {({ errors, processing, isDirty }) => (
                <>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-name`} className={labelClass}>
                            Nama
                        </label>
                        <input
                            id={`${id}-name`}
                            name="name"
                            required
                            maxLength={255}
                            autoComplete="name"
                            defaultValue={account.name}
                            className={inputClass}
                            aria-invalid={!!errors.name}
                            aria-describedby={errors.name ? `${id}-name-error` : undefined}
                        />
                        <FieldError id={`${id}-name-error`} message={errors.name} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-email`} className={labelClass}>
                            Email
                        </label>
                        <input
                            id={`${id}-email`}
                            type="email"
                            value={account.email}
                            readOnly
                            disabled
                            className={inputClass}
                            aria-describedby={`${id}-email-help`}
                        />
                        <p id={`${id}-email-help`} className="text-xs text-neutral-500">
                            Peran: {account.roleLabel}. Email dan peran hanya bisa diubah oleh admin.
                        </p>
                    </div>
                    <div>
                        <button type="submit" className={primaryButtonClass} disabled={processing || !isDirty}>
                            {processing ? 'Menyimpan…' : 'Simpan nama'}
                        </button>
                    </div>
                </>
            )}
        </Form>
    );
}

function PasswordForm() {
    const id = useId();
    return (
        <Form
            action="/account/password"
            method="put"
            options={{ preserveScroll: true }}
            resetOnSuccess
            resetOnError
            className="flex flex-col gap-4"
        >
            {({ errors, processing }) => (
                <>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-current`} className={labelClass}>
                            Kata sandi saat ini
                        </label>
                        <input
                            id={`${id}-current`}
                            name="current_password"
                            type="password"
                            required
                            autoComplete="current-password"
                            className={inputClass}
                            aria-invalid={!!errors.current_password}
                            aria-describedby={errors.current_password ? `${id}-current-error` : undefined}
                        />
                        <FieldError id={`${id}-current-error`} message={errors.current_password} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-password`} className={labelClass}>
                            Kata sandi baru
                        </label>
                        <input
                            id={`${id}-password`}
                            name="password"
                            type="password"
                            required
                            minLength={12}
                            maxLength={72}
                            autoComplete="new-password"
                            className={inputClass}
                            aria-invalid={!!errors.password}
                            aria-describedby={[`${id}-password-help`, errors.password && `${id}-password-error`]
                                .filter(Boolean)
                                .join(' ')}
                        />
                        <p id={`${id}-password-help`} className="text-xs text-neutral-500">
                            12–72 karakter
                        </p>
                        <FieldError id={`${id}-password-error`} message={errors.password} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-confirmation`} className={labelClass}>
                            Ulangi kata sandi baru
                        </label>
                        <input
                            id={`${id}-confirmation`}
                            name="password_confirmation"
                            type="password"
                            required
                            minLength={12}
                            maxLength={72}
                            autoComplete="new-password"
                            className={inputClass}
                        />
                    </div>
                    <p className="text-xs text-neutral-500">
                        Setelah kata sandi diganti, perangkat lain yang masih masuk akan keluar otomatis.
                    </p>
                    <div>
                        <button type="submit" className={primaryButtonClass} disabled={processing}>
                            {processing ? 'Menyimpan…' : 'Ganti kata sandi'}
                        </button>
                    </div>
                </>
            )}
        </Form>
    );
}

export default function AccountEdit({ account }: Props) {
    return (
        <>
            <PageHeader title="Akun" description="Nama dan kata sandi akun Anda" />

            <div className="flex max-w-xl flex-col gap-5">
                <Panel title="Profil">
                    <ProfileForm account={account} />
                </Panel>

                <Panel title="Kata sandi">
                    <PasswordForm />
                </Panel>
            </div>
        </>
    );
}

AccountEdit.layout = layout;
