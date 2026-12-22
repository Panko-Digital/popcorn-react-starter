/**
 * Allowlist-based resolver for `embed` elements. The URL comes from a scraped
 * third-party site, so it is re-validated here at render time: https only, no
 * credentials, no custom port, and the host must be (a subdomain of) a known
 * embeddable provider. The returned `src` is the parsed URL's `href`, so the
 * browser loads exactly what was validated.
 */

export type EmbedAspect = "16:9" | "4:3" | "1:1" | "tall";

export interface EmbedHints {
    /** Informational only: the provider is always derived from the validated host. */
    provider?: string;
    aspect?: string;
}

export interface ResolvedEmbed {
    src: string;
    provider: string;
    aspect: EmbedAspect;
}

interface EmbedRule {
    provider: string;
    /** The hostname must equal one of these or be a subdomain of it. */
    hosts: string[];
    /** When set, the path must be this prefix on a segment boundary. */
    path?: string;
    aspect: EmbedAspect;
}

const RULES: EmbedRule[] = [
    { provider: "youtube", hosts: ["youtube.com", "youtube-nocookie.com"], path: "/embed", aspect: "16:9" },
    { provider: "vimeo", hosts: ["player.vimeo.com"], path: "/video", aspect: "16:9" },
    { provider: "google-maps", hosts: ["www.google.com"], path: "/maps/embed", aspect: "4:3" },
    { provider: "google-maps", hosts: ["maps.google.com"], aspect: "4:3" },
    { provider: "google-forms", hosts: ["docs.google.com"], path: "/forms", aspect: "tall" },
    { provider: "calendly", hosts: ["calendly.com"], aspect: "tall" },
    { provider: "typeform", hosts: ["typeform.com"], aspect: "tall" },
    { provider: "tally", hosts: ["tally.so"], aspect: "tall" },
    { provider: "jotform", hosts: ["jotform.com"], aspect: "tall" },
    { provider: "spotify", hosts: ["open.spotify.com"], path: "/embed", aspect: "16:9" },
    { provider: "soundcloud", hosts: ["w.soundcloud.com"], path: "/player", aspect: "16:9" },
    { provider: "loom", hosts: ["loom.com"], path: "/embed", aspect: "16:9" },
    { provider: "wistia", hosts: ["wistia.com", "wistia.net"], path: "/embed", aspect: "16:9" },
    { provider: "opentable", hosts: ["opentable.com", "opentable.com.au", "opentable.co.uk", "opentable.ca"], aspect: "tall" },
    { provider: "airtable", hosts: ["airtable.com"], path: "/embed", aspect: "tall" },
    { provider: "genially", hosts: ["genially.com", "genial.ly"], aspect: "16:9" },
];

const ASPECTS: readonly string[] = ["16:9", "4:3", "1:1", "tall"];
const MAX_URL_LENGTH = 4096;
const VIDEO_ID = /^[\w-]{6,32}$/;

const isHostOrSubdomain = (hostname: string, domain: string) =>
    hostname === domain || hostname.endsWith(`.${domain}`);

const isUnderPath = (pathname: string, base: string) =>
    pathname === base || pathname.startsWith(`${base}/`);

function parseHttpsUrl(value: unknown): URL | null {
    if (typeof value !== "string") return null;
    const text = value.trim();
    if (!text || text.length > MAX_URL_LENGTH) return null;
    let url: URL;
    try {
        url = new URL(text);
    } catch {
        return null;
    }
    // `port` is empty for the default port, so an explicit :443 is fine
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return url;
}

/** Plain watch/share URLs are not embeddable; map them to their embed form. */
function toEmbedUrl(url: URL): URL | null {
    const { hostname, pathname, searchParams } = url;
    const segments = pathname.split("/").filter(Boolean);

    if (hostname === "youtu.be" || isHostOrSubdomain(hostname, "youtube.com")) {
        let id: string | null | undefined;
        if (hostname === "youtu.be") id = segments[0];
        else if (segments[0] === "watch") id = searchParams.get("v");
        else if (segments[0] === "shorts" || segments[0] === "live") id = segments[1];
        return id && VIDEO_ID.test(id) ? new URL(`https://www.youtube.com/embed/${id}`) : null;
    }

    if (hostname === "vimeo.com" || hostname === "www.vimeo.com") {
        const match = /^\/(\d{4,})(?:\/([0-9a-f]{6,}))?\/?$/i.exec(pathname);
        if (!match) return null;
        const embed = new URL(`https://player.vimeo.com/video/${match[1]}`);
        if (match[2]) embed.searchParams.set("h", match[2]);
        return embed;
    }

    return null;
}

export function resolveEmbed(url: unknown, hints?: EmbedHints): ResolvedEmbed | null {
    const parsed = parseHttpsUrl(url);
    if (!parsed) return null;
    const candidate = toEmbedUrl(parsed) ?? parsed;
    const rule = RULES.find(({ hosts, path }) =>
        hosts.some((host) => isHostOrSubdomain(candidate.hostname, host))
        && (!path || isUnderPath(candidate.pathname, path)));
    if (!rule) return null;
    const hinted = typeof hints?.aspect === "string" ? hints.aspect.trim() : "";
    return {
        src: candidate.href,
        provider: rule.provider,
        aspect: ASPECTS.includes(hinted) ? (hinted as EmbedAspect) : rule.aspect,
    };
}
