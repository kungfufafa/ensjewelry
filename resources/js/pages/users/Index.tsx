import { Form } from '@inertiajs/react';
import { useId, useRef, useState } from 'react';

import { layout } from '@/components/analytics/AnalyticsLayout';
import {
    Badge,
    PageHeader,
    Panel,
    buttonClass,
    inputClass,
    primaryButtonClass,
    selectClass,
} from '@/components/analytics/ui';
import { formatDate } from '@/lib/analytics-format';
import type { PermissionName, RoleOption, UserRow, UsersProps } from '@/types/analytics';

const PERMISSION_LABELS: Record<PermissionName, string> = {
    'analytics.view': 'lihat laporan',
    'analytics.export': 'ekspor',
    'users.manage': 'kelola pengguna',
};

function permissionsText(role: RoleOption): string {
    return role.permissions.length === 0
        ? 'tanpa akses dasbor'
        : role.permissions.map((p) => PERMISSION_LABELS[p]).join(', ');
}

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} role="alert" className="text-xs text-red-700">
            {message}
        </p>
    );
}

function CreateUser({ roles }: { roles: RoleOption[] }) {
    const id = useId();
    return (
        <Form
            action="/users"
            method="post"
            resetOnSuccess
            disableWhileProcessing
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        >
            {({ errors, processing }) => (
                <>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-name`} className="text-sm font-medium text-ink">
                            Nama
                        </label>
                        <input
                            id={`${id}-name`}
                            name="name"
                            required
                            maxLength={255}
                            autoComplete="off"
                            className={inputClass}
                            aria-invalid={!!errors.name}
                            aria-describedby={errors.name ? `${id}-name-error` : undefined}
                        />
                        <FieldError id={`${id}-name-error`} message={errors.name} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-email`} className="text-sm font-medium text-ink">
                            Email
                        </label>
                        <input
                            id={`${id}-email`}
                            name="email"
                            type="email"
                            required
                            autoComplete="off"
                            className={inputClass}
                            aria-invalid={!!errors.email}
                            aria-describedby={errors.email ? `${id}-email-error` : undefined}
                        />
                        <FieldError id={`${id}-email-error`} message={errors.email} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-role`} className="text-sm font-medium text-ink">
                            Peran
                        </label>
                        <select
                            id={`${id}-role`}
                            name="role"
                            defaultValue="viewer"
                            className={`${selectClass} w-full py-2`}
                            aria-invalid={!!errors.role}
                            aria-describedby={[`${id}-role-help`, errors.role && `${id}-role-error`]
                                .filter(Boolean)
                                .join(' ')}
                        >
                            {roles.map((role) => (
                                <option key={role.value} value={role.value}>
                                    {role.label}
                                </option>
                            ))}
                        </select>
                        <FieldError id={`${id}-role-error`} message={errors.role} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor={`${id}-password`} className="text-sm font-medium text-ink">
                            Kata sandi awal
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
                    <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 xl:col-span-4">
                        <ul id={`${id}-role-help`} className="flex flex-col gap-0.5 text-xs text-neutral-500">
                            {roles.map((role) => (
                                <li key={role.value}>
                                    <span className="font-medium text-neutral-700">{role.label}</span>:{' '}
                                    {permissionsText(role)}
                                </li>
                            ))}
                        </ul>
                        <button type="submit" className={primaryButtonClass} disabled={processing}>
                            {processing ? 'Menyimpan…' : 'Tambah pengguna'}
                        </button>
                    </div>
                </>
            )}
        </Form>
    );
}

function UserItem({ user, roles }: { user: UserRow; roles: RoleOption[] }) {
    const id = useId();
    const [resetting, setResetting] = useState(false);
    const [saved, setSaved] = useState(false);
    const toggleRef = useRef<HTMLButtonElement>(null);

    const closeReset = () => {
        setResetting(false);
        toggleRef.current?.focus();
    };

    return (
        <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                        {user.name}
                        {user.isSelf && <Badge>Anda</Badge>}
                    </p>
                    <p className="truncate text-sm text-neutral-600">{user.email}</p>
                    <p className="text-xs text-neutral-500">Dibuat {formatDate(user.createdAt.slice(0, 10))}</p>
                </div>

                <div className="flex flex-wrap items-start gap-2">
                    <Form
                        action={`/users/${user.id}`}
                        method="patch"
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-1"
                    >
                        {({ errors, processing, isDirty }) => (
                            <>
                                <div className="flex items-center gap-2">
                                    <label htmlFor={`${id}-role`} className="sr-only">
                                        Peran {user.name}
                                    </label>
                                    <select
                                        id={`${id}-role`}
                                        name="role"
                                        defaultValue={user.role}
                                        disabled={user.isSelf}
                                        className={selectClass}
                                        aria-invalid={!!errors.role}
                                        aria-describedby={
                                            [user.isSelf && `${id}-role-note`, errors.role && `${id}-role-error`]
                                                .filter(Boolean)
                                                .join(' ') || undefined
                                        }
                                    >
                                        {roles.map((role) => (
                                            <option key={role.value} value={role.value}>
                                                {role.label}
                                            </option>
                                        ))}
                                    </select>
                                    {!user.isSelf && (
                                        <button type="submit" className={buttonClass} disabled={processing || !isDirty}>
                                            Simpan peran
                                        </button>
                                    )}
                                </div>
                                {user.isSelf && (
                                    <p id={`${id}-role-note`} className="text-xs text-neutral-500">
                                        Peran akun sendiri tidak bisa diubah
                                    </p>
                                )}
                                <FieldError id={`${id}-role-error`} message={errors.role} />
                            </>
                        )}
                    </Form>

                    <button
                        ref={toggleRef}
                        type="button"
                        className={buttonClass}
                        aria-expanded={resetting}
                        aria-controls={resetting ? `${id}-reset` : undefined}
                        onClick={() => {
                            setSaved(false);
                            setResetting((open) => !open);
                        }}
                    >
                        Atur ulang kata sandi
                    </button>

                    {!user.isSelf && (
                        <Form
                            action={`/users/${user.id}`}
                            method="delete"
                            options={{ preserveScroll: true }}
                            onBefore={() =>
                                window.confirm(`Hapus pengguna ${user.email}? Tindakan ini tidak dapat dibatalkan.`)
                            }
                            className="flex flex-col gap-1"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className={`${buttonClass} border-red-200 text-red-700 hover:bg-red-50`}
                                    >
                                        Hapus
                                    </button>
                                    <FieldError id={`${id}-delete-error`} message={errors.user} />
                                </>
                            )}
                        </Form>
                    )}
                </div>
            </div>

            {resetting && (
                <Form
                    action={`/users/${user.id}/password`}
                    method="put"
                    options={{ preserveScroll: true }}
                    resetOnSuccess
                    resetOnError
                    onSuccess={() => {
                        setSaved(true);
                        closeReset();
                    }}
                    id={`${id}-reset`}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            event.preventDefault();
                            closeReset();
                        }
                    }}
                    className="flex flex-col gap-1.5 rounded-lg bg-neutral-50 p-3 sm:max-w-md"
                >
                    {({ errors, processing }) => (
                        <>
                            <label htmlFor={`${id}-password`} className="text-sm font-medium text-ink">
                                Kata sandi baru untuk {user.email}
                            </label>
                            <div className="flex flex-wrap gap-2">
                                <input
                                    id={`${id}-password`}
                                    name="password"
                                    type="password"
                                    required
                                    minLength={12}
                                    maxLength={72}
                                    autoComplete="new-password"
                                    // The form opens on demand, so the field it exists for takes focus.
                                    // oxlint-disable-next-line jsx-a11y/no-autofocus
                                    autoFocus
                                    className={`${inputClass} min-w-0 flex-1`}
                                    aria-invalid={!!errors.password}
                                    aria-describedby={[`${id}-password-help`, errors.password && `${id}-password-error`]
                                        .filter(Boolean)
                                        .join(' ')}
                                />
                                <div className="flex gap-2">
                                    <button type="button" className={buttonClass} onClick={closeReset}>
                                        Batal
                                    </button>
                                    <button type="submit" className={primaryButtonClass} disabled={processing}>
                                        {processing ? 'Menyimpan…' : 'Simpan'}
                                    </button>
                                </div>
                            </div>
                            <p id={`${id}-password-help`} className="text-xs text-neutral-500">
                                12–72 karakter. Sampaikan kata sandi ini secara langsung kepada pengguna.
                            </p>
                            <FieldError id={`${id}-password-error`} message={errors.password} />
                        </>
                    )}
                </Form>
            )}
            <p role="status" className="text-xs text-neutral-600 empty:hidden">
                {saved ? `Kata sandi baru untuk ${user.email} tersimpan` : ''}
            </p>
        </li>
    );
}

export default function Users({ users, roles }: UsersProps) {
    return (
        <>
            <PageHeader title="Pengguna" description="Siapa saja yang bisa membuka dasbor analitik, dan apa perannya" />

            <Panel title="Tambah pengguna">
                <CreateUser roles={roles} />
            </Panel>

            <Panel title={`Semua pengguna (${users.length})`}>
                <ul className="flex flex-col divide-y divide-neutral-100">
                    {users.map((user) => (
                        <UserItem key={`${user.id}-${user.role}`} user={user} roles={roles} />
                    ))}
                </ul>
            </Panel>
        </>
    );
}

Users.layout = layout;
