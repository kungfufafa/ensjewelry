import { useHttp } from '@inertiajs/react';
import { Image as ImageNode } from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { type Editor, EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { type ComponentType, type ReactNode, type SVGProps, useEffect, useId, useRef, useState } from 'react';

import {
    IconBold,
    IconDivider,
    IconImage,
    IconItalic,
    IconLink,
    IconList,
    IconListOrdered,
    IconQuote,
    IconRedo,
    IconStrike,
    IconUnderline,
    IconUndo,
} from '@/components/analytics/icons';
import { buttonClass, inputClass, primaryButtonClass } from '@/components/analytics/ui';
import type { BodyImage } from '@/types/articles';

interface Props {
    id: string;
    value: string;
    onChange: (html: string) => void;
    labelledBy: string;
    describedBy?: string;
    invalid?: boolean;
}

const NOTICE_MS = 8000;

/**
 * A photo pasted or dropped from another site or a document would load from there on the article page, and vanish
 * when that site moves it. Only this site's own photos stay; the photo button stores the others here.
 */
function withoutOutsidePhotos(html: string): { html: string; dropped: boolean } {
    if (!/<img\b/i.test(html)) return { html, dropped: false };
    const doc = new DOMParser().parseFromString(html, 'text/html');
    let dropped = false;
    doc.querySelectorAll('img').forEach((img) => {
        const src = img.getAttribute('src') ?? '';
        const own = (src.startsWith('/') && !src.startsWith('//')) || src.startsWith(`${location.origin}/`);
        if (!own) {
            img.remove();
            dropped = true;
        }
    });

    return { html: doc.body.innerHTML, dropped };
}

export function RichTextEditor({ id, value, onChange, labelledBy, describedBy, invalid }: Props) {
    const [notice, setNotice] = useState<string | null>(null);
    const noticeTimer = useRef<number>(undefined);
    useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
    const editor = useEditor({
        // Rendered on the server too: the editor mounts in the browser only.
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3] },
                code: false,
                codeBlock: false,
                link: {
                    openOnClick: false,
                    autolink: true,
                    defaultProtocol: 'https',
                    HTMLAttributes: { target: null, rel: null },
                },
            }),
            ImageNode,
            Placeholder.configure({ placeholder: 'Tulis isi berita di sini…' }),
        ],
        content: value,
        onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
    });

    useEffect(() => {
        editor?.setOptions({
            editorProps: {
                attributes: {
                    id,
                    role: 'textbox',
                    'aria-multiline': 'true',
                    'aria-labelledby': labelledBy,
                    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
                    ...(invalid ? { 'aria-invalid': 'true' } : {}),
                    class: 'article-prose min-h-80 px-4 py-3 outline-none',
                },
                transformPastedHTML: (html) => {
                    const pasted = withoutOutsidePhotos(html);
                    if (pasted.dropped) {
                        setNotice('Foto dari situs lain tidak ikut ditempel. Sisipkan fotonya dengan tombol foto.');
                        window.clearTimeout(noticeTimer.current);
                        noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
                    }
                    return pasted.html;
                },
            },
        });
    }, [editor, id, labelledBy, describedBy, invalid]);

    return (
        <div
            className={`article-editor overflow-clip rounded-lg border bg-white transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-ink/40 focus-within:ring-3 focus-within:ring-ink/8 ${
                invalid ? 'border-red-500' : 'border-ink/12 hover:border-ink/20'
            }`}
        >
            {editor ? (
                <>
                    <Toolbar editor={editor} />
                    <EditorContent editor={editor} />
                    {notice && (
                        <p
                            role="status"
                            className="border-t border-ink/8 bg-neutral-50 px-3 py-2 text-xs text-neutral-600"
                        >
                            {notice}
                        </p>
                    )}
                </>
            ) : (
                <div aria-hidden="true" className="min-h-80 animate-pulse bg-neutral-50" />
            )}
        </div>
    );
}

