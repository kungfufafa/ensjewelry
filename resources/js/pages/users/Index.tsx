import { Link, router, useForm } from '@inertiajs/react';
import { type ReactNode, type SyntheticEvent, useId, useState } from 'react';

import { ActionMenu, type MenuAction } from '@/components/analytics/ActionMenu';
import { layout } from '@/components/analytics/AnalyticsLayout';
import { Modal, ModalBody, ModalFooter } from '@/components/analytics/Modal';
import {
    IconClose,
    IconKey,
    IconPencil,
    IconPlus,
    IconSearch,
    IconTrash,
    IconUsers,
} from '@/components/analytics/icons';
import {
    Badge,
    PageHeader,
    Panel,
    buttonClass,
    dangerButtonClass,
    inputClass,
    primaryButtonClass,
} from '@/components/analytics/ui';
import { formatDate } from '@/lib/analytics-format';
import type { PermissionName, Role, RoleOption, UserRow, UsersProps } from '@/types/analytics';

const PERMISSION_LABELS: Record<PermissionName, string> = {
    'analytics.view': 'lihat laporan',
    'analytics.export': 'ekspor',
    'users.manage': 'kelola pengguna',
    'news.manage': 'kelola berita',
    'seasons.manage': 'atur tema musiman',
};

/** Same limits as the server's NewUser and PasswordReset (src/http/handlers/users.rs, user_passwords.rs). */
const PASSWORD = { min: 12, max: 72 };
const PASSWORD_HELP = `${PASSWORD.min}–${PASSWORD.max} karakter. Sampaikan kata sandi ini secara langsung kepada pengguna.`;

type Dialog = { kind: 'create' } | { kind: 'role' | 'password' | 'delete'; user: UserRow } | null;

function accessText(role: RoleOption | undefined): string {
    if (!role || role.permissions.length === 0) return 'Tanpa akses dasbor';
    const text = role.permissions.map((permission) => PERMISSION_LABELS[permission]).join(', ');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function initials(name: string): string {
    return name
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
}

function describedBy(...ids: (string | false | undefined)[]): string | undefined {
    return ids.filter(Boolean).join(' ') || undefined;
}

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} role="alert" className="text-xs text-red-700">
            {message}
        </p>
    );
}

function Field({
    id,
    label,
    error,
    help,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    help?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium text-ink">
                {label}
            </label>
            {children}
            {help && (
                <p id={`${id}-help`} className="text-xs text-neutral-500">
                    {help}
                </p>
            )}
            <FieldError id={`${id}-error`} message={error} />
        </div>
    );
}

/** A password the admin sets for someone else, so it can be shown to read it back before passing it on. */
function PasswordInput({
    id,
    value,
    onChange,
    error,
    autoFocus = false,
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    autoFocus?: boolean;
}) {
    const [shown, setShown] = useState(false);
    return (
        <div className="relative">
            <input
                id={id}
                type={shown ? 'text' : 'password'}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                required
                minLength={PASSWORD.min}
                maxLength={PASSWORD.max}
                autoComplete="new-password"
                spellCheck={false}
                data-autofocus={autoFocus || undefined}
                className={`${inputClass} pr-28`}
                aria-invalid={!!error}
                aria-describedby={describedBy(`${id}-help`, error && `${id}-error`)}
            />
            <button
                type="button"
                onClick={() => setShown((value) => !value)}
                aria-pressed={shown}
                aria-controls={id}
                className="absolute inset-y-1 right-1 rounded-md px-2.5 text-xs font-medium text-neutral-600 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
            >
                {shown ? 'Sembunyikan' : 'Tampilkan'}
            </button>
        </div>
    );
}

