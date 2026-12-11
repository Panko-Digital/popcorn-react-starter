/**
 * Content rendering utilities shared between components.
 */

/**
 * Returns true when the given HTML string contains at least one `<iframe` tag.
 *
 * Used by ContentBlock to decide whether to apply a responsive embed wrapper
 * around HTML elements (YouTube / Vimeo / Genially / etc.).
 */
export function containsIframe(html: string): boolean {
    return /<iframe\b/i.test(html);
}

/**
 * Detects whether a URL points to a video file by its extension.
 *
 * Used as a secondary hint when element.type is not 'video' but the mediaUrl
 * looks like a hosted video (e.g. legacy data, or type='html' with a direct
 * video src).
 */
export function isVideoUrl(url: string): boolean {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

/**
 * Turns an authored link into an href the site can follow, or undefined when
 * it is unusable. Accepts paths, anchors and external URLs as-is, and repairs
 * the common authored shapes that are not hrefs: bare page slugs ("contact",
 * "our-work#gallery") and scheme-less hosts ("www.example.com").
 */
export function resolveHref(raw: unknown): string | undefined {
    if (typeof raw !== "string") return undefined;
    const value = raw.trim();
    if (!value) return undefined;
    if (/^(https?:\/\/|\/|#|mailto:|tel:)/i.test(value)) return value;
    if (/^www\.[^\s/]+\.[a-z]{2,}/i.test(value)) return `https://${value}`;
    if (/^[a-z0-9][a-z0-9_-]*(\/[a-z0-9_-]+)*\/?(#[\w-]+)?$/i.test(value)) return `/${value}`;
    return undefined;
}