function Toolbar({ editor }: { editor: Editor }) {
    const state = useEditorState({
        editor,
        selector: ({ editor }) => ({
            bold: editor.isActive('bold'),
            italic: editor.isActive('italic'),
            underline: editor.isActive('underline'),
            strike: editor.isActive('strike'),
            h2: editor.isActive('heading', { level: 2 }),
            h3: editor.isActive('heading', { level: 3 }),
            bulletList: editor.isActive('bulletList'),
            orderedList: editor.isActive('orderedList'),
            blockquote: editor.isActive('blockquote'),
            link: editor.isActive('link'),
            linkHref: (editor.getAttributes('link').href as string | undefined) ?? '',
            image: editor.isActive('image'),
            imageAlt: (editor.getAttributes('image').alt as string | null) ?? '',
            canUndo: editor.can().undo(),
            canRedo: editor.can().redo(),
        }),
    });
    const [linking, setLinking] = useState(false);
    const chain = () => editor.chain().focus();

    return (
        <div className="sticky top-14 z-10 border-b border-ink/8 bg-white">
            <div role="toolbar" aria-label="Format teks" className="flex flex-wrap items-center gap-0.5 p-1.5">
                <Tool label="Tebal" icon={IconBold} active={state.bold} onClick={() => chain().toggleBold().run()} />
                <Tool
                    label="Miring"
                    icon={IconItalic}
                    active={state.italic}
                    onClick={() => chain().toggleItalic().run()}
                />
                <Tool
                    label="Garis bawah"
                    icon={IconUnderline}
                    active={state.underline}
                    onClick={() => chain().toggleUnderline().run()}
                />
                <Tool
                    label="Coret"
                    icon={IconStrike}
                    active={state.strike}
                    onClick={() => chain().toggleStrike().run()}
                />
                <Separator />
                <Tool label="Subjudul" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
                    H2
                </Tool>
                <Tool
                    label="Subjudul kecil"
                    active={state.h3}
                    onClick={() => chain().toggleHeading({ level: 3 }).run()}
                >
                    H3
                </Tool>
                <Separator />
                <Tool
                    label="Daftar berpoin"
                    icon={IconList}
                    active={state.bulletList}
                    onClick={() => chain().toggleBulletList().run()}
                />
                <Tool
                    label="Daftar bernomor"
                    icon={IconListOrdered}
                    active={state.orderedList}
                    onClick={() => chain().toggleOrderedList().run()}
                />
                <Tool
                    label="Kutipan"
                    icon={IconQuote}
                    active={state.blockquote}
                    onClick={() => chain().toggleBlockquote().run()}
                />
                <Tool label="Garis pemisah" icon={IconDivider} onClick={() => chain().setHorizontalRule().run()} />
                <Separator />
                <Tool
                    label="Tautan"
                    icon={IconLink}
                    active={state.link || linking}
                    onClick={() => setLinking((was) => !was)}
                />
                <ImageUpload editor={editor} />
                <Separator />
                <Tool label="Urungkan" icon={IconUndo} disabled={!state.canUndo} onClick={() => chain().undo().run()} />
                <Tool label="Ulangi" icon={IconRedo} disabled={!state.canRedo} onClick={() => chain().redo().run()} />
            </div>
            {linking && <LinkBar editor={editor} currentHref={state.linkHref} onClose={() => setLinking(false)} />}
            {state.image && !linking && <AltBar editor={editor} alt={state.imageAlt} />}
        </div>
    );
}

function Tool({
    label,
    icon: Icon,
    active,
    disabled,
    onClick,
    children,
}: {
    label: string;
    icon?: ComponentType<SVGProps<SVGSVGElement>>;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children?: ReactNode;
}) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active === undefined ? undefined : active}
            disabled={disabled}
            onClick={onClick}
            className={`inline-flex size-8 items-center justify-center rounded-md text-xs font-semibold transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:text-neutral-300 ${
                active ? 'bg-ink text-white' : 'text-neutral-600 hover:bg-neutral-100 hover:text-ink'
            }`}
        >
            {Icon ? <Icon /> : children}
        </button>
    );
}

function Separator() {
    return <span aria-hidden="true" className="mx-1 h-5 w-px bg-ink/10" />;
}

