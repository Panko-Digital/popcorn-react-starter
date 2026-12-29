import { inlineText, itemText } from "./InlineText";
/**
 * ContentBlock
 *
 * Generic CMS content-area renderer. Drop it into any page and it will
 * render every element type that Popcorn CMS can produce:
 *
 * | Element type | Renders as                                              |
 * |---|---|
 * | `text`        | `<p>` — plain text                                     |
 * | `heading`     | `<h2>` — section heading                               |
 * | `html`        | `dangerouslySetInnerHTML` — rich text, iframes, embeds |
 * | `image`       | `<img>` with optional caption                         |
 * | `video`       | `<VideoPlayer>` — interactive hosted-media player      |
 * | `list`        | Unordered list of CMS list items                       |
 * | `icon-text`   | Text with an optional named icon (`config.icon`), link (`config.href`) and label |
 * | `quote`       | `<figure>` testimonial — `config.author`, `role`, `rating` (1-5) |
 * | `pricing`     | Pricing-tier card — `config.price`, `period`, `features[]`, `ctaLabel` + `href`, `highlighted`, `badge` |
 * | `embed`       | Sandboxed, lazy `<iframe>` for an allowlisted https URL (`config.title`, `aspect`) |
 *
 * ### Iframe embeds (YouTube, Vimeo, Genially, etc.)
 * An `html` element that contains an `<iframe>` tag will render correctly
 * because it goes through `dangerouslySetInnerHTML`. The outer wrapper applies
 * `overflow-hidden` and a responsive aspect-ratio container so iframes sized
 * with `width="560"` still fill their column naturally.
 *
 * The content originates from your own CMS, so it is considered trusted — the
 * same assumption used throughout this boilerplate. Content that comes from
 * another website (imported sites) must use the `embed` element instead: it
 * re-validates the URL against a provider allowlist (`lib/embeds.ts`) and
 * renders a sandboxed frame, or a plain link, never raw markup.
 *
 * @example
 * ```tsx
 * // Render every element in the 'hero' block
 * import { usePageData } from '@/hooks/usePageData';
 * import { ContentBlock } from '@/components/ContentBlock';
 *
 * function HeroSection() {
 *   const { pageData } = usePageData('home');
 *   const block = pageData?.blocks.find(b => b.ref === 'hero');
 *   if (!block) return null;
 *   return <ContentBlock block={block} />;
 * }
 * ```
 *
 * @example
 * ```tsx
 * // Render a specific element by its elementId ref
 * <ContentBlock block={block} elementRef="intro-video" />
 * ```
 */

import { VideoPlayer } from "./VideoPlayer";
import { EnhancedCollection, recordSource } from "./EnhancedCollection";
import { ImageGallery, gallerySettings, galleryImageStyle } from "./ImageGallery";
import { SiteDesignContext, componentDesignVariables } from "../lib/blueprint";
import { Slideshow } from "./Slideshow";
import { Carousel } from "./Carousel";
import { useQuery } from "@tanstack/react-query";
import { Advertisement, Promotion, usePromotion } from "./Promotions";
import { createPortal } from "react-dom";
import { FooterSlot } from "./SiteFooter";
import { CountUp } from "./CountUp";
import { SiteDialog } from "./SiteDialog";
import { menuColours } from "../lib/menuContrast";
import { useContext, useState, type ReactNode } from "react";
import { fetchMediaCollection, fetchPublicForm, submitPublicForm, previewSnapshot, FormSubmissionError } from "../lib/api";
import { containsIframe, resolveHref } from "../lib/content-utils";
import { anchorProps, cleanText, safeLink } from "../lib/untrusted";
import { previewCtaHref } from "../lib/preview-links";
import type { CMSBlock, CMSElement, CMSListItem, PublicForm } from "../lib/api";
import { ElementEmbed } from "./elements/Embed";
import { resolveIcon } from "./elements/icons";
import { ElementPricing } from "./elements/Pricing";
import { ElementQuote } from "./elements/Quote";

// ─── Element renderers ────────────────────────────────────────────────────────

/**
 * Text sizing follows the element's authored `weight`, so the published site
 * reproduces the hierarchy set in the builder rather than flattening it.
 */
function ElementText({ el }: { el: CMSElement }) {
  if (!el.content) return null;
  const weight = el.weight || "secondary";
  const size =
    weight === "hero" || weight === "primary"
      ? "text-lg md:text-xl"
      : weight === "utility"
        ? "text-sm"
        : "text-base md:text-lg";
  return (
    <p
      className={`site-element-text ${size} leading-relaxed`}
      style={{
        color: "var(--site-image-foreground, var(--site-muted-foreground))", lineHeight: "var(--site-body-leading)", maxWidth: "var(--site-reading-width)",
        fontSize: el.weight === "hero" ? "calc(var(--site-base-size) * 1.25)" : el.weight === "tertiary" ? "calc(var(--site-base-size) * 0.875)" : "var(--site-base-size)",
      }}
    >
      {el.content}
    </p>
  );
}

