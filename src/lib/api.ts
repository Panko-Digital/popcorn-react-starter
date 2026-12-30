/**
 * Popcorn CMS API Client
 *
 * Centralised fetch utilities for loading content from your Popcorn CMS.
 * All functions use the API key from environment variables.
 */

// Runtime config injected by the published-site shell HTML.
// Falls back to Vite env vars so local development still works.
interface SiteConfig {
    apiUrl?: string;
    apiKey?: string;
    siteId?: string;
    preview?: {
        fieldVersions?: Record<string, number>;
        textVersions?: Record<string, number>;
        site: SiteMetadata;
        pages: CMSPage[];
        forms: Record<string, PublicForm>;
        mediaCollections: Record<string, MediaCollection>;
    };
}
const _siteConfig: SiteConfig | undefined = typeof window !== 'undefined' ? window.POPCORN_SITE_CONFIG : undefined;
export const previewSnapshot = _siteConfig?.preview;
const API_URL: string = _siteConfig?.apiUrl ?? import.meta.env.VITE_API_URL;
const API_KEY: string = _siteConfig?.apiKey ?? import.meta.env.VITE_API_KEY;

/**
 * Which site this front-end represents. Published sites receive it from the
 * shell; local development can set VITE_SITE_ID. Without it the API falls back
 * to the tenant's most recently published site.
 */
const SITE_ID: string | undefined = _siteConfig?.siteId ?? import.meta.env.VITE_SITE_ID;

/** Query string scoping a request to this site, or '' when unknown. */
const siteScope = (): string => (SITE_ID ? `?siteId=${encodeURIComponent(SITE_ID)}` : '');

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CMSListItem {
    id: string;
    title: string;
    /** Nullable: the API returns the raw column, which is optional in the CMS. */
    content: string | null;
    caption?: string | null;
    link?: string | null;
    mediaUrl: string | null;
    position: number;
    order?: number;
    /** Imported list items spread their customData alongside these fields. */
    [key: string]: any;
}

export interface CMSElement {
    id: string;
    type: string;
    /**
     * Elements have no `ref` column in the CMS — only content areas do. Kept
     * optional because `extractPageContent` still keys on it for callers that
     * set one via config, but structure-driven rendering should not rely on it.
     */
    ref?: string | null;
    /** Semantic role scoped by type, e.g. page-title, hero-image, primary-cta */
    semanticRole?: string | null;
    /** Visual weight: hero, primary, secondary, tertiary, utility */
    weight?: string | null;
    order: number;
    content: string;
    mediaUrl?: string;
    /** Caption shown beneath image or video elements */
    caption?: string;
    formId?: string | null;
    /** Parsed JSON config stored on the element (e.g. { display, columns, overlayOpacity }) */
    config?: Record<string, any> | null;
    list?: {
        id: string;
        items: CMSListItem[];
    };
    dynamicContentType?: {
        id: string;
        name: string;
        records: any[];
    };
}

export interface CMSBlock {
    id: string;
    ref: string;
    name: string;
    /** Section role: hero, feature, testimonial, cta, gallery, contact, etc. */
    role?: string | null;
    order: number;
    elements: CMSElement[];
}

export interface CMSPage {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    publishedAt: string;
    /** True when this page is a full-screen splash/landing screen */
    isSplash?: boolean;
    /** Page-level config JSON (e.g. { splashMode, enterTo, enterLabel }) */
    config?: Record<string, any> | null;
    blocks: CMSBlock[];
}

export interface ContentField {
    type: string;
    value: string;
    mediaUrl?: string;
    caption?: string;
}

export interface Page {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    publishedAt: string;
}

export interface SiteNavigationItem {
    /** Short label suitable for a nav bar */
    label: string;
    /** Full page title */
    title: string;
    slug: string;
    /** Route path */
    path: string;
}

/**
 * Design tokens and structural configuration for the site.
 * Always complete — the API fills in defaults for anything unset.
 */
