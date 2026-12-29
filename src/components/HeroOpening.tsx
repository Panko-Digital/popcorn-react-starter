/**
 * Hero openings that lead with the headline instead of sharing a row with an image.
 *
 * - statement: headline across the page, copy and actions beneath, optional wide image last
 * - poster: headline across the page, then a large image with the copy beside it
 * - panel: a solid brand-coloured panel holding the copy, overlapping a large image
 *
 * `poster` and `panel` need an image to work, so without one they become a statement.
 */
import type { CSSProperties, ReactNode } from "react";
import { previewSnapshot, type CMSElement } from "../lib/api";
import { ACCENT_CLASS, accentVariables, type Accent } from "../lib/accent";
import { BlockElement } from "./ContentBlock";

export type OpeningVariant = "statement" | "poster" | "panel";

export const isOpeningVariant = (value: unknown): value is OpeningVariant =>
  value === "statement" || value === "poster" || value === "panel";

/** Type size that never exceeds the container, so long words are not broken mid-word. */
export function fittedSize(text: string, size: string): string {
  const longest = Math.max(4, ...text.split(/\s+/).map((word) => word.length));
  return `min(${size}, calc(100cqi / ${(longest * 0.68).toFixed(2)}))`;
}

interface HeroOpeningProps {
  variant: OpeningVariant;
  /** Headings, text and actions in editor order. */
  copy: CMSElement[];
  media: CMSElement[];
  /** Anything else in the section, such as a form or cards. */
  extras: CMSElement[];
  centered: boolean;
  panelAccent?: Accent;
  flow: (items: CMSElement[], justify?: boolean) => ReactNode;
}

export function HeroOpening({ variant: requested, copy, media, extras, centered, panelAccent, flow }: HeroOpeningProps) {
  // The builder shows a placeholder for a missing image; a live page shows nothing.
  const pictures = media.filter((el) => el.mediaUrl || previewSnapshot);
  const variant = pictures.length === 0 || (requested === "panel" && !panelAccent) ? "statement" : requested;

  const titleAt = copy.findIndex((el) => el.type === "heading");
  const headline = copy.slice(0, titleAt + 1);
  const rest = copy.slice(titleAt + 1);
  const title = titleAt < 0 ? "" : copy[titleAt].content || "";
  // Short headlines can carry far more size than long ones.
  const scale = variant === "panel" ? 1 : title.length <= 24 ? 1.5 : title.length <= 48 ? 1.2 : 1;
  const sized = {
    containerType: "inline-size",
    "--site-headline-size": fittedSize(title, `calc(var(--site-heading-size) * ${scale})`),
  } as CSSProperties;

  const picture = (el: CMSElement) => (
    <BlockElement key={el.id} el={{
      ...el, config: { imageAspect: variant === "statement" ? "wide" : "landscape", ...el.config },
    }} />
  );
  const heading = headline.length > 0 && (
    <div className={`w-full flex flex-col gap-4 ${centered ? "text-center" : ""}`} style={sized}>{flow(headline, centered)}</div>
  );
  const more = extras.length > 0 && <div className="flex flex-col gap-6">{extras.map((el) => <BlockElement key={el.id} el={el} />)}</div>;

  if (variant === "panel" && panelAccent) {
    return (
      <div data-hero="panel" className="flex flex-col gap-10">
        <div className="grid grid-cols-1 md:grid-cols-12 md:items-center">
          <div className={`${ACCENT_CLASS} relative z-10 flex flex-col gap-5 p-7 md:p-12 md:col-start-1 md:col-end-8 md:row-start-1`}
            style={accentVariables(panelAccent)}>
            {heading}
            {rest.length > 0 && flow(rest, false)}
          </div>
          <div data-hero-figure="" className="flex min-w-0 flex-col gap-4 md:col-start-6 md:col-end-13 md:row-start-1">
            {pictures.map(picture)}
          </div>
        </div>
        {more}
      </div>
    );
  }

  if (variant === "poster") {
    return (
      <div data-hero="poster" className="flex flex-col gap-8 md:gap-12">
        {heading}
        <div className={`grid grid-cols-1 gap-8 md:gap-12 md:items-end ${rest.length > 0 ? "md:grid-cols-12" : ""}`}>
          {rest.length > 0 && (
            <div className="flex flex-col gap-6 md:order-2 md:col-span-4">{flow(rest, false)}</div>
          )}
          <div data-hero-figure="" className="flex min-w-0 flex-col gap-4 md:col-span-8">{pictures.map(picture)}</div>
        </div>
        {more}
      </div>
    );
  }

  // Closing actions sit opposite the copy; anything before them keeps its order.
  let actionsAt = rest.length;
  while (actionsAt > 0 && ["button", "link"].includes(rest[actionsAt - 1].type)) actionsAt--;
  const body = rest.slice(0, actionsAt);
  const actions = rest.slice(actionsAt);
  return (
    <div data-hero="statement" className="flex flex-col gap-8 md:gap-12">
      {heading}
      {rest.length > 0 && (
        <div className={`flex flex-col gap-6 ${centered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between md:gap-12"}`}>
          {body.length > 0 && <div className="flex flex-col gap-4">{flow(body, centered)}</div>}
          {actions.length > 0 && <div className="md:shrink-0">{flow(actions, centered)}</div>}
        </div>
      )}
      {pictures.length > 0 && <div data-hero-figure="" className="flex flex-col gap-4">{pictures.map(picture)}</div>}
      {more}
    </div>
  );
}
