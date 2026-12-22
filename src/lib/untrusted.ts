import { resolveHref } from "./content-utils";

/**
 * Helpers for config values that originate from scraped third-party sites.
 * Everything arrives as `unknown`: validate the type before use and never
 * pass an unchecked value into an href/src attribute.
 */

export interface SafeLink {
    href: string;
    /**
     * internal: same-site path or fragment (router friendly)
     * https: absolute https URL
     * other: http, mailto or tel
     */
    kind: "internal" | "https" | "other";
}

// C0/C1 controls (tab, CR, LF, NUL, ...) are stripped by URL parsers, which lets "java\tscript:" style values slip past prefix checks
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/** Trimmed non-empty string (finite numbers are stringified), otherwise undefined. */
export function cleanText(value: unknown): string | undefined {
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value !== "string") return undefined;
    const text = value.trim();
    return text || undefined;
}

/**
 * Normalises an authored link and refuses anything that is not a relative
 * path, fragment, http(s), mailto or tel URL. Absolute URLs carrying
 * credentials (`https://good.example@evil.example`) are refused as well.
 */
export function safeLink(raw: unknown): SafeLink | undefined {
    const resolved = resolveHref(raw);
    if (!resolved || CONTROL_CHARACTERS.test(resolved)) return undefined;
    // Browsers read "//host" and "/\host" as another origin, not a same-site path
    if (resolved.startsWith("/\\")) return undefined;
    const value = resolved.startsWith("//") ? `https:${resolved}` : resolved;
    if (value.startsWith("/") || value.startsWith("#")) return { href: value, kind: "internal" };
    if (/^(mailto|tel):/i.test(value)) return { href: value, kind: "other" };
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return undefined;
    }
    if (url.username || url.password || !url.hostname) return undefined;
    return { href: value, kind: url.protocol === "https:" ? "https" : "other" };
}

/** Image source gate: http(s) or a root-relative path. No data:, blob:, javascript: or backslash tricks. */
export function safeSrc(raw: unknown): string | undefined {
    if (typeof raw !== "string") return undefined;
    const value = raw.trim();
    if (!value || CONTROL_CHARACTERS.test(value) || value.startsWith("/\\")) return undefined;
    if (value.startsWith("//")) return `https:${value}`;
    if (value.startsWith("/") || /^https?:\/\//i.test(value)) return value;
    return undefined;
}

/** Anchor attributes for a safe link; absolute https links open in a new tab without access to the opener. */
export function anchorProps({ href, kind }: SafeLink): { href: string; target?: "_blank"; rel?: string } {
    return kind === "https" ? { href, target: "_blank", rel: "noopener noreferrer" } : { href };
}

/** `{ label, href }` pair as used by blueprint links; undefined unless both halves are usable. */
export function labelledLink(value: unknown): { label: string; link: SafeLink } | undefined {
    if (!isRecord(value)) return undefined;
    const label = typeof value.label === "string" ? cleanText(value.label) : undefined;
    const link = safeLink(value.href);
    return label && link ? { label, link } : undefined;
}