function LinkBar({ editor, currentHref, onClose }: { editor: Editor; currentHref: string; onClose: () => void }) {
    const id = useId();
    const [href, setHref] = useState<string>(currentHref);
    useEffect(() => {
        setHref(currentHref);
    }, [currentHref]);
    const close = () => {
        onClose();
        editor.commands.focus();
    };
    const apply = () => {
        const url = href.trim();
        const chain = editor.chain().focus().extendMarkRange('link');
        if (url === '') {
            chain.unsetLink().run();
        } else {
            const safeUrl = /^(\/(?!\/)|https?:|mailto:|tel:)/i.test(url)
                ? url
                : url.startsWith('//')
                  ? `https:${url}`
                  : `https://${url}`;
            chain.setLink({ href: safeUrl }).run();
        }
        onClose();
    };

    return (
        <div className="flex flex-wrap items-center gap-2 border-t border-ink/8 bg-neutral-50 px-3 py-2">
            <label htmlFor={`${id}-href`} className="text-xs font-medium text-neutral-600">
                Alamat tautan
            </label>
            <input
                id={`${id}-href`}
                type="url"
                inputMode="url"
                value={href}
                placeholder="https://…"
                // The bar opens on demand, so the field it exists for takes focus.
                // oxlint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                onChange={(event) => setHref(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        apply();
                    } else if (event.key === 'Escape') {
                        event.preventDefault();
                        close();
                    }
                }}
                className={`${inputClass} h-8 max-w-sm flex-1`}
            />
            <button type="button" className={`${primaryButtonClass} h-8`} onClick={apply}>
                Pasang
            </button>
            {editor.isActive('link') && (
                <button
                    type="button"
                    className={`${buttonClass} h-8`}
                    onClick={() => {
                        editor.chain().focus().extendMarkRange('link').unsetLink().run();
                        onClose();
                    }}
                >
                    Lepas tautan
                </button>
            )}
            <button type="button" className={`${buttonClass} h-8`} onClick={close}>
                Batal
            </button>
        </div>
    );
}

function AltBar({ editor, alt }: { editor: Editor; alt: string }) {
    const id = useId();

    return (
        <div className="flex flex-wrap items-center gap-2 border-t border-ink/8 bg-neutral-50 px-3 py-2">
            <label htmlFor={`${id}-alt`} className="text-xs font-medium text-neutral-600">
                Keterangan foto
            </label>
            <input
                id={`${id}-alt`}
                value={alt}
                maxLength={200}
                placeholder="Mis. Cincin berlian solitaire di etalase store CSB Mall"
                onChange={(event) => editor.commands.updateAttributes('image', { alt: event.target.value })}
                // Enter here would otherwise submit the article form around the editor, and publish it.
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === 'Escape') {
                        event.preventDefault();
                        editor.commands.focus();
                    }
                }}
                aria-describedby={`${id}-alt-help`}
                className={`${inputClass} h-8 max-w-md flex-1`}
            />
            <p id={`${id}-alt-help`} className="w-full text-xs text-neutral-500">
                Dibacakan untuk pembaca layar dan dibaca Google. Jelaskan isi fotonya.
            </p>
        </div>
    );
}

function ImageUpload({ editor }: { editor: Editor }) {
    const input = useRef<HTMLInputElement>(null);
    const upload = useHttp<{ image: File | null }, BodyImage>({ image: null });
    const [problem, setProblem] = useState<string | null>(null);

    const send = async (file: File) => {
        setProblem(null);
        upload.transform(() => ({ image: file }));
        try {
            const image = await upload.post('/articles/images', {
                onError: (errors) => setProblem(errors.image ?? 'Foto tidak bisa diunggah.'),
            });
            if (!image) return;
            insertImage(editor, image);
        } catch {
            setProblem('Foto gagal diunggah. Periksa koneksi lalu coba lagi.');
        }
    };

    return (
        <>
            <Tool
                label={upload.processing ? 'Mengunggah foto…' : 'Sisipkan foto'}
                icon={IconImage}
                disabled={upload.processing}
                onClick={() => input.current?.click()}
            />
            <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void send(file);
                }}
            />
            <span role="status" className="px-2 text-xs text-neutral-500 empty:hidden">
                {upload.processing ? 'Mengunggah foto…' : ''}
            </span>
            {problem && (
                <span role="alert" className="px-2 text-xs text-red-700">
                    {problem}
                </span>
            )}
        </>
    );
}

/**
 * Puts the photo on its own line after the paragraph, list or quote the cursor is in, so it never splits a
 * sentence or lands inside a list; an empty paragraph is replaced by it.
 */
function insertImage(editor: Editor, image: BodyImage) {
    const attrs = { src: image.url, alt: '', width: image.width, height: image.height };
    const { $from, empty } = editor.state.selection;
    if (empty && $from.depth === 1 && $from.parent.content.size === 0) {
        editor.chain().focus().setImage(attrs).run();
    } else {
        const after = $from.depth >= 1 ? $from.after(1) : editor.state.selection.to;
        editor.chain().focus().insertContentAt(after, { type: 'image', attrs }).run();
    }
    selectImage(editor, image.url);
}

/** Selects the image just inserted so its caption bar opens straight away. */
function selectImage(editor: Editor, src: string) {
    editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'image' && node.attrs.src === src) {
            editor.commands.setNodeSelection(pos);
            return false;
        }
        return true;
    });
}
