/// <reference types="vite/client" />

interface Window {
    POPCORN_SITE_CONFIG?: {
        apiUrl?: string;
        apiKey?: string;
        siteId?: string;
        mapsBrowserKey?: string;
        preview?: {
            site: import("./lib/api").SiteMetadata;
            pages: import("./lib/api").CMSPage[];
            forms: Record<string, import("./lib/api").PublicForm>;
            mediaCollections: Record<string, import("./lib/api").MediaCollection>;
        };
    };
}

interface ImportMetaEnv {
    readonly VITE_API_URL: string;
    readonly VITE_API_KEY: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
