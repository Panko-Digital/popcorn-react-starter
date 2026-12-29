import type { CSSProperties } from "react";
import type { SiteBlueprint } from "./api";
import { menuColours } from "./menuContrast";

/** A solid block of the site's own colour, with text and buttons that read on it. */
export interface Accent {
  surface: string;
  ink: string;
}

/** Class for an accented wrapper: focus rings must not use the colour they sit on. */
export const ACCENT_CLASS = "site-accent";

/** `primary` uses the brand colour, `text` the text colour. Anything else is ignored. */
export function accentFor(kind: unknown, colours?: SiteBlueprint["colours"]): Accent | undefined {
  const [surface, ink] = kind === "primary" ? [colours?.primary, "#ffffff"]
    : kind === "text" ? [colours?.text, colours?.background] : [];
  if (!surface) return undefined;
  const readable = menuColours(surface, ink);
  // menuColours falls back to white when it cannot resolve the surface colour.
  if (readable.backgroundColor === "#ffffff" && !/^#(fff|ffffff)$/i.test(surface.trim())) return undefined;
  return { surface: readable.backgroundColor, ink: readable.color };
}

export function accentVariables({ surface, ink }: Accent): CSSProperties {
  return {
    backgroundColor: surface,
    color: ink,
    "--site-image-foreground": ink,
    "--site-button-background": ink,
    "--site-button-text": surface,
  } as CSSProperties;
}