function ElementHeading({
  el,
  asPageTitle = false,
}: {
  el: CMSElement;
  asPageTitle?: boolean;
}) {
  if (!el.content) return null;

  const weight = el.weight || "secondary";
  const isTop =
    asPageTitle || weight === "hero" || el.semanticRole === "page-title";

  const size =
    weight === "hero"
      ? "text-4xl md:text-5xl lg:text-6xl"
      : weight === "primary"
        ? "text-3xl md:text-4xl"
        : "text-2xl md:text-3xl";

  const Tag = isTop ? "h1" : "h2";

  return (
    <Tag
      className={`${size} font-semibold tracking-tight`}
      style={{ fontFamily: "var(--site-heading-font)", fontSize: isTop ? "var(--site-headline-size, var(--site-heading-size))" : "var(--site-headline-size, calc(var(--site-heading-size) * 0.7))", lineHeight: "var(--site-heading-leading)", textWrap: "balance" }}
    >
      {el.content}
    </Tag>
  );
}

function ElementButton({ el }: { el: CMSElement }) {
  if (!el.content) return null;

  // Emphasis can come from the authored weight, the semantic role, or the
  // element config — generated content uses `style`, imported content `variant`.
  const isPrimary =
    el.weight === "primary" ||
    el.semanticRole === "primary-cta" ||
    el.config?.style === "primary" ||
    el.config?.variant === "primary";

  const href = previewCtaHref(el, previewSnapshot);

  const className = isPrimary
    ? "inline-flex items-center justify-center px-7 py-3.5 rounded-md font-medium text-white transition-opacity hover:opacity-90"
    : "inline-flex items-center justify-center px-6 py-3 rounded-md font-medium border transition-colors";

  const style = isPrimary
    ? { backgroundColor: "var(--site-button-background, var(--site-primary))", color: `var(--site-button-text, ${el.config?.textColour || "#fff"})`, borderRadius: "var(--site-button-radius)" }
    : { borderColor: "var(--site-image-foreground, var(--site-border))", color: "var(--site-image-foreground, var(--site-text))", borderRadius: "var(--site-button-radius)" };

  // A button with a link is a link; without one it is inert, so render a
  // non-interactive element rather than a button that does nothing.
  if (href) {
    return (
      <a href={href} className={`${className} cursor-pointer`} style={style}>
        {el.content}
      </a>
    );
  }

  return (
    <span className={className} style={style}>
      {el.content}
    </span>
  );
}