export interface SiteBlueprint {
    version?: string;
    colours: {
        primary: string;
        secondary: string;
        background: string;
        text: string;
        muted?: string;
        mutedForeground?: string;
        card?: string;
        border?: string;
        accent?: string;
    };
    theme?: {
        visualStyle?: string;
        density?: "airy" | "balanced" | "compact";
        cornerStyle?: "soft" | "rounded" | "sharp";
        shadowStyle?: "soft" | "layered" | "dramatic" | "none";
        buttonStyle?: "pill" | "rounded" | "sharp";
        galleryLayout?: "grid" | "editorial" | "masonry";
        galleryGap?: "compact" | "comfortable" | "spacious";
        imageAspect?: "square" | "portrait" | "landscape" | "wide" | "natural";
        [key: string]: unknown;
    };
    typography: {
        headingFont: string;
        bodyFont: string;
        baseSize: string;
        headingSize?: string;
        headingLineHeight?: number;
        bodyLineHeight?: number;
    };
    header: {
        style?: string;
        sticky?: boolean;
        hasLogo?: boolean;
        logoUrl?: string;
        backgroundColour?: string;
        textColour?: string;
        blur?: boolean;
        borderBottom?: boolean;
        /** Primary call-to-action button: after the navigation on desktop, full width in the mobile menu. */
        cta?: { label: string; href: string };
    };
    footer: {
        wordmark?: string;
        wordmarkSize?: number;
        columns?: number;
        hasNewsletter?: boolean;
        hasSocialLinks?: boolean;
        socialLinks?: { platform: string; url: string }[];
        /** Titled columns of links, e.g. imported from a site's footer sitemap. */
        linkGroups?: { title?: string; links: { label: string; href: string }[] }[];
        contact?: { address?: string; phone?: string; email?: string; hours?: string[] };
        copyrightText?: string;
        backgroundColour?: string;
        textColour?: string;
    };
    layout: {
        maxWidth: string;
        sectionPadding: string;
        composition?: string;
        containerStyle?: string;
        readingWidth?: string;
    };
    sections?: any[];
    metadata?: {
        title?: string;
        description?: string;
        faviconUrl?: string;
        ogImageUrl?: string;
    };
}

export interface SiteMetadata {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    locale: string;
    locales: string[];
    boilerplateKey: string;
    blueprint: SiteBlueprint;
    /** Slug of the page that renders at the site root */
    homeSlug: string;
    sectionSlugs?: string[];
    splash?: { slug: string; mode: "scroll-through" | "enter-button"; enterTo: string; enterLabel: string };
    headerNavigation?: SiteNavigationItem[];
    footerNavigation?: SiteNavigationItem[];
    navigation: SiteNavigationItem[];
    publishedUrl: string | null;
    publishedAt: string | null;
    paymentsEnabled: boolean;
}

// ─── Fetch functions ─────────────────────────────────────────────────────────

/**
 * Fetch site metadata: design blueprint, navigation, locale.
 *
 * The site id comes from the runtime config injected by the published shell.
 * Without it the API falls back to the tenant's most recently published site,
 * which is the correct behaviour for local development against a single site.
 */
export const fetchSite = async (): Promise<SiteMetadata> => {
    if (previewSnapshot) return previewSnapshot.site;
    const response = await fetch(`${API_URL}/site${siteScope()}`, {
        headers: { 'X-API-Key': API_KEY },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch site: ${response.statusText}`);
    }

    const json = await response.json();
    return json.data || json;
};

/** Fetch all published pages (list view — no block content) */
export const fetchPages = async (): Promise<Page[]> => {
    if (previewSnapshot) return previewSnapshot.pages;
    const response = await fetch(`${API_URL}/pages${siteScope()}`, {
        headers: { 'X-API-Key': API_KEY },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch pages: ${response.statusText}`);
    }

    const json = await response.json();
    return json.data || json;
};

