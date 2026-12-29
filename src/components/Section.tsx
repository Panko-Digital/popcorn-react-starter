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
import { ACCENT_CLASS, accentFor, accentVariables } from "../lib/accent";
import { fittedSize, HeroOpening, isOpeningVariant } from "./HeroOpening";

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
    media: elements.filter((e) => MEDIA_TYPES.includes(e.type)),
  };
}

/**
 * Split repeated heading-and-text pairs, such as services or questions, from the
 * section's own title and closing actions. Null when the content has another shape.
 */
function topicsIn(elements: CMSElement[]) {
  let end = elements.length;
  while (end > 0 && ["button", "link"].includes(elements[end - 1].type)) end--;
  const words = elements.slice(0, end);
  const titled = words[0]?.type === "heading" && words[1]?.type === "heading";
  const topics: CMSElement[][] = [];
  for (const el of words.slice(titled ? 1 : 0)) {
    if (el.type === "heading") topics.push([el]);
    else if (el.type === "text" && topics.length > 0) topics[topics.length - 1].push(el);
    else return null;
  }
  if (topics.length < 2 || topics.some((topic) => topic.length < 2)) return null;
  return { title: titled ? words[0] : undefined, topics, actions: elements.slice(end) };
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
  const isHero = layout === "hero" || layout === "hero-split";
  const opening = isHero && isOpeningVariant(sectionBlueprint?.heroVariant) ? sectionBlueprint.heroVariant : undefined;
  const centered = opening
    ? opening === "statement" && sectionBlueprint?.contentAlignment === "center"
    : layout === "hero" || layout === "cta"
    ? sectionBlueprint?.contentAlignment !== "left"
    : sectionBlueprint?.textAlignment === "center" ||
      (layout === "hero-split" && ["centered", "stacked"].includes(sectionBlueprint?.heroVariant));

  // Alternate surface tint to separate stacked sections without a blueprint.
  const tinted = index % 2 === 1;
  const hasBackground = Boolean(sectionBlueprint?.backgroundImage);
  const fullBleedImage = layout === "hero-split" && sectionBlueprint?.heroVariant === "full-bleed"
    ? sectionBlueprint?.backgroundImage || parts.media.find(el => el.type === "image" && el.mediaUrl)?.mediaUrl
    : undefined;
  // An accent recolours copy and buttons only, and an authored background always wins.
  const accent = !hasBackground && !sectionBlueprint?.backgroundColour && elements.every(el => TEXT_TYPES.includes(el.type))
    ? accentFor(sectionBlueprint?.sectionAccent, blueprint?.colours) : undefined;
  const art = design["data-art"];
  const texture = blueprint?.theme?.texture;
  const surface = art && !accent && !hasBackground && !sectionBlueprint?.backgroundColour && !fullBleedImage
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
    ...(accent ? accentVariables(accent) : {}),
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
      className={`${sectionBlueprint?.padding || blueprint?.layout?.sectionPadding || "py-14 md:py-20"} px-4 ${gradient ? "overflow-hidden" : ""} ${elements.length === 0 ? "min-h-64" : ""} ${centered ? "site-align-center" : ""} ${accent ? ACCENT_CLASS : ""}`}
      style={sectionStyle}
    >
      <div className="mx-auto w-full" style={{ maxWidth: blueprint?.layout?.containerStyle === "narrow" ? "var(--site-reading-width)" : "var(--site-max-width)" }}>
        {backgroundControl}
        {withTextGradient(children)}
      </div>
    </section>
  );

  const copy = elements.filter(el => TEXT_TYPES.includes(el.type));
  const visuals = elements.filter(el => !TEXT_TYPES.includes(el.type));
  const extras = visuals.filter(el => !MEDIA_TYPES.includes(el.type));
  const renderElement = (el: CMSElement) => (
    <BlockElement key={el.id} el={el} asPageTitle={isPageLead && el === parts.headings[0]} />
  );

  // Cards that only hold words can be set as a ruled list instead of boxes.
  const plainCard = (el: CMSElement) => ["card", "step"].includes(el.type) && !el.mediaUrl && !el.config?.backgroundColour;
  const cardRows = sectionBlueprint?.cardLayout === "rows";

  // Only adjacent elements can share a row without changing the editor order.
  function flow(items: CMSElement[], justify = centered) {
    function group(el: CMSElement) {
      if (el.type === "button" || el.type === "link") return "actions";
      if (layout === "logos" && el.type === "image") return "logos";
      if (layout === "cards-grid" || layout === "logos") {
        if (el.type === "text" || el.type === "heading") return "intro";
        if (layout === "cards-grid" && MEDIA_TYPES.includes(el.type)) return "media";
      }
      if ((layout === "cards-grid" || layout === "steps") && CARD_TYPES.includes(el.type)) return "cards";
      if ((layout === "grid" || layout === "three-column" || (layout === "two-column" && sectionBlueprint?.mediaLayout !== "stacked")) && !TEXT_TYPES.includes(el.type)) return "grid";
      return "single";
    }
    const rows: React.ReactNode[] = [];
    for (let i = 0; i < items.length;) {
      const first = items[i++];
      const kind = group(first);
      if (kind === "single") {
        rows.push(renderElement(first));
        continue;
      }
      const row = [first];
      while (i < items.length && group(items[i]) === kind) row.push(items[i++]);
      if (kind === "logos") {
        rows.push(<LogoStrip key={first.id} logos={row} />);
        continue;
      }
      if (kind === "cards" && cardRows && row.every(plainCard)) {
        rows.push(<div key={first.id} data-card-rows="">{row.map(renderElement)}</div>);
        continue;
      }
      const columns = layout === "cards-grid" ? columnsFor(block, blueprint)
        : layout === "two-column" || layout === "steps" ? 2 : 3;
      const classes = kind === "actions" ? `flex flex-wrap gap-3 ${justify || layout === "logos" ? "justify-center" : ""}`
        : kind === "intro" ? `flex flex-col gap-3 max-w-3xl ${layout === "logos" ? "mx-auto items-center text-center" : centered ? "mx-auto" : ""}`
        : GRID_CLASS[kind === "media" ? Math.min(columns, 3) : columns];
      rows.push(
        <div key={first.id} className={classes}
          data-card-grid={kind === "cards" || kind === "grid" ? "" : undefined}
          style={layout === "cards-grid" && (kind === "cards" || kind === "media") ? { gap: "var(--site-gap)" } : undefined}>
          {row.map(renderElement)}
        </div>,
      );
    }
    return rows;
  }

  if (layout === "two-column" && parts.body.length > 0 && parts.media.length > 0) {
    if (sectionBlueprint?.mediaLayout === "stacked") {
      return inner(<div className="flex flex-col gap-10">{flow(elements)}</div>);
    }
    return inner(
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <div className={`w-full flex flex-col gap-4 ${sectionBlueprint?.mediaPosition === "left" ? "md:order-2" : ""}`}>
          {flow(copy)}
        </div>
        <div className="w-full flex flex-col gap-4">
          {visuals.map(renderElement)}
        </div>
      </div>,
    );
  }

  if (opening) {
    return inner(
      <HeroOpening variant={opening} copy={copy} media={parts.media} extras={extras} centered={centered}
        panelAccent={accentFor("primary", blueprint?.colours)} flow={flow} />,
    );
  }

  const topics = layout === "single-column" && (sectionBlueprint?.textLayout || cardRows) ? topicsIn(elements) : null;
  if (topics) {
    const aside = sectionBlueprint?.textLayout === "aside" && topics.title;
    // Long lists, such as questions, are easier to scan down the page than across it.
    const asRows = cardRows || aside || topics.topics.length > 4;
    const topicList = (
      <div data-topics={asRows ? "rows" : "grid"} className={asRows ? "" : GRID_CLASS[Math.min(Math.max(topics.topics.length, 2), 4)]}
        style={asRows ? undefined : { gap: "calc(var(--site-gap) * 1.5)" }}>
        {topics.topics.map(([heading, ...body]) => (
          <div key={heading.id} data-topic="">
            <div style={{
              containerType: "inline-size",
              "--site-headline-size": fittedSize(heading.content || "", "max(1.25rem, calc(var(--site-heading-size) * 0.36))"),
            } as React.CSSProperties}>{renderElement(heading)}</div>
            <div className="flex flex-col gap-3">{body.map(renderElement)}</div>
          </div>
        ))}
      </div>
    );
    const actions = topics.actions.length > 0 && flow(topics.actions, centered && !asRows);
    return inner(aside ? (
      <div data-aside="" className="grid grid-cols-1 gap-8 text-left md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:gap-16">
        <div style={{
          containerType: "inline-size",
          "--site-headline-size": fittedSize(aside.content || "", "calc(var(--site-heading-size) * 0.7)"),
        } as React.CSSProperties}>{renderElement(aside)}</div>
        <div className="flex min-w-0 flex-col gap-8">{topicList}{actions}</div>
      </div>
    ) : (
      <div className={`flex flex-col gap-8 md:gap-10 ${asRows ? "text-left" : ""}`}>
        {topics.title && renderElement(topics.title)}{topicList}{actions}
      </div>
    ));
  }

  // Heading in a narrow column beside its content. Wide content keeps the full width.
  if (sectionBlueprint?.textLayout === "aside" && elements.length > 1 && elements[0].type === "heading" &&
      elements.slice(1).every(el => layout === "cards-grid" ? el.type !== "heading" && (TEXT_TYPES.includes(el.type) || (cardRows && plainCard(el)))
        : layout === "single-column" && ["text", "button", "link", "icon-text"].includes(el.type))) {
    return inner(
      <div data-aside="" className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
        <div className="text-left" style={{
          containerType: "inline-size",
          "--site-headline-size": fittedSize(elements[0].content || "", "calc(var(--site-heading-size) * 0.7)"),
        } as React.CSSProperties}>{renderElement(elements[0])}</div>
        <div className="flex min-w-0 flex-col gap-6 text-left">{flow(elements.slice(1), false)}</div>
      </div>,
    );
  }

  switch (layout) {
    case "hero":
      return inner(
        <div className={`flex flex-col gap-5 max-w-3xl ${centered ? "items-center text-center mx-auto" : "items-start text-left"}`}>
          {ornament}
          {flow(elements)}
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
      if (stacked) {
        return inner(
          <div className={`flex flex-col gap-5 text-center ${fullHeight}`}>
            {ornament}
            {flow(elements, true)}
          </div>,
        );
      }
      const text = (
        <div className={`relative z-10 flex flex-col gap-5 ${fullBleed ? "max-w-2xl" : ""}`}>
          {ornament}
          {flow(copy, fullBleed && !position.includes("left"))}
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
              {visuals.some(el => el !== image) && withTextGradient(<>
                {visuals.filter(el => el !== image).map(renderElement)}
              </>)}
            </div>
          </section>
        );
      }
      const left = variant === "split-left";
      const ratio = sectionBlueprint?.splitRatio;
      return inner(
        <div
          className={`${parts.media.length === 0 ? "flex flex-col text-center" : "grid grid-cols-1 md:grid-cols-[var(--hero-columns)]"} ${fullHeight} gap-10 lg:gap-14 items-center`}
          style={{ "--hero-columns": ratio === "5:4" ? "5fr 4fr" : ratio === "3:2" ? "3fr 2fr" : "1fr 1fr" } as React.CSSProperties}
        >
          <div className={left ? "md:order-2" : ""}>{text}</div>
          <div data-hero-media="" className="flex flex-col gap-4">
            {parts.media.map((el) => (
              <BlockElement key={el.id} el={el} />
            ))}
          </div>
          {extras.length > 0 && (
            <div className="md:col-span-2 flex flex-col gap-6">
              {extras.map((el) => (
                <BlockElement key={el.id} el={el} />
              ))}
            </div>
          )}
        </div>,
      );
    }

    case "cards-grid":
    case "steps":
    case "logos":
    case "two-column":
    case "three-column":
    case "grid":
      return inner(<div className="flex flex-col gap-8">{flow(elements)}</div>);

    case "contact-split":
      return inner(
        <div data-contact-grid="" className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14">
          <div className="flex flex-col gap-4">
            {flow(copy)}
          </div>
          <div className="flex flex-col gap-6">{visuals.map(renderElement)}</div>
        </div>,
      );

    case "cta":
      return inner(
        <div className={`flex flex-col gap-4 max-w-2xl ${centered ? "items-center text-center mx-auto" : "items-start text-left"}`}>
          {ornament}
          {flow(elements)}
        </div>,
      );

    case "single-column":
    default:
      return inner(
        <div className="flex flex-col gap-6">
          {elements.map(renderElement)}
        </div>,
      );
  }
}