function ElementLink({ el }: { el: CMSElement }) {
  if (!el.content) return null;

  const href = (previewSnapshot
    ? previewCtaHref(el, previewSnapshot)
    : resolveHref(el.config?.href || el.config?.link)) || "#";
  const external = Boolean(el.config?.external);

  return (
    <a
      href={href}
      className="underline underline-offset-2 hover:opacity-80"
      style={{ color: el.config?.textColour || "var(--site-image-foreground, var(--site-primary))" }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {el.content}
    </a>
  );
}

function ElementCard({ el }: { el: CMSElement }) {
  const description = el.config?.description;
  if (!el.content && !description) return null;
  const href = resolveHref(el.config?.href);

  return (
    <article
      className="site-card relative h-full overflow-hidden"
      style={{
        backgroundColor: "var(--site-card)",
        borderColor: "var(--site-border)",
      }}
    >
      {el.mediaUrl && (
        <img src={el.mediaUrl} alt={el.content || ""} className="mb-4 max-w-none object-cover" style={{
          ...galleryImageStyle(gallerySettings(el.config)),
          borderRadius: 0, marginLeft: "calc(-1 * var(--site-card-padding))", marginTop: "calc(-1 * var(--site-card-padding))",
          width: "calc(100% + 2 * var(--site-card-padding))",
        }} loading="lazy" />
      )}
      {el.content && (
        <h3
          className="font-semibold mb-2"
          style={{ fontFamily: "var(--site-heading-font)" }}
        >
          {inlineText(el.id, "content", el.content)}
        </h3>
      )}
      {description && (
        <p
          className="text-sm"
          style={{ color: "var(--site-muted-foreground)" }}
        >
          {inlineText(el.id, "description", description)}
        </p>
      )}
      {href && (
        <a href={href} className="absolute inset-0" aria-label={el.content || description}>
          <span className="sr-only">{el.content || description}</span>
        </a>
      )}
    </article>
  );
}

function ElementStep({ el }: { el: CMSElement }) {
  const number = el.config?.number;
  const description = el.config?.description;
  if (!el.content && !description) return null;

  return (
    <div className="flex gap-5 items-start">
      {number && (
        <div
          className="flex-shrink-0 w-14 h-14 rounded-full flex items-center justify-center font-medium"
          style={{
            backgroundColor: "var(--site-muted)",
            color: "var(--site-primary)",
          }}
        >
          {number}
        </div>
      )}
      <div className="flex-1 min-w-0">
        {el.content && (
          <h3
            className="font-semibold mb-1"
            style={{ fontFamily: "var(--site-heading-font)" }}
          >
            {inlineText(el.id, "content", el.content)}
          </h3>
        )}
        {description && (
          <p
            className="text-sm"
            style={{ color: "var(--site-muted-foreground)" }}
          >
            {inlineText(el.id, "description", description)}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Icon + text row. `config.icon` selects from a fixed icon set (unknown names
 * keep the dot), `config.href` links the text and line breaks in the content
 * are preserved (addresses, opening hours).
 */
function ElementIconText({ el }: { el: CMSElement }) {
  const label = cleanText(el.config?.label);
  const content = cleanText(el.content);
  if (!content && !label) return null;
  const Icon = resolveIcon(el.config?.icon);
  const link = safeLink(el.config?.href);
  const linked = (children: ReactNode) => link ? (
    <a {...anchorProps(link)} className="underline underline-offset-2 hover:opacity-80">{children}</a>
  ) : children;

  return (
    <div className="flex items-start gap-4">
      {Icon ? (
        <Icon
          className="mt-0.5 h-5 w-5 flex-shrink-0"
          style={{ color: "var(--site-primary)" }}
          aria-hidden="true"
        />
      ) : (
        <span
          className="mt-1 flex-shrink-0 w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: "var(--site-primary)" }}
          aria-hidden="true"
        />
      )}
      <div>
        {label && <div className="font-medium mb-1">{content ? inlineText(el.id, "label", label) : linked(inlineText(el.id, "label", label))}</div>}
        {content && (
          <p
            className="whitespace-pre-line text-sm"
            style={{ color: "var(--site-muted-foreground)" }}
          >
            {linked(inlineText(el.id, "content", content))}
          </p>
        )}
      </div>
    </div>
  );
}

function ElementStat({ el }: { el: CMSElement }) {
  const label = el.config?.label || el.content;
  const description = el.config?.description;
  if (!label && !description) return null;

  return (
    <div className="text-center">
      <div
        className="text-3xl md:text-4xl font-semibold"
        style={{
          fontFamily: "var(--site-heading-font)",
          color: "var(--site-primary)",
        }}
      >
        {previewSnapshot ? inlineText(el.id, el.config?.label ? "label" : "content", String(label ?? "")) : <CountUp label={String(label ?? "")} />}
      </div>
      {description && (
        <p
          className="mt-2 text-sm"
          style={{ color: "var(--site-muted-foreground)" }}
        >
          {inlineText(el.id, "description", description)}
        </p>
      )}
    </div>
  );
}

/**
 * HTML element — renders rich text and embeds (YouTube, Vimeo, Genially, etc.).
 *
 * Iframes are wrapped in a responsive container. If the HTML contains a single
 * `<iframe>` with a fixed width/height, it will be stretched to fill the column
 * while maintaining its aspect ratio.
 */
function ElementHtml({ el }: { el: CMSElement }) {
  if (!el.content) return null;

  // Detect whether the content contains an iframe so we can apply responsive
  // wrapper styles.
  const hasIframe = containsIframe(el.content);

  return (
    <div
      className={
        hasIframe
          ? // Responsive iframe wrapper — neutralises fixed width/height attrs
            "relative w-full overflow-hidden [&_iframe]:!absolute [&_iframe]:!inset-0 [&_iframe]:!w-full [&_iframe]:!h-full aspect-video rounded-lg"
          : "prose prose-gray max-w-none"
      }
      // Content originates from the operator's own CMS — treated as trusted.
      dangerouslySetInnerHTML={{ __html: el.content }}
    />
  );
}

function ElementImage({ el }: { el: CMSElement }) {
  if (!el.mediaUrl) return previewSnapshot ? (
    <div className="flex min-h-40 w-full items-center justify-center rounded-lg border-2 border-dashed p-6 text-sm">
      Image placeholder{el.content ? `: ${el.content}` : ""}
    </div>
  ) : null;
  return (
    <figure className="w-full" data-frame={el.config?.display}>
      <img
        src={el.mediaUrl}
        alt={el.caption || el.content || ""}
        className="w-full"
        style={galleryImageStyle(gallerySettings(el.config, { imageAspect: "natural" }))}
        loading="lazy"
      />
      {el.caption && el.config?.showCaptions !== false && (
        <figcaption className="mt-2 text-sm text-center italic" style={{ color: "var(--site-muted-foreground)" }}>
          {inlineText(el.id, "caption", el.caption)}
        </figcaption>
      )}
    </figure>
  );
}

function ElementVideo({ el }: { el: CMSElement }) {
  return <VideoPlayer elementId={el.id} src={el.mediaUrl} caption={el.caption} />;
}

function ElementList({ el }: { el: CMSElement }) {
  const items: CMSListItem[] = el.list?.items ?? [];
  if (items.length === 0) return previewSnapshot ? <p role="status">Add items to this collection to preview it.</p> : null;
  const sorted = [...items].sort((a, b) => (a.position ?? a.order ?? 0) - (b.position ?? b.order ?? 0));
  if (el.config?.display === "testimonials") {
    return <Carousel className="site-testimonials" slidesPerView={1} items={sorted.map(item => ({
      id: item.id, titleField: "title" as const, title: item.title, description: item.content || undefined,
      imageUrl: item.mediaUrl || undefined, alt: item.caption || item.title,
    }))} />;
  }
  if (el.config?.display === "carousel") {
    return <Carousel items={sorted.map(item => ({
      id: item.id, titleField: "title" as const, title: item.title, description: item.content || undefined,
      imageUrl: item.mediaUrl || undefined, link: safeLink(item.link)?.href,
    }))} />;
  }
  if (el.config?.display === "slideshow" && sorted.every(item => item.mediaUrl)) {
    return <Slideshow slides={sorted.map(item => ({
      id: item.id, titleField: "title" as const, title: item.title, imageUrl: item.mediaUrl!,
      subtitle: item.content || undefined,
      ctaLabel: item.link ? `View ${item.title}` : undefined, ctaHref: safeLink(item.link)?.href,
    }))} />;
  }
  if (el.config?.display === "accordion") {
    return (
      <div className="w-full divide-y rounded-xl border" style={{ borderColor: "var(--site-border)" }}>
        {sorted.map((item) => (
          <details key={item.id} className="group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {itemText(item.id, "title", item.title)}
              <span aria-hidden="true" className="transition-transform group-open:rotate-45">+</span>
            </summary>
            {item.content && <p className="mt-3 text-sm whitespace-pre-line" style={{ color: "var(--site-image-foreground, var(--site-muted-foreground))" }}>{itemText(item.id, "content", item.content)}</p>}
          </details>
        ))}
      </div>
    );
  }
  if (el.config?.display === "cards") {
    const columns = Number(el.config.columns);
    const grid = columns === 2 ? "md:grid-cols-2" : columns === 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3";
    return <div className={`grid grid-cols-1 ${grid} gap-6`}>{sorted.map(item => (
      <article key={item.id} className="overflow-hidden rounded-xl border" style={{ backgroundColor: "var(--site-card)", color: "var(--site-text)", borderColor: "var(--site-border)" }}>
        {item.mediaUrl && <img src={item.mediaUrl} alt={item.caption || item.title} className="w-full aspect-[4/3] object-cover" loading="lazy" />}
        <div className="p-6">
          <h3 className="font-semibold mb-2">{itemText(item.id, "title", item.title)}</h3>
          {item.content && <p>{itemText(item.id, "content", item.content)}</p>}
          {item.link && /^(https?:\/\/|\/|#|mailto:|tel:)/.test(item.link) && <a className="inline-block mt-3 underline" href={item.link}>View {item.title}</a>}
        </div>
      </article>
    ))}</div>;
  }

  return (
    <ul className="space-y-3">
      {[...items]
        .sort(
          (a, b) => (a.position ?? a.order ?? 0) - (b.position ?? b.order ?? 0),
        )
        .map((item) => (
          <li key={item.id} className="flex gap-3">
            {item.mediaUrl && (
              <img
                src={item.mediaUrl}
                alt={item.title}
                className="w-12 h-12 rounded object-cover flex-shrink-0"
                loading="lazy"
              />
            )}
            <div>
              {item.title && (
                <p className="font-medium" style={{ color: "var(--site-image-foreground, #111827)" }}>{itemText(item.id, "title", item.title)}</p>
              )}
              {item.content && (
                <p className="text-sm" style={{ color: "var(--site-image-foreground, #4b5563)" }}>{itemText(item.id, "content", item.content)}</p>
              )}
            </div>
          </li>
        ))}
    </ul>
  );
}

function ElementGallery({ el }: { el: CMSElement }) {
  const blueprint = useContext(SiteDesignContext);
  const collectionId = el.config?.mediaCollectionId;
  const { data: collection, isLoading, isError } = useQuery({
    queryKey: ["media-collection", collectionId],
    queryFn: () => fetchMediaCollection(collectionId),
    enabled: typeof collectionId === "string" && collectionId.length > 0,
  });
  if (isLoading) return <p className="site-loading" role="status">Loading images...</p>;
  if (isError) return <p className="site-notice" role="alert">Images could not be loaded. Please try again later.</p>;
  // Media collection images from the API (config.mediaCollection or list items)
  const mc = (el as any).mediaCollection || (el.config as any)?.mediaCollection;
  const settings = gallerySettings({
    galleryBackgroundColour: collection?.galleryBackgroundColour ?? mc?.galleryBackgroundColour,
    ...el.config,
  }, blueprint?.theme);
  const items = collection?.items.filter((item) => item.contentType.startsWith("image/")) || mc?.items || [];

  // Fallback: if the element has a list with image items, use those
  const listItems = el.list?.items ?? [];
  const imageItems =
    items.length > 0 ? items : listItems.filter((i: any) => i.mediaUrl);

  const name = collection?.name || mc?.name;
  const title = name || el.content;
  const heading = title && (
    <h3 className="text-xl font-semibold mb-6" style={{ color: "var(--site-text)" }}
      data-edit-collection={previewSnapshot && name ? collectionId : undefined}>
      {name ? title : inlineText(el.id, "content", title)}
    </h3>
  );

  if (imageItems.length === 0) {
    return previewSnapshot ? (
      <div className="p-6 border border-gray-200 rounded-lg text-center text-gray-500">
        {name && !["carousel", "slideshow"].includes(el.config?.display) && heading}
        <p className="text-sm">
          {el.config?.display === "carousel" ? "Carousel" : el.config?.display === "slideshow" ? "Slideshow" : "Gallery"} placeholder — choose a collection to add images.
        </p>
      </div>
    ) : null;
  }

  const galleryImages = imageItems.map((item: any, idx: number) => ({
    id: item.id || item.mediaItemId || `img-${idx}`,
    src: item.publicUrl || item.url || item.mediaUrl || "",
    alt: item.altText || item.originalFilename || item.title || "",
    captionField: items.length ? undefined : item.caption ? "caption" : "title",
    caption: item.caption || item.title || undefined,
    offer: item.collectionItemId && item.priceCents ? {
      collectionItemId: item.collectionItemId, priceCents: item.priceCents,
      currency: item.currency, sold: item.sold,
    } : undefined,
  }));

  if (el.config?.display === "slideshow" || el.config?.display === "carousel") {
    const slides = galleryImages.map((image: (typeof galleryImages)[number]) => ({
      id: image.id, imageUrl: image.src, alt: image.alt, offer: image.offer,
      titleField: image.caption ? image.captionField : undefined,
      title: settings.showCaptions === false ? "" : image.caption || image.alt,
    }));
    return el.config.display === "slideshow"
      ? <Slideshow slides={slides} imageSettings={settings} />
      : <Carousel items={slides} slidesPerView={settings.columns} imageSettings={settings} />;
  }

  return (
    <div className="w-full">
      {heading}
      <ImageGallery images={galleryImages} {...settings} />
    </div>
  );
}

type PublicFormField = PublicForm["fields"][number];
type FormControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const SAFE_URL = /^(https?:\/\/|\/)/;

function ruleValue(field: PublicFormField, type: string) {
  return field.validation?.find((rule) => rule.type === type)?.value;
}

/** Native constraint attributes derived from the field's validation rules. */
function constraintProps(field: PublicFormField) {
  const num = (v: unknown) => (v === undefined || v === "" || isNaN(Number(v)) ? undefined : Number(v));
  const pattern = ruleValue(field, "pattern");
  return {
    minLength: num(ruleValue(field, "minLength")),
    maxLength: num(ruleValue(field, "maxLength")),
    min: field.type === "number" ? num(ruleValue(field, "min")) : undefined,
    max: field.type === "number" ? num(ruleValue(field, "max")) : undefined,
    pattern: typeof pattern === "string" && isValidPattern(pattern) ? stripAnchors(pattern) : undefined,
  };
}

function isValidPattern(pattern: string) {
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}

// The HTML pattern attribute is implicitly anchored and compiled with the `v`
// flag, which rejects some escapes that are valid in stored patterns.
function stripAnchors(pattern: string) {
  const match = /^\^\(\?:(.*)\)\$$/.exec(pattern);
  return match ? match[1] : pattern.replace(/^\^/, "").replace(/\$$/, "");
}

/** Custom message for whichever constraint failed, falling back to the browser's. */
function messageFor(field: PublicFormField, validity: ValidityState): string {
  const rule = (type: string) => field.validation?.find((r) => r.type === type)?.message;
  if (validity.valueMissing) return field.requiredMessage || "";
  if (validity.typeMismatch || validity.badInput) return field.invalidMessage || "";
  if (validity.tooShort) return rule("minLength") || "";
  if (validity.tooLong) return rule("maxLength") || "";
  if (validity.patternMismatch) return rule("pattern") || field.invalidMessage || "";
  if (validity.rangeUnderflow) return rule("min") || "";
  if (validity.rangeOverflow) return rule("max") || "";
  return "";
}

function formText(id: string, key: string, text: string, fieldId?: string) {
  return previewSnapshot ? (
    <span data-edit-form={id} data-form-key={key} data-form-field={fieldId}>{text}</span>
  ) : text;
}

function FormFieldControl({ field, formId, alignment }: { alignment?: "left" | "center" | "right"; field: PublicFormField; formId: string }) {
  const text = formText(formId, "label", field.label, field.id);
  const label = alignment ? <span style={{ display: "block", textAlign: alignment }}>{text}</span> : text;
  const controlProps = {
    name: field.id,
    required: field.required,
    "aria-describedby": field.helpText ? `${field.id}-help` : undefined,
    onInvalid: (event: React.FormEvent<FormControl>) => {
      const message = messageFor(field, event.currentTarget.validity);
      if (message) event.currentTarget.setCustomValidity(message);
    },
    onInput: (event: React.FormEvent<FormControl>) => event.currentTarget.setCustomValidity(""),
    onChange: (event: React.ChangeEvent<FormControl>) => event.currentTarget.setCustomValidity(""),
  };
  const help = field.helpText ? (
    <span id={`${field.id}-help`} className="mt-1 block text-xs font-normal opacity-70">{formText(formId, "helpText", field.helpText, field.id)}</span>
  ) : null;
  const options = field.options ?? [];

  if ((field.type === "radio" || field.type === "checkbox") && options.length > 0) {
    return (
      <fieldset className="block text-sm" data-field={field.id} data-group-type={field.type} data-required={field.required || undefined}>
        <legend className={alignment ? "w-full font-medium" : "font-medium"}>{label}</legend>
        <div className="mt-1 space-y-1">
          {options.map((option) => (
            <label key={option} className="flex items-center gap-2 font-normal">
              <input
                {...controlProps}
                type={field.type}
                value={option}
                required={field.type === "radio" && field.required}
                defaultChecked={field.defaultValue === option}
              />
              {option}
            </label>
          ))}
        </div>
        {help}
      </fieldset>
    );
  }

  if (field.type === "checkbox") {
    return (
      <label className="flex items-start gap-2 text-sm">
        <input {...controlProps} type="checkbox" value="yes" className="mt-1" defaultChecked={Boolean(field.defaultValue)} />
        <span>
          {label}
          {help}
        </span>
      </label>
    );
  }

  return (
    <label className="block text-sm font-medium">
      {label}
      {field.type === "textarea" ? (
        <textarea {...controlProps} {...constraintProps(field)} placeholder={field.placeholder} defaultValue={field.defaultValue} className="mt-1 block w-full rounded border p-2" />
      ) : field.type === "select" ? (
        <select {...controlProps} defaultValue={field.defaultValue ?? ""} className="mt-1 block w-full rounded border p-2">
          <option value="" disabled>Select an option</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input {...controlProps} {...constraintProps(field)} type={field.type} placeholder={field.placeholder} defaultValue={field.defaultValue} className="mt-1 block w-full rounded border p-2" />
      )}
      {help}
    </label>
  );
}

/** Collects values, keeping every checked option of multi-choice checkbox groups. */
function collectFormValues(target: HTMLFormElement, fields: PublicFormField[]) {
  const data = new FormData(target);
  const values: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [key, value] of data.entries()) values[key] = value;
  for (const field of fields) {
    if (field.type === "checkbox" && (field.options?.length ?? 0) > 0) values[field.id] = data.getAll(field.id);
  }
  return values;
}

function ElementForm({ id, elementId, config }: { id: string; elementId: string; config?: Record<string, any> }) {
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [errorText, setErrorText] = useState("");
  const [open, setOpen] = usePromotion(id, config);
  const { data: form, isLoading, isError } = useQuery({
    queryKey: ["form", id],
    queryFn: () => fetchPublicForm(id),
  });

  const slot = useContext(FooterSlot);
  const palette = useContext(SiteDesignContext)?.colours;
  const button = menuColours(palette?.primary, "#ffffff", "#4f46e5");
  const panel = menuColours(palette?.card, palette?.text || "#111827", palette?.background);

  if (isLoading) return <p className="site-loading" role="status">Loading form...</p>;
  if (isError || !form) return <p className="site-notice" role="alert">The form could not be loaded. Please try again later.</p>;

  const settings = form.settings ?? {};

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (previewSnapshot) return;
    const target = event.currentTarget;
    const missingGroup = form.fields.find(
      (field) => field.type === "checkbox" && field.required && (field.options?.length ?? 0) > 0 &&
        !target.querySelector(`input[name="${CSS.escape(field.id)}"]:checked`),
    );
    if (missingGroup) {
      setErrorText(missingGroup.requiredMessage || `Please choose at least one option for ${missingGroup.label || missingGroup.id}.`);
      setStatus("error");
      return;
    }
    setStatus("sending");
    try {
      await submitPublicForm(id, collectFormValues(target, form.fields));
      target.reset();
      setStatus("success");
      if (typeof settings.redirectUrl === "string" && SAFE_URL.test(settings.redirectUrl)) {
        window.location.assign(settings.redirectUrl);
      }
    } catch (error) {
      setErrorText(
        error instanceof FormSubmissionError && error.validationMessage
          ? error.validationMessage
          : settings.errorMessage || "Your message could not be sent. Please try again.",
      );
      setStatus("error");
    }
  };

  const formElement = (
    <form onSubmit={onSubmit} className="w-full space-y-4">
      {form.fields.map((field) => <FormFieldControl alignment={settings.labelAlignment} formId={id} key={field.id} field={field} />)}
      <div hidden><label>Leave this field empty<input name={form.honeypotFieldName} tabIndex={-1} autoComplete="off" /></label></div>
      {previewSnapshot && <p className="text-sm" role="note">Preview only. Publish your site to test submissions.</p>}
      <button type={previewSnapshot ? "button" : "submit"} disabled={status === "sending"} style={button} className="site-button px-5 py-2 disabled:cursor-not-allowed">
        {status === "sending" ? "Sending..." : formText(id, "submitButtonText", settings.submitButtonText || "Send")}
      </button>
      {status === "success" && <p className="site-notice" role="status">{settings.successMessage || "Thank you. Your message has been sent."}</p>}
      {status === "error" && <p className="site-notice" role="alert">{errorText}</p>}
    </form>
  );

  if (config?.display === "newsletter" || config?.display === "footer") {
    const newsletter = <aside className="site-newsletter" style={panel}>
      <h2>{form.name && formText(id, "name", form.name)}</h2>{formElement}
    </aside>;
    return config.display === "footer" && slot ? createPortal(newsletter, slot) : newsletter;
  }
  const isModal = config?.display === "promotion" || config?.display === "modal" || form.displayMode === "modal";
  if (!isModal) return formElement;

  const triggerLabel = config?.triggerLabel || settings.triggerLabel || form.name || "Open form";
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="site-button inline-flex items-center justify-center px-7 py-3.5 font-medium hover:underline" style={button}>
        {config?.triggerLabel ? inlineText(elementId, "triggerLabel", triggerLabel) : settings.triggerLabel ? formText(id, "triggerLabel", triggerLabel) : form.name ? formText(id, "name", form.name) : triggerLabel}
      </button>
      {open && (
        <SiteDialog kind="form" label={form.name || triggerLabel} dismiss={() => setOpen(false)}>
          <div className="site-form-panel" style={panel}>
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="text-2xl font-semibold">{form.name ? formText(id, "name", form.name) : triggerLabel}</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}
                className="shrink-0 w-11 h-11 border border-current rounded-full text-2xl">×</button>
            </div>
            {formElement}
          </div>
        </SiteDialog>
      )}
    </>
  );
}

function ElementDynamicContent({ el }: { el: CMSElement }) {
  const dct = el.dynamicContentType;
  if (!dct?.records?.length) {
    return previewSnapshot && el.config?.mapEnabled
      ? <p>To add map pins, open Collections and import or enter locations, then publish the records.</p>
      : null;
  }

  // Read display settings from element config or schema
  const displaySettings =
    el.config?.displaySettings || (dct as any).schema?.displaySettings;
  const displayType = displaySettings?.displayType || "list";
  const showSearch = displaySettings?.showSearch || false;
  const showFilters = Boolean(el.config?.mapFields?.filter || displaySettings?.showFilters);
  const showMap = el.config?.mapEnabled ?? displaySettings?.showMap ?? false;

  // Extract schema fields from the dynamic content type
  const schema = (dct as any).schema;
  const fields = schema?.fields || [];

  // Records have their data nested under a `data` key from the API
  const records = dct.records.map((r: any) => ({
    id: r.id,
    ...(r.data || r),
    [recordSource]: previewSnapshot && r.data ? { type: dct.id, id: r.id } : undefined,
  }));

  return (
    <EnhancedCollection
      records={records}
      fields={fields}
      displayType={displayType}
      showSearch={showSearch}
      showFilters={showFilters}
      showMap={showMap}
      mapFields={{ ...displaySettings?.fieldRoles, ...el.config?.mapFields }}
      title={showMap ? undefined : dct.name}
    />
  );
}

// ─── Single-element dispatcher ────────────────────────────────────────────────

/**
 * Render one CMS element.
 *
 * Covers every `status: 'supported'` entry in the element contract
 * (`shared/element-types.ts`). Types marked `legacy` there — `menu`, `map`,
 * `custom-widget`, `custom` — deliberately fall through to the documented text
 * fallback rather than rendering nothing, so existing content stays visible.
 *
 * Exported so section layouts can place individual elements into panes.
 */
function ElementContent({
  el,
  asPageTitle = false,
}: {
  el: CMSElement;
  asPageTitle?: boolean;
}) {
  switch (el.type) {
    case "advertisement":
      return <Advertisement el={el} />;
    case "text":
      if (["promotion", "announcement"].includes(el.config?.display)) return <Promotion el={el} />;
      return <ElementText el={el} />;
    case "heading":
      return <ElementHeading el={el} asPageTitle={asPageTitle} />;
    case "html":
      return <ElementHtml el={el} />;
    case "image":
      return <ElementImage el={el} />;
    case "video":
      return <ElementVideo el={el} />;
    case "button":
      return <ElementButton el={el} />;
    case "link":
      return <ElementLink el={el} />;
    case "card":
      return <ElementCard el={el} />;
    case "step":
      return <ElementStep el={el} />;
    case "icon-text":
      return <ElementIconText el={el} />;
    case "stat":
      return <ElementStat el={el} />;
    case "quote":
      return <ElementQuote el={el} />;
    case "pricing":
      return <ElementPricing el={el} />;
    case "embed":
      return <ElementEmbed el={el} />;
    case "list":
    case "list-reference":
    case "collection":
      return <ElementList el={el} />;
    case "gallery":
      return <ElementGallery el={el} />;
    case "form":
      return el.formId ? <ElementForm elementId={el.id} id={el.formId} config={el.config || undefined} /> : <p className="site-notice" role="alert">This form is not configured.</p>;
    case "dynamic-content-reference":
      return <ElementDynamicContent el={el} />;
    // video-background is a full-screen decoration — use VideoBackground instead
    case "video-background":
      return null;
    default:
      // Documented fallback for legacy and unrecognised types.
      return el.content ? (
        <p style={{ color: "var(--site-muted-foreground)" }}>{el.content}</p>
      ) : null;
  }
}

export function BlockElement({ el, asPageTitle = false }: { el: CMSElement; asPageTitle?: boolean }) {
  const content = <ElementContent el={el} asPageTitle={asPageTitle} />;
  const style = componentDesignVariables(el.config);
  const editableMedia = ["image", "video", "gallery"].includes(el.type);
  if (!previewSnapshot) return Object.keys(style).length ? <div style={style}>{content}</div> : content;
  const action = el.type === "gallery" ? "select-collection" : el.type === "video" ? "select-video" : "select-image";
  return (
    <div className={`group/element relative min-w-0 ${editableMedia ? "w-full" : ""}`} style={style} data-element-id={el.id}
      data-edit-version={previewSnapshot.textVersions?.[el.id]}
      data-edit-kind={previewSnapshot.textVersions?.[el.id] != null ? el.type : undefined}>
      {content}
      {el.type === "dynamic-content-reference" && el.config?.dynamicContentTypeId &&
        (el.config.mapEnabled ?? el.config.displaySettings?.showMap ?? (el.dynamicContentType as any)?.schema?.displaySettings?.showMap) && (
        <button type="button" data-popcorn-control className="relative z-10 rounded border bg-white px-3 py-2 text-sm text-gray-800"
          onClick={() => window.parent.postMessage({
            type: "popcorn-preview-action", action: "manage-locations", collectionId: el.config?.dynamicContentTypeId,
          }, "*")}>Manage locations</button>
      )}
      {el.type === "gallery" && (
        <button
          type="button"
          data-popcorn-control
          className="relative z-10 mr-2 rounded border border-gray-900 bg-gray-900 px-3 py-1 text-xs font-medium text-white shadow-sm hover:bg-gray-700"
          onClick={() => window.parent.postMessage({
            type: "popcorn-preview-action", action: "edit-element",
            elementId: el.id, elementType: el.type, config: el.config ?? {},
          }, "*")}
        >
          Gallery settings
        </button>
      )}
      {editableMedia && (
      <button
        type="button"
        data-popcorn-control
        className="relative z-10 rounded border bg-white px-3 py-1 text-xs text-gray-800 shadow-sm"
        onClick={() => window.parent.postMessage({
          type: "popcorn-preview-action", action, elementId: el.id, altText: el.content,
        }, "*")}
      >
        {el.type === "gallery" ? "Choose gallery" : el.type === "video" ? "Change video" : "Change image"}
      </button>
      )}
    </div>
  );
}

// ─── Public component ─────────────────────────────────────────────────────────

interface ContentBlockProps {
  /** The CMS block to render */
  block: CMSBlock;
  /**
   * Optional element ref filter — renders only the element with this `ref`.
   * Useful when you need fine-grained control over layout.
   */
  elementRef?: string;
  /** Additional className applied to the outer wrapper */
  className?: string;
}

export function ContentBlock({
  block,
  elementRef,
  className = "",
}: ContentBlockProps) {
  const elements = elementRef
    ? block.elements.filter((el) => el.ref === elementRef)
    : [...block.elements].sort((a, b) => a.order - b.order);

  if (elements.length === 0) return null;

  return (
    <div className={`flex flex-col gap-6 ${className}`}>
      {elements.map((el) => (
        <BlockElement key={el.id} el={el} />
      ))}
    </div>
  );
}
