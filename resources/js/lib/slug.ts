/**
 * The address the server makes from a title or name when none is typed (src/news/slug.rs `from_text`): lowercase
 * letters and digits joined by hyphens, cut at a word four short of `max` so a numbered copy (`-2`) still fits.
 */
export function slugify(text: string, max: number): string {
    const slug = text
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const limit = max - 4;
    if (slug.length <= limit) return slug;
    const cut = slug.slice(0, limit);
    const word = cut.lastIndexOf('-');
    return word > 0 ? cut.slice(0, word) : cut;
}
