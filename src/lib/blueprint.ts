/**
 * Blueprint → CSS custom properties.
 *
 * The site's design tokens are applied once as CSS variables on a root wrapper
 * rather than threaded through every component as props. Element renderers then
 * reference `var(--site-*)`, so adding a new component does not mean plumbing
 * theme props through the tree.
 *
 * Anything the blueprint does not specify simply falls back to the CSS defaults
 * declared in `index.css`.
 */
import type { CSSProperties } from 'react';
import { createContext } from 'react';
import type { SiteBlueprint } from './api';

/** Fonts that need no webfont request. */
const SYSTEM_FONTS = new Set(['sans-serif', 'serif', 'monospace', 'system-ui', 'inherit']);

type CSSVariables = CSSProperties & Record<`--${string}`, string | undefined>;
export const SiteDesignContext = createContext<SiteBlueprint | undefined>(undefined);
const radii = { sharp: '0px', soft: '6px', rounded: '18px' };
const shadows = {
    none: 'none', soft: '0 4px 20px rgb(0 0 0 / 0.06)',
    layered: '0 2px 4px rgb(0 0 0 / 0.04), 0 16px 40px rgb(0 0 0 / 0.08)',
    dramatic: '0 20px 60px rgb(0 0 0 / 0.14)',
};
const density = {
    compact: { section: 'clamp(2.5rem, 5vw, 4rem)', gap: '1rem', card: '1rem' },
    balanced: { section: 'clamp(3rem, 6vw, 5rem)', gap: '1.5rem', card: '1.5rem' },
    airy: { section: 'clamp(4rem, 8vw, 7rem)', gap: '2rem', card: '2rem' },
};
const headingSizes: Record<string, string> = {
    xs: 'clamp(1.5rem, 2.5vw, 2rem)', base: 'clamp(1.9rem, 3.5vw, 2.8rem)',
    sm: 'clamp(1.8rem, 3vw, 2.5rem)', md: 'clamp(2rem, 4vw, 3rem)',
    lg: 'clamp(2.4rem, 5vw, 4rem)', xl: 'clamp(2.8rem, 6vw, 5rem)',
    '2xl': 'clamp(3rem, 7vw, 6rem)', '3xl': 'clamp(3rem, 7vw, 6rem)',
    '4xl': 'clamp(2.4rem, 5vw, 4rem)', '5xl': 'clamp(2.8rem, 6vw, 5rem)',
    '6xl': 'clamp(3rem, 7vw, 6rem)',
};
const bodySizes: Record<string, string> = {
    xs: '0.75rem', sm: '0.875rem', base: '1rem', lg: '1.125rem', xl: '1.25rem', '2xl': '1.5rem',
    '3xl': '1.875rem', '4xl': '2.25rem', '5xl': '3rem', '6xl': '3.75rem',
};

export function componentDesignVariables(config?: Record<string, unknown> | null): CSSVariables {
    const vars: CSSVariables = {};
    if (!config) return vars;
    if (typeof config.backgroundColour === 'string') vars['--site-card'] = config.backgroundColour;
    if (typeof config.textColour === 'string') {
        vars.color = config.textColour;
        vars['--site-text'] = config.textColour;
        vars['--site-muted-foreground'] = config.textColour;
    }
    if (config.cornerStyle === 'sharp' || config.cornerStyle === 'soft' || config.cornerStyle === 'rounded') {
        vars['--site-radius'] = radii[config.cornerStyle];
    }
    if (config.shadowStyle === 'none' || config.shadowStyle === 'soft' || config.shadowStyle === 'layered' || config.shadowStyle === 'dramatic') {
        vars['--site-shadow'] = shadows[config.shadowStyle];
        vars['--site-raised-shadow'] = shadows[config.shadowStyle];
    }
    if (config.padding === 'compact' || config.padding === 'balanced' || config.padding === 'airy') {
        vars['--site-card-padding'] = density[config.padding].card;
    }
    return vars;
}

function fontFamily(font?: string): string | undefined {
    if (!font) return undefined;
    return SYSTEM_FONTS.has(font.toLowerCase()) ? font : `'${font}', sans-serif`;
}

