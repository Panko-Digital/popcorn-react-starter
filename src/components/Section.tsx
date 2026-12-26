import { backgroundStyles, imageOverlay, isBackgroundStyle } from "../lib/backgroundTreatment";
/**
 * Section
 *
 * Renders one CMS content area with a layout inferred from its role and element
 * composition — deliberately mirroring `inferSectionLayout()` in
 * `api/src/modules/site-scanner/site-generator.service.ts` so the published site
 * and the builder preview agree on structure.
 *
 * The blueprint may also carry an explicit layout per section ref
 * (`blueprint.sections[].layout`); when present it wins over inference.
 */
import { previewSnapshot, type CMSBlock, type CMSElement, type SiteBlueprint } from "../lib/api";
import { BlockElement } from "./ContentBlock";
import { LogoStrip } from "./elements/LogoStrip";

export type SectionLayout =
  | "hero"
  | "hero-split"
  | "cards-grid"
  | "steps"
  | "contact-split"
  | "two-column"
  | "three-column"
  | "grid"
  | "cta"
  | "logos"
  | "single-column";

const MEDIA_TYPES = ["image", "video", "video-background"];
const TEXT_TYPES = ["heading", "text", "button", "link"];
const CARD_TYPES = ["card", "step", "icon-text", "stat", "quote", "pricing"];
const COLLECTION_TYPES = ["collection", "list", "list-reference", "gallery", "dynamic-content-reference"];

/**
 * Choose a layout for a content area.
 *
 * Role is the strongest signal because it is explicit authored intent. Element
 * composition is the fallback.
 */
export function inferSectionLayout(block: CMSBlock, index: number): SectionLayout {
  const elements = block.elements || [];
  const types = elements.map((e) => e.type);
  const weights = elements.map((e) => e.weight).filter(Boolean);
  const semanticRoles = elements.map((e) => e.semanticRole).filter(Boolean);

  const hasMedia = types.some((t) => MEDIA_TYPES.includes(t));
  const hasForm = types.includes("form");
  const hasCards = types.some((t) => CARD_TYPES.includes(t));
  const hasCollections = types.some((t) => COLLECTION_TYPES.includes(t));

  switch (block.role) {
    case "hero":
      return hasMedia ? "hero-split" : "hero";
    case "cta":
      return "cta";
    case "logos":
      return "logos";
    case "feature":
      return types.length > 3 ? "cards-grid" : "two-column";
    case "testimonial":
    case "pricing":
    case "stats":
      return "cards-grid";
    case "gallery":
      return "grid";
    case "faq":
      return "single-column";
    case "steps":
      return "steps";
    case "contact":
      return hasForm ? "contact-split" : "single-column";
    default:
      break;
  }

  // Hero-weight content implies a hero treatment even without an explicit role.
  if (
    weights.includes("hero") ||
    semanticRoles.includes("hero-image") ||
    semanticRoles.includes("hero-video")
  ) {
    const hasText = types.includes("heading") || types.includes("text");
    return hasMedia && hasText ? "hero-split" : "hero";
  }

  // A leading section with a heading and a call to action reads as a hero.
  if (index === 0 && types.includes("heading") && types.includes("button")) {
    return hasMedia ? "hero-split" : "hero";
  }

  if (hasForm && types.includes("text")) return "contact-split";
  if (hasCards && types.length >= 3) return "cards-grid";
  // Collections manage their own internal layout, so give them full width.
  if (hasCollections && !hasCards) return "single-column";

  const nonCta = types.filter((t) => !["heading", "button", "text"].includes(t));
  if (nonCta.length === 0 && types.includes("button") && types.length <= 4) return "cta";

  return "single-column";
}

/** Explicit layout from the blueprint for this section ref, if any. */
function blueprintLayoutFor(block: CMSBlock, blueprint?: SiteBlueprint): SectionLayout | null {
  const sections = blueprint?.sections;
  if (!Array.isArray(sections) || !block.ref) return null;

  const match = sections.find((s: any) => s?.ref === block.ref);
  const layout = match?.layout;

  const allowed: SectionLayout[] = [
    "hero", "hero-split", "cards-grid", "steps", "contact-split",
    "two-column", "three-column", "grid", "cta", "logos", "single-column",
  ];
  return allowed.includes(layout) ? layout : null;
}