/**
 * Fetch a full page by slug — includes all blocks and elements.
 *
 * The site id is passed when available because page slugs are unique per site,
 * not per tenant: a tenant with several sites can have several pages called
 * `home`, and without scoping the API may return a different site's page.
 */
export const fetchFullPage = async (slug: string): Promise<CMSPage> => {
    if (previewSnapshot) {
        const page = previewSnapshot.pages.find(page => page.slug === slug);
        if (!page) throw new Error(`Preview page "${slug}" was not found`);
        return page;
    }
    const response = await fetch(`${API_URL}/pages/${encodeURIComponent(slug)}${siteScope()}`, {
        headers: { 'X-API-Key': API_KEY },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch page "${slug}": ${response.statusText}`);
    }

    const json = await response.json();
    return json.data || json;
};

export interface MediaCollection {
    galleryBackgroundColour?: string | null;
    name?: string;
    items: Array<{ id: string; publicUrl: string; altText?: string | null; originalFilename: string; contentType: string }>;
}

export interface PublicFormValidationRule {
    type: 'minLength' | 'maxLength' | 'pattern' | 'min' | 'max' | 'custom';
    value: string | number;
    message: string;
}

export interface PublicForm {
    name?: string;
    displayMode?: 'embedded' | 'modal' | 'signup-box';
    fields: Array<{
        id: string;
        type: string;
        label: string;
        required: boolean;
        placeholder?: string;
        options?: string[];
        validation?: PublicFormValidationRule[];
        helpText?: string;
        defaultValue?: string;
        requiredMessage?: string;
        invalidMessage?: string;
    }>;
    settings: {
        labelAlignment?: "left" | "center" | "right";
        submitButtonText?: string;
        successMessage?: string;
        errorMessage?: string;
        redirectUrl?: string;
        triggerLabel?: string;
    };
    honeypotFieldName: string;
}

/** Thrown when a submission is rejected; carries the server's validation message for 400s. */
export class FormSubmissionError extends Error {
    constructor(public status: number, public validationMessage?: string) {
        super(`Failed to submit form: ${status}`);
    }
}

export async function fetchMediaCollection(id: string): Promise<MediaCollection> {
    if (previewSnapshot) {
        const collection = previewSnapshot.mediaCollections[id];
        if (!collection) throw new Error('Preview media collection was not found');
        return collection;
    }
    const response = await fetch(`${API_URL}/media-collections/${encodeURIComponent(id)}`, {
        headers: { 'X-API-Key': API_KEY },
    });
    if (!response.ok) throw new Error(`Failed to load media collection: ${response.status}`);
    const json = await response.json();
    return json.data;
}

export async function fetchPublicForm(id: string): Promise<PublicForm> {
    if (previewSnapshot) {
        const form = previewSnapshot.forms[id];
        if (!form) throw new Error('Preview form was not found');
        return form;
    }
    const response = await fetch(`${API_URL}/forms/${encodeURIComponent(id)}/config`, {
        headers: { 'X-API-Key': API_KEY },
    });
    if (!response.ok) throw new Error(`Failed to load form: ${response.status}`);
    return response.json();
}

export async function submitPublicForm(id: string, fields: Record<string, FormDataEntryValue | FormDataEntryValue[]>): Promise<void> {
    if (previewSnapshot) throw new Error('Publish your site to test form submissions.');
    const response = await fetch(`${API_URL}/forms/${encodeURIComponent(id)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
        body: JSON.stringify({ fields }),
    });
    if (!response.ok) {
        let message: string | undefined;
        if (response.status === 400) {
            const body = await response.json().catch(() => null);
            // Validation failures arrive as { message: 'Validation failed', errors: string[] }.
            const raw = Array.isArray(body?.errors) && body.errors.length ? body.errors : body?.message;
            message = Array.isArray(raw) ? raw.join(' ') : typeof raw === 'string' ? raw : undefined;
        }
        throw new FormSubmissionError(response.status, message);
    }
}

/** Fetch a collection by ID */
export const fetchCollection = async (id: string) => {
    const response = await fetch(`${API_URL}/collections/${id}`, {
        headers: { 'X-API-Key': API_KEY },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch collection: ${response.statusText}`);
    }

    const json = await response.json();
    return json.data || json;
};

/** Fetch media items with optional filters */
export const fetchMedia = async (options?: {
    limit?: number;
    tag?: string;
}) => {
    const params = new URLSearchParams();
    if (options?.limit) params.set('limit', String(options.limit));
    if (options?.tag) params.set('tag', options.tag);

    const response = await fetch(`${API_URL}/media?${params}`, {
        headers: { 'X-API-Key': API_KEY },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch media: ${response.statusText}`);
    }

    const json = await response.json();
    return json.data || json;
};

// ─── Content extraction (no API calls — works on cached data) ────────────────

/**
 * Extract content fields from a page's blocks.
 * Returns a map of element ref → { type, value, mediaUrl }
 */
export const extractPageContent = (
    pageData: CMSPage,
    blockRef?: string,
): Record<string, ContentField> => {
    const content: Record<string, ContentField> = {};

    const blocksToProcess = blockRef
        ? pageData.blocks.filter((block) => block.ref === blockRef)
        : pageData.blocks;

    blocksToProcess.forEach((block) => {
        block.elements.forEach((element) => {
            if (element.ref) {
                content[element.ref] = {
                    type: element.type,
                    value: element.content,
                    ...(element.mediaUrl && { mediaUrl: element.mediaUrl }),
                    ...(element.caption && { caption: element.caption }),
                };
            }
        });
    });

    return content;
};

/**
 * Extract list items from a specific block.
 * Useful for repeating content like team members, features, FAQs.
 */
export const extractPageListContent = (
    pageData: CMSPage,
    blockRef: string,
    elementRef?: string,
): CMSListItem[] => {
    const block = pageData.blocks.find((b) => b.ref === blockRef);
    if (!block) return [];

    const isListLike = (el: CMSElement) =>
        el.type === 'list' || el.type === 'list-reference' || el.type === 'collection';

    const listElement = elementRef
        ? block.elements.find((el) => isListLike(el) && el.ref === elementRef)
        : block.elements.find(isListLike);

    if (listElement?.list?.items && listElement.list.items.length > 0) {
        return [...listElement.list.items].sort(
            (a, b) => (a.position || a.order || 0) - (b.position || b.order || 0),
        );
    }

    return [];
};

/**
 * Extract dynamic content records from a block.
 */
export const extractPageDynamicContent = (
    pageData: CMSPage,
    blockRef: string,
    typeName?: string,
): any[] => {
    const block = pageData.blocks.find((b) => b.ref === blockRef);
    if (!block) return [];

    const dynamicElements = block.elements.filter(
        (el) => el.type === 'dynamic-content-reference',
    );

    if (dynamicElements.length === 0) return [];

    const targetElement = typeName
        ? dynamicElements.find((el) => el.dynamicContentType?.name === typeName)
        : dynamicElements[0];

    return targetElement?.dynamicContentType?.records || [];
};

export async function startCheckout(collectionItemId: string) {
    if (previewSnapshot || !SITE_ID) throw new Error('Checkout requires a published site.');
    const response = await fetch(`${API_URL}/store/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
        body: JSON.stringify({ siteId: SITE_ID, collectionItemId }),
    });
    const result = await response.json();
    if (!response.ok || !result.url) throw new Error(result.message || 'Checkout unavailable');
    window.location.assign(result.url);
}

export async function checkoutStatus(session: string) {
    const response = await fetch(`${API_URL}/store/confirmation/${encodeURIComponent(session)}`, {
        headers: { 'X-API-Key': API_KEY }, cache: 'no-store',
    });
    if (!response.ok) throw new Error('Cannot confirm payment');
    return response.json() as Promise<{
        itemTitle: string; status: string; currency: string; amountCents: number; receiptSent: boolean;
    }>;
}