/**
 * Build the inline style object holding every design token.
 */
export function blueprintToCssVariables(blueprint?: SiteBlueprint): CSSVariables {
    if (!blueprint) return {};

    const { colours, typography, layout, header, footer, theme } = blueprint;
    const spacing = density[theme?.density || 'balanced'] || density.balanced;

    const vars: CSSVariables = {
        fontFamily: 'var(--site-body-font)',
        fontSize: 'var(--site-base-size)',
        color: 'var(--site-text)',
        backgroundColor: 'var(--site-background)',
        '--site-primary': colours?.primary,
        '--site-secondary': colours?.secondary,
        '--site-background': colours?.background,
        '--site-text': colours?.text,
        '--site-muted': colours?.muted,
        '--site-muted-foreground': colours?.mutedForeground,
        '--site-card': colours?.card,
        '--site-border': colours?.border,
        '--site-accent': colours?.accent,

        '--site-heading-font': fontFamily(typography?.headingFont),
        '--site-body-font': fontFamily(typography?.bodyFont),
        '--site-base-size': bodySizes[typography?.baseSize || ''] || typography?.baseSize,
        '--site-heading-size': headingSizes[typography?.headingSize || ''] || 'clamp(2.4rem, 5vw, 4rem)',
        '--site-heading-leading': String(typography?.headingLineHeight || 1.12),
        '--site-body-leading': String(typography?.bodyLineHeight || 1.65),
        '--site-reading-width': layout?.readingWidth || '65ch',
        '--site-section-space': spacing.section,
        '--site-gap': spacing.gap,
        '--site-card-padding': spacing.card,
        '--site-radius': radii[theme?.cornerStyle || 'soft'],
        '--site-shadow': shadows[theme?.shadowStyle || 'soft'],
        '--site-raised-shadow': shadows[theme?.shadowStyle === 'none' ? 'soft' : theme?.shadowStyle || 'soft'],
        '--site-button-radius': theme?.buttonStyle === 'pill' ? '9999px' : theme?.buttonStyle === 'sharp' ? '0px' : '6px',

        '--site-max-width': layout?.maxWidth,

        '--site-header-bg': header?.backgroundColour,
        '--site-header-text': header?.textColour,
        '--site-footer-bg': footer?.backgroundColour,
        '--site-footer-text': footer?.textColour,
    };

    // Drop undefined entries so they don't emit `--x: undefined`
    for (const key of Object.keys(vars) as Array<keyof CSSVariables>) {
        if (vars[key] === undefined) delete vars[key];
    }

    return vars;
}

/**
 * Google Fonts stylesheet URL for the blueprint's fonts, or null when both are
 * system fonts and no request is needed.
 */
export function googleFontsUrl(blueprint?: SiteBlueprint): string | null {
    if (!blueprint?.typography) return null;

    const families = [blueprint.typography.headingFont, blueprint.typography.bodyFont]
        .filter((font): font is string => Boolean(font))
        .filter((font) => !SYSTEM_FONTS.has(font.toLowerCase()));

    const unique = Array.from(new Set(families));
    if (unique.length === 0) return null;

    const query = unique
        .map((font) => `family=${font.trim().replace(/\s+/g, '+')}:wght@400;500;600;700`)
        .join('&');

    return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

/**
 * Inject the fonts stylesheet once. Safe to call on every render.
 */
export function useBlueprintFonts(blueprint?: SiteBlueprint): void {
    const href = googleFontsUrl(blueprint);
    if (typeof document === 'undefined' || !href) return;

    const existing = document.querySelector<HTMLLinkElement>('link[data-popcorn-fonts]');
    if (existing?.href === href) return;

    if (existing) {
        existing.href = href;
        return;
    }

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-popcorn-fonts', 'true');
    document.head.appendChild(link);
}

/** Tailwind max-width utility is not usable here since maxWidth is arbitrary. */
export function containerStyle(blueprint?: SiteBlueprint): CSSProperties {
    return {
        maxWidth: blueprint?.layout?.maxWidth || '1280px',
        marginLeft: 'auto',
        marginRight: 'auto',
    };
}