function columnsFor(block: CMSBlock, blueprint?: SiteBlueprint): number {
  const sections = blueprint?.sections;
  if (Array.isArray(sections) && block.ref) {
    const match = sections.find((s: any) => s?.ref === block.ref);
    const columns = Number(match?.columns);
    if (Number.isFinite(columns) && columns >= 2 && columns <= 4) return columns;
  }
  const cards = (block.elements || []).filter((e) => CARD_TYPES.includes(e.type));
  // Pricing tiers read best side by side, so each gets its own column
  if (cards.length > 0 && cards.every((e) => e.type === "pricing")) return Math.min(Math.max(cards.length, 2), 4);
  return cards.length >= 3 ? 3 : 2;
}

const GRID_CLASS: Record<number, string> = {
  2: "grid grid-cols-1 md:grid-cols-2 gap-6",
  3: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6",
  4: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6",
};

function partition(elements: CMSElement[]) {
  return {
    headings: elements.filter((e) => e.type === "heading"),
    body: elements.filter((e) => e.type === "text"),
    ctas: elements.filter((e) => e.type === "button" || e.type === "link"),
    media: elements.filter((e) => MEDIA_TYPES.includes(e.type)),
    cards: elements.filter((e) => CARD_TYPES.includes(e.type)),
    rest: elements.filter(
      (e) =>
        !TEXT_TYPES.includes(e.type) &&
        !MEDIA_TYPES.includes(e.type) &&
        !CARD_TYPES.includes(e.type),
    ),
  };
}

interface SectionProps {
  block: CMSBlock;
  index: number;
  blueprint?: SiteBlueprint;
  /** True for the first section of the site's home page. */
  isPageLead?: boolean;
  pageSlug?: string;
}