function RoleChoices({
    id,
    roles,
    value,
    onChange,
    error,
}: {
    id: string;
    roles: RoleOption[];
    value: Role;
    onChange: (role: Role) => void;
    error?: string;
}) {
    return (
        <fieldset className="flex flex-col gap-2" aria-describedby={describedBy(error && `${id}-error`)}>
            <legend className="mb-1.5 text-sm font-medium text-ink">Peran</legend>
            {roles.map((role) => {
                const checked = role.value === value;
                return (
                    <label
                        key={role.value}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-[background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] has-focus-visible:ring-3 has-focus-visible:ring-ink/8 ${
                            checked ? 'border-ink/40 bg-neutral-50' : 'border-ink/12 hover:border-ink/20'
                        }`}
                    >
                        <input
                            type="radio"
                            name={id}
                            value={role.value}
                            checked={checked}
                            onChange={() => onChange(role.value)}
                            // A modal starts on its first field: the name when adding, the current role when changing it.
                            data-autofocus={checked || undefined}
                            className="mt-0.5 accent-ink"
                        />
                        <span className="flex flex-col">
                            <span className="text-sm font-medium text-ink">{role.label}</span>
                            <span className="text-xs text-neutral-500">{accessText(role)}</span>
                        </span>
                    </label>
                );
            })}
            <FieldError id={`${id}-error`} message={error} />
        </fieldset>
    );
}

function CreateUser({ roles, onDone }: { roles: RoleOption[]; onDone: () => void }) {
    const id = useId();
    const form = useForm({ name: '', email: '', role: 'viewer' as Role, password: '' });
    const { data, errors, processing } = form;

    const submit = (event: SyntheticEvent) => {
        event.preventDefault();
        form.post('/users', { preserveScroll: true, preserveState: true, onSuccess: onDone });
    };

    return (
        <form onSubmit={submit} className="flex min-h-0 flex-col" noValidate>
            <ModalBody>
                <div className="flex flex-col gap-5">
                    <Field id={`${id}-name`} label="Nama" error={errors.name}>
                        <input
                            id={`${id}-name`}
                            value={data.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                            data-autofocus
                            required
                            maxLength={255}
                            autoComplete="off"
                            className={inputClass}
                            aria-invalid={!!errors.name}
                            aria-describedby={describedBy(errors.name && `${id}-name-error`)}
                        />
                    </Field>
                    <Field id={`${id}-email`} label="Email" error={errors.email}>
                        <input
                            id={`${id}-email`}
                            type="email"
                            value={data.email}
                            onChange={(event) => form.setData('email', event.target.value)}
                            required
                            maxLength={255}
                            autoComplete="off"
                            placeholder="nama@enscollections.com"
                            className={inputClass}
                            aria-invalid={!!errors.email}
                            aria-describedby={describedBy(errors.email && `${id}-email-error`)}
                        />
                    </Field>
                    <Field id={`${id}-password`} label="Kata sandi awal" error={errors.password} help={PASSWORD_HELP}>
                        <PasswordInput
                            id={`${id}-password`}
                            value={data.password}
                            onChange={(value) => form.setData('password', value)}
                            error={errors.password}
                        />
                    </Field>
                    <RoleChoices
                        id={`${id}-role`}
                        roles={roles}
                        value={data.role}
                        onChange={(role) => form.setData('role', role)}
                        error={errors.role}
                    />
                </div>
            </ModalBody>
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone}>
                    Batal
                </button>
                <button type="submit" className={primaryButtonClass} disabled={processing}>
                    {processing ? 'Menyimpan…' : 'Tambah pengguna'}
                </button>
            </ModalFooter>
        </form>
    );
}

function ChangeRole({ user, roles, onDone }: { user: UserRow; roles: RoleOption[]; onDone: () => void }) {
    const id = useId();
    const form = useForm({ role: user.role });

    const submit = (event: SyntheticEvent) => {
        event.preventDefault();
        form.patch(`/users/${user.id}`, { preserveScroll: true, preserveState: true, onSuccess: onDone });
    };

    return (
        <form onSubmit={submit} className="flex min-h-0 flex-col">
            <ModalBody>
                <RoleChoices
                    id={`${id}-role`}
                    roles={roles}
                    value={form.data.role}
                    onChange={(role) => form.setData('role', role)}
                    error={form.errors.role}
                />
            </ModalBody>
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone}>
                    Batal
                </button>
                <button type="submit" className={primaryButtonClass} disabled={form.processing || !form.isDirty}>
                    {form.processing ? 'Menyimpan…' : 'Simpan peran'}
                </button>
            </ModalFooter>
        </form>
    );
}

function ResetPassword({ user, onDone }: { user: UserRow; onDone: () => void }) {
    const id = useId();
    const form = useForm({ password: '' });

    const submit = (event: SyntheticEvent) => {
        event.preventDefault();
        form.put(`/users/${user.id}/password`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: onDone,
            onError: () => form.reset('password'),
        });
    };

    return (
        <form onSubmit={submit} className="flex min-h-0 flex-col" noValidate>
            <ModalBody>
                <Field id={`${id}-password`} label="Kata sandi baru" error={form.errors.password} help={PASSWORD_HELP}>
                    <PasswordInput
                        id={`${id}-password`}
                        value={form.data.password}
                        onChange={(value) => form.setData('password', value)}
                        error={form.errors.password}
                        autoFocus
                    />
                </Field>
            </ModalBody>
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone}>
                    Batal
                </button>
                <button type="submit" className={primaryButtonClass} disabled={form.processing}>
                    {form.processing ? 'Menyimpan…' : 'Simpan kata sandi'}
                </button>
            </ModalFooter>
        </form>
    );
}

function DeleteUser({ user, onDone }: { user: UserRow; onDone: () => void }) {
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const destroy = () =>
        router.delete(`/users/${user.id}`, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: onDone,
            onError: (errors) =>
                setError(errors.user ?? 'Pengguna ini tidak bisa dihapus. Muat ulang halaman lalu coba lagi.'),
        });

    return (
        <>
            {error && (
                <ModalBody>
                    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                        {error}
                    </p>
                </ModalBody>
            )}
            <ModalFooter>
                <button type="button" className={buttonClass} onClick={onDone} data-autofocus>
                    Batal
                </button>
                <button type="button" className={dangerButtonClass} disabled={processing} onClick={destroy}>
                    {processing ? 'Menghapus…' : 'Hapus'}
                </button>
            </ModalFooter>
        </>
    );
}

function UserItem({
    user,
    role,
    onOpen,
}: {
    user: UserRow;
    role: RoleOption | undefined;
    onOpen: (kind: 'role' | 'password' | 'delete') => void;
}) {
    // The server refuses to demote or delete the signed-in admin; their own name and password live on the account page.
    const actions: MenuAction[] = user.isSelf
        ? [{ label: 'Ubah nama atau kata sandi', icon: IconPencil, href: '/account' }]
        : [
              { label: 'Ubah peran', icon: IconPencil, onSelect: () => onOpen('role') },
              { label: 'Atur ulang kata sandi', icon: IconKey, onSelect: () => onOpen('password') },
              { label: 'Hapus', icon: IconTrash, tone: 'danger', onSelect: () => onOpen('delete') },
          ];
    const nameClass =
        'truncate rounded text-left font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

    return (
        <tr className="[&>td]:border-b [&>td]:border-neutral-100 [&>td]:py-3 [&>td]:transition-colors [&>td]:duration-100 [&:last-child>td]:border-b-0 hover:[&>td]:bg-neutral-50/80">
            <td className="w-full max-w-0 pr-3 pl-4 sm:pl-5">
                <div className="flex items-center gap-3">
                    <span
                        aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-medium text-ink ring-1 ring-ink/8"
                    >
                        {initials(user.name)}
                    </span>
                    <div className="min-w-0">
                        <p className="flex min-w-0 items-center gap-2">
                            {user.isSelf ? (
                                <Link href="/account" className={nameClass}>
                                    {user.name}
                                </Link>
                            ) : (
                                <button type="button" onClick={() => onOpen('role')} className={nameClass}>
                                    {user.name}
                                    <span className="sr-only"> (ubah peran)</span>
                                </button>
                            )}
                            {user.isSelf && <Badge>Anda</Badge>}
                        </p>
                        <p className="truncate text-xs text-neutral-500">
                            {user.email}
                            <span className="sm:hidden"> · {user.roleLabel}</span>
                        </p>
                    </div>
                </div>
            </td>
            <td className="hidden min-w-48 px-3 sm:table-cell">
                <p className="text-ink">{user.roleLabel}</p>
                <p className="text-xs text-neutral-500">{accessText(role)}</p>
            </td>
            <td className="hidden px-3 text-xs whitespace-nowrap text-neutral-500 tabular-nums lg:table-cell">
                {formatDate(user.createdAt.slice(0, 10))}
            </td>
            <td className="pr-3 pl-1 text-right sm:pr-4">
                <ActionMenu label={`Aksi untuk ${user.name}`} actions={actions} />
            </td>
        </tr>
    );
}

export default function Users({ users, roles }: UsersProps) {
    const id = useId();
    const [query, setQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState<Role | null>(null);
    const [dialog, setDialog] = useState<Dialog>(null);
    const close = () => setDialog(null);

    const roleOf = new Map(roles.map((role) => [role.value, role]));
    const tabs = [
        { value: null, label: 'Semua', count: users.length },
        ...roles.map((role) => ({
            value: role.value,
            label: role.label,
            count: users.filter((user) => user.role === role.value).length,
        })),
    ];
    const term = query.trim().toLowerCase();
    const visible = users.filter(
        (user) =>
            (!roleFilter || user.role === roleFilter) &&
            (!term || user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term)),
    );
    const filtered = Boolean(term || roleFilter);
    const target = dialog && dialog.kind !== 'create' ? dialog.user : null;

    return (
        <>
            <PageHeader
                title="Pengguna"
                description="Siapa saja yang bisa membuka dasbor, dan apa perannya"
                actions={
                    <button type="button" className={primaryButtonClass} onClick={() => setDialog({ kind: 'create' })}>
                        <IconPlus />
                        Tambah pengguna
                    </button>
                }
            />

            <Panel bodyClassName="p-0">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 sm:px-5">
                    <nav
                        aria-label="Saring menurut peran"
                        className="inline-flex flex-wrap gap-0.5 rounded-xl bg-well p-1 ring-1 ring-ink/[0.05] ring-inset"
                    >
                        {tabs.map((tab) => {
                            const current = tab.value === roleFilter;
                            return (
                                <button
                                    key={tab.value ?? 'all'}
                                    type="button"
                                    aria-current={current ? 'page' : undefined}
                                    onClick={() => setRoleFilter(tab.value)}
                                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ink ${
                                        current
                                            ? 'bg-white font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-ink/[0.06]'
                                            : 'text-ink-secondary hover:text-ink'
                                    }`}
                                >
                                    {tab.label}
                                    <span className="text-xs font-normal text-ink-muted tabular-nums">{tab.count}</span>
                                </button>
                            );
                        })}
                    </nav>

                    <div role="search" className="relative w-full sm:w-64">
                        <label htmlFor={`${id}-search`} className="sr-only">
                            Cari pengguna
                        </label>
                        <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-400" />
                        <input
                            id={`${id}-search`}
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Cari nama atau email"
                            className={`${inputClass} pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden`}
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery('')}
                                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                            >
                                <IconClose className="size-3.5" />
                                <span className="sr-only">Hapus pencarian</span>
                            </button>
                        )}
                    </div>
                </div>

                {visible.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
                        <span className="flex size-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                            <IconSearch className="size-5" />
                        </span>
                        <div>
                            <p className="text-sm font-medium text-ink">Tidak ada pengguna yang cocok</p>
                            <p className="mt-0.5 text-sm text-neutral-500">
                                Coba nama, email, atau peran lain, atau hapus filternya.
                            </p>
                        </div>
                        <button
                            type="button"
                            className={buttonClass}
                            onClick={() => {
                                setQuery('');
                                setRoleFilter(null);
                            }}
                        >
                            Hapus filter
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-0 text-left text-sm">
                            <caption className="sr-only">Pengguna dasbor dan perannya</caption>
                            <thead>
                                <tr className="[&>th]:border-b [&>th]:border-ink/8 [&>th]:bg-canvas/90 [&>th]:py-2.5 [&>th]:text-xs [&>th]:font-medium [&>th]:whitespace-nowrap [&>th]:text-neutral-500">
                                    <th scope="col" className="pr-3 pl-4 sm:pl-5">
                                        Pengguna
                                    </th>
                                    <th scope="col" className="hidden px-3 sm:table-cell">
                                        Peran
                                    </th>
                                    <th scope="col" className="hidden px-3 lg:table-cell">
                                        Ditambahkan
                                    </th>
                                    <th scope="col" className="w-14 pr-3 pl-1 sm:pr-4">
                                        <span className="sr-only">Aksi</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((user) => (
                                    <UserItem
                                        key={user.id}
                                        user={user}
                                        role={roleOf.get(user.role)}
                                        onOpen={(kind) => setDialog({ kind, user })}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <p
                    className="border-t border-neutral-100 px-4 py-3 text-sm text-neutral-500 tabular-nums sm:px-5"
                    aria-live="polite"
                >
                    {filtered ? `${visible.length} dari ${users.length} pengguna` : `${users.length} pengguna`}
                </p>
            </Panel>

            <Modal
                open={dialog?.kind === 'create'}
                onClose={close}
                title="Tambah pengguna"
                description="Pengguna masuk dengan email dan kata sandi ini, lalu bisa menggantinya sendiri di halaman Akun."
                icon={<IconUsers className="size-5" />}
            >
                {dialog?.kind === 'create' && <CreateUser roles={roles} onDone={close} />}
            </Modal>

            <Modal
                open={dialog?.kind === 'role'}
                onClose={close}
                title={target ? `Ubah peran ${target.name}` : ''}
                description={target?.email}
                icon={<IconUsers className="size-5" />}
            >
                {dialog?.kind === 'role' && <ChangeRole user={dialog.user} roles={roles} onDone={close} />}
            </Modal>

            <Modal
                open={dialog?.kind === 'password'}
                onClose={close}
                title={target ? `Atur ulang kata sandi ${target.name}` : ''}
                description={
                    target ? `Kata sandi lama ${target.email} tidak bisa dipakai lagi untuk masuk.` : undefined
                }
                icon={<IconKey className="size-5" />}
                size="sm"
            >
                {dialog?.kind === 'password' && <ResetPassword user={dialog.user} onDone={close} />}
            </Modal>

            <Modal
                open={dialog?.kind === 'delete'}
                onClose={close}
                title={target ? `Hapus ${target.name}?` : ''}
                description={
                    target
                        ? `${target.email} tidak bisa masuk ke dasbor lagi. Berita yang ditulisnya tetap ada, tanpa nama penulis. Tindakan ini tidak dapat dibatalkan.`
                        : undefined
                }
                tone="danger"
                icon={<IconTrash className="size-5" />}
                size="sm"
            >
                {dialog?.kind === 'delete' && <DeleteUser user={dialog.user} onDone={close} />}
            </Modal>
        </>
    );
}

Users.layout = layout;