export function Section({ block, index, blueprint, isPageLead = false, pageSlug }: SectionProps) {
  const elements = [...(block.elements || [])].sort((a, b) => a.order - b.order);
  const sectionBlueprint = blueprint?.sections?.find(section => section.ref === block.ref);
  if (elements.length === 0 && !sectionBlueprint?.backgroundImage && !(previewSnapshot && sectionBlueprint?.backgroundImagePlaceholder)) return null;

  const layout = blueprintLayoutFor(block, blueprint) || inferSectionLayout(block, index);
  const motion = blueprint?.theme?.animation;
  const design = blueprint?.layout?.composition ? {
    "data-role": block.role || undefined,
    "data-motion": !previewSnapshot && (motion === "smooth" || motion === "expressive") ? motion : undefined,
    "data-art": blueprint.theme?.visualStyle,
    "data-layout": layout,
    "data-composition": blueprint.layout.composition,
  } : {};
  const parts = partition(elements);
  const anchorId = block.ref === pageSlug ? undefined : block.ref || undefined;
  const centered = layout === "hero" || layout === "cta"
    ? sectionBlueprint?.contentAlignment !== "left"
    : sectionBlueprint?.textAlignment === "center" ||
      (layout === "hero-split" && ["centered", "stacked"].includes(sectionBlueprint?.heroVariant));

  // Alternate surface tint to separate stacked sections without a blueprint.
  const tinted = index % 2 === 1;
  const hasBackground = Boolean(sectionBlueprint?.backgroundImage);
  const fullBleedImage = layout === "hero-split" && sectionBlueprint?.heroVariant === "full-bleed"
    ? sectionBlueprint?.backgroundImage || parts.media.find(el => el.type === "image" && el.mediaUrl)?.mediaUrl
    : undefined;
  const art = design["data-art"];
  const texture = blueprint?.theme?.texture;
  const surface = art && !hasBackground && !sectionBlueprint?.backgroundColour && !fullBleedImage
    ? { "data-surface": tinted ? "shade" : "base", "data-texture": typeof texture === "string" ? texture : undefined }
    : {};
  const ornament = art && art !== "minimal" && parts.headings.length > 0
    ? <span aria-hidden="true" className="site-ornament" />
    : null;
  const configuredTreatment = sectionBlueprint?.backgroundTreatment;
  const treatment = isBackgroundStyle(configuredTreatment)
    ? configuredTreatment : "dark";
  const hasContent = elements.some(el => !MEDIA_TYPES.includes(el.type));
  const protectText = hasContent && (hasBackground || fullBleedImage) && treatment !== "none";
  const { behindContent, foreground, image } = imageOverlay(treatment);
  const gradient = protectText && behindContent;
  const overlay = protectText && !gradient ? image : undefined;
  const sectionStyle = {
    backgroundColor: sectionBlueprint?.backgroundColour || (tinted ? "var(--site-muted)" : undefined),
    backgroundImage: hasBackground ? [overlay, `url(${JSON.stringify(sectionBlueprint.backgroundImage)})`].filter(Boolean).join(", ") : undefined,
    backgroundSize: sectionBlueprint?.backgroundImage ? "cover" : undefined,
    backgroundPosition: sectionBlueprint?.backgroundImage ? "center" : undefined,
    textAlign: sectionBlueprint?.textAlignment,
    paddingBlock: sectionBlueprint?.padding || blueprint?.layout?.sectionPadding ? undefined : "var(--site-section-space)",
    ...(protectText ? { color: foreground, "--site-image-foreground": foreground } : {}),
  } as React.CSSProperties;
  const backgroundControl = previewSnapshot && (sectionBlueprint?.backgroundImagePlaceholder || hasBackground || fullBleedImage) ? (
    <div className="relative z-10 mb-4 flex flex-wrap gap-2">
      <button type="button" className="rounded border border-dashed bg-white px-3 py-2 text-sm text-gray-800"
        onClick={() => window.parent.postMessage({
          type: "popcorn-preview-action", action: "select-background",
          contentAreaId: block.id, sectionRef: block.ref,
        }, "*")}
      >
        {hasBackground || fullBleedImage ? "Change background image" : "Choose background image"}
      </button>
      {(hasBackground || fullBleedImage) && hasContent && (
        <label className="flex max-w-full flex-wrap items-center gap-2 rounded border bg-white px-3 py-2 text-sm text-gray-800">
          Background style
          <select className="max-w-full" value={treatment}
            onChange={event => window.parent.postMessage({
              type: "popcorn-preview-action", action: "set-background-treatment", sectionRef: block.ref,
              backgroundTreatment: event.currentTarget.value,
            }, "*")}
          >
            {Object.entries(backgroundStyles).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  ) : null;

  const withTextGradient = (children: React.ReactNode) => !gradient ? children : (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-4 -inset-y-16"
        style={{ backgroundImage: image }} />
      <div className="relative">{children}</div>
    </div>
  );

  // A dedicated banner or footer signup does not need a full hero's spacing.
  if (elements.length === 1 && ((elements[0].type === "text" && elements[0].config?.display === "announcement") ||
      (elements[0].type === "form" && elements[0].config?.display === "footer"))) {
    return <div id={anchorId}><BlockElement el={elements[0]} /></div>;
  }

  const inner = (children: React.ReactNode) => (
    <section {...design} {...surface}
      id={anchorId}
      aria-label={block.name || block.ref || undefined}
      data-image-protected={protectText || undefined}
      className={`${sectionBlueprint?.padding || blueprint?.layout?.sectionPadding || "py-14 md:py-20"} px-4 ${gradient ? "overflow-hidden" : ""} ${elements.length === 0 ? "min-h-64" : ""} ${centered ? "site-align-center" : ""}`}
      style={sectionStyle}
    >
      <div className="mx-auto w-full" style={{ maxWidth: blueprint?.layout?.containerStyle === "narrow" ? "var(--site-reading-width)" : "var(--site-max-width)" }}>
        {backgroundControl}
        {withTextGradient(children)}
      </div>
    </section>
  );

  const leadHeading = (el: CMSElement, i: number) => (
    <BlockElement key={el.id} el={el} asPageTitle={isPageLead && i === 0} />
  );

  if (layout === "two-column" && parts.body.length > 0 && parts.media.length > 0) {
    return inner(
      <div className={`${sectionBlueprint?.mediaLayout === "stacked" ? "flex flex-col" : "grid grid-cols-1 md:grid-cols-2"} gap-10 items-center`}>
        <div className={`w-full flex flex-col gap-4 ${sectionBlueprint?.mediaLayout !== "stacked" && sectionBlueprint?.mediaPosition === "left" ? "md:order-2" : ""}`}>
          {parts.headings.map(leadHeading)}
          {parts.body.map(el => <BlockElement key={el.id} el={el} />)}
          {parts.ctas.map(el => <BlockElement key={el.id} el={el} />)}
        </div>
        <div className="w-full flex flex-col gap-4">
          {[...parts.media, ...parts.cards, ...parts.rest].map(el => <BlockElement key={el.id} el={el} />)}
        </div>
      </div>,
    );
  }

  switch (layout) {
    case "hero":
      return inner(
        <div className={`flex flex-col gap-5 max-w-3xl ${centered ? "items-center text-center mx-auto" : "items-start text-left"}`}>
          {ornament}
          {parts.headings.map(leadHeading)}
          {parts.body.map((el) => (
            <BlockElement key={el.id} el={el} />
          ))}
          {parts.ctas.length > 0 && (
            <div className={`flex flex-wrap gap-3 mt-2 ${centered ? "justify-center" : ""}`}>
              {parts.ctas.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          {parts.media.map((el) => (
            <div key={el.id} className="w-full mt-6">
              <BlockElement el={el} />
            </div>
          ))}
          {[...parts.cards, ...parts.rest].map((el) => (
            <div key={el.id} className="w-full">
              <BlockElement el={el} />
            </div>
          ))}
        </div>,
      );

    case "hero-split": {
      const variant = sectionBlueprint?.heroVariant || "split-right";
      const stacked = variant === "centered" || variant === "stacked";
      const image = parts.media.find(el => el.type === "image" && el.mediaUrl);
      const backgroundImage = sectionBlueprint?.backgroundImage || image?.mediaUrl;
      const fullBleed = variant === "full-bleed" && Boolean(backgroundImage);
      const fullHeight = sectionBlueprint?.heroFullHeight ? "min-h-screen" : "";
      const position = sectionBlueprint?.heroTextPosition || "center";
      const text = (
        <div className={`relative z-10 flex flex-col gap-5 ${fullBleed ? "max-w-2xl" : ""}`}>
          {ornament}
          {parts.headings.map(leadHeading)}
          {parts.body.map(el => <BlockElement key={el.id} el={el} />)}
          <div className={`flex flex-wrap gap-3 ${stacked || (fullBleed && !position.includes("left")) ? "justify-center" : ""}`}>
            {parts.ctas.map(el => <BlockElement key={el.id} el={el} />)}
          </div>
        </div>
      );
      if (fullBleed) {
        return (
          <section {...design} id={anchorId} aria-label={block.name} data-image-protected={protectText || undefined} style={protectText ? { color: foreground, "--site-image-foreground": foreground } as React.CSSProperties : undefined} className={`relative overflow-hidden px-6 py-24 ${fullHeight} ${!position.includes("left") ? "site-align-center" : ""}`}>
            <img src={backgroundImage} alt={image?.content || ""} className="absolute inset-0 w-full h-full object-cover" />
            {overlay && <div className="absolute inset-0" style={{ backgroundImage: overlay }} />}
            <div
              className={`relative mx-auto flex ${fullHeight} ${position.includes("bottom") ? "items-end" : position.includes("top") ? "items-start" : "items-center"} ${position.includes("left") ? "justify-start" : "justify-center text-center"}`}
              style={{ maxWidth: "var(--site-max-width)" }}
            >
              {withTextGradient(text)}
            </div>
            <div className="relative z-10">
              {backgroundControl}
              {previewSnapshot && image && (
                <button type="button" className="rounded border bg-white px-3 py-1 text-xs text-gray-800"
                  onClick={() => window.parent.postMessage({
                    type: "popcorn-preview-action", action: "select-image", elementId: image.id,
                  }, "*")}
                >Change image</button>
              )}
              {(parts.media.some(el => el !== image) || parts.cards.length > 0 || parts.rest.length > 0) && withTextGradient(<>
                {parts.media.filter(el => el !== image).map(el => <BlockElement key={el.id} el={el} />)}
                {[...parts.cards, ...parts.rest].map(el => <BlockElement key={el.id} el={el} />)}
              </>)}
            </div>
          </section>
        );
      }
      const left = variant === "split-left";
      const ratio = sectionBlueprint?.splitRatio;
      return inner(
        <div
          className={`${stacked || parts.media.length === 0 ? "flex flex-col text-center" : "grid grid-cols-1 md:grid-cols-[var(--hero-columns)]"} ${fullHeight} gap-10 lg:gap-14 items-center`}
          style={{ "--hero-columns": ratio === "5:4" ? "5fr 4fr" : ratio === "3:2" ? "3fr 2fr" : "1fr 1fr" } as React.CSSProperties}
        >
          <div className={left ? "md:order-2" : ""}>{text}</div>
          <div data-hero-media="" className="flex flex-col gap-4">
            {parts.media.map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
          </div>
          {parts.cards.length + parts.rest.length > 0 && (
            <div className="md:col-span-2 flex flex-col gap-6">
              {[...parts.cards, ...parts.rest].map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
        </div>,
      );
    }

    case "cards-grid": {
      const columns = columnsFor(block, blueprint);
      return inner(
        <div className="flex flex-col gap-8">
          {(parts.headings.length > 0 || parts.body.length > 0) && (
            <div className={`flex flex-col gap-3 max-w-3xl ${centered ? "mx-auto" : ""}`}>
              {parts.headings.map(leadHeading)}
              {parts.body.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          {parts.cards.length > 0 && (
            <div data-card-grid="" className={GRID_CLASS[columns] || GRID_CLASS[3]} style={{ gap: "var(--site-gap)" }}>
              {parts.cards.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          {parts.media.length > 0 && (
            <div className={GRID_CLASS[Math.min(columns, 3)] || GRID_CLASS[3]} style={{ gap: "var(--site-gap)" }}>
              {parts.media.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          {parts.rest.map((el) => (
            <BlockElement key={el.id} el={el} />
          ))}
          {parts.ctas.length > 0 && (
            <div className={`flex flex-wrap gap-3 ${centered ? "justify-center" : ""}`}>
              {parts.ctas.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
        </div>,
      );
    }

    case "steps":
      return inner(
        <div className="flex flex-col gap-8">
          {parts.headings.map(leadHeading)}
          {parts.body.map((el) => (
            <BlockElement key={el.id} el={el} />
          ))}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {parts.cards.map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
          </div>
          {[...parts.media, ...parts.ctas, ...parts.rest].map((el) => (
            <BlockElement key={el.id} el={el} />
          ))}
        </div>,
      );

    case "contact-split":
      return inner(
        <div data-contact-grid="" className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14">
          <div className="flex flex-col gap-4">
            {parts.headings.map(leadHeading)}
            {parts.body.map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
            {parts.ctas.map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
          </div>
          <div className="flex flex-col gap-6">
            {[...parts.cards, ...parts.rest].map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
            {parts.media.map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
          </div>
        </div>,
      );

    case "two-column":
    case "three-column":
    case "grid": {
      const columns = layout === "three-column" ? 3 : layout === "grid" ? 3 : 2;
      return inner(
        <div className="flex flex-col gap-8">
          {parts.headings.map(leadHeading)}
          {parts.body.length > 0 && (
            <div className={`max-w-3xl flex flex-col gap-3 ${centered ? "mx-auto" : ""}`}>
              {parts.body.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          <div data-card-grid="" className={GRID_CLASS[columns]}>
            {[...parts.media, ...parts.cards, ...parts.rest].map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
          </div>
          {parts.ctas.length > 0 && (
            <div className={`flex flex-wrap gap-3 ${centered ? "justify-center" : ""}`}>
              {parts.ctas.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
        </div>,
      );
    }

    case "cta":
      return inner(
        <div className={`flex flex-col gap-4 max-w-2xl ${centered ? "items-center text-center mx-auto" : "items-start text-left"}`}>
          {ornament}
          {parts.headings.map(leadHeading)}
          {parts.body.map((el) => (
            <BlockElement key={el.id} el={el} />
          ))}
          {parts.ctas.length > 0 && (
            <div className={`flex flex-wrap gap-3 mt-2 ${centered ? "justify-center" : ""}`}>
              {parts.ctas.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          {[...parts.media, ...parts.cards, ...parts.rest].map(el => <BlockElement key={el.id} el={el} />)}
        </div>,
      );

    case "logos":
      return inner(
        <div className="flex flex-col gap-8">
          {(parts.headings.length > 0 || parts.body.length > 0) && (
            <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
              {parts.headings.map(leadHeading)}
              {parts.body.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
          <LogoStrip logos={parts.media.filter((el) => el.type === "image")} />
          {[...parts.media.filter((el) => el.type !== "image"), ...parts.cards, ...parts.rest].map((el) => (
            <BlockElement key={el.id} el={el} />
          ))}
          {parts.ctas.length > 0 && (
            <div className="flex flex-wrap justify-center gap-3">
              {parts.ctas.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
        </div>,
      );

    case "single-column":
    default:
      return inner(
        <div className="flex flex-col gap-6">
          {elements.map((el, i) => (
            <BlockElement key={el.id} el={el} asPageTitle={isPageLead && i === 0 && el.type === "heading"} />
          ))}
        </div>,
      );
  }
}
